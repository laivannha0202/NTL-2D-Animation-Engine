// Pictures for one need: search adapters with licence metadata → rights → subject/place/date →
// guarded download → decode, size, sharpness, duplicate. When nothing passes, the answer is to
// draw it ourselves, never to take a wrong picture.
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, tools } from "../env.mjs";
import { safeFetch, sniff } from "../research/net.mjs";
import { sha256 } from "../research/extract.mjs";
import { checkNeed, evaluateRights } from "./rights.mjs";
import { defaultAdapters } from "./adapters.mjs";

export { commons, openverse, nasa, defaultAdapters } from "./adapters.mjs";
export { evaluateRights, checkNeed } from "./rights.mjs";

export const assetDefaults = () => JSON.parse(readFileSync(join(ROOT, "config", "research", "default.json"), "utf8")).assets;
// A raster format → the FFmpeg demuxer to force, so a file is never opened as anything else.
const RASTER = { "image/jpeg": ["jpg", "jpeg_pipe"], "image/png": ["png", "png_pipe"], "image/webp": ["webp", "webp_pipe"], "image/tiff": ["tif", "tiff_pipe"] };

const ffmpeg = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { encoding: "buffer", timeout: 60000, maxBuffer: 64e6, windowsHide: true }, (error, out, err) => (error ? no(new Error(String(err).trim().slice(0, 300) || error.message)) : ok({ out, err: String(err) }))));
const input = (file, demuxer) => ["-v", "error", "-protocol_whitelist", "file,pipe", "-f", demuxer, "-i", file];
const gray = async (file, demuxer, w, h) => (await ffmpeg(tools().ffmpeg, [...input(file, demuxer), "-frames:v", "1", "-vf", `scale=${w}:${h},format=gray`, "-f", "rawvideo", "-"])).out;

/** Variance of the Laplacian: near zero for a smeared image, high where edges are crisp. */
export function sharpness(pixels, w, h) {
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const v = 4 * pixels[i] - pixels[i - 1] - pixels[i + 1] - pixels[i - w] - pixels[i + w];
    sum += v; sq += v * v; n++;
  }
  return n ? sq / n - (sum / n) ** 2 : 0;
}

/** 64-bit DCT perceptual hash of a 32×32 grey image, as 16 hex digits. */
export function perceptualHash(pixels) {
  const N = 32, K = 8, cos = Array.from({ length: K }, (_, u) => Array.from({ length: N }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N))));
  const rows = Array.from({ length: N }, (_, y) => cos.map((c) => c.reduce((s, k, x) => s + k * pixels[y * N + x], 0)));
  const coeff = [];
  for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) coeff.push(cos[v].reduce((s, k, y) => s + k * rows[y][u], 0));
  const median = coeff.slice(1).sort((a, b) => a - b)[31];
  return coeff.reduce((h, c) => (h << 1n) | (c > median ? 1n : 0n), 0n).toString(16).padStart(16, "0");
}
export const hashDistance = (a, b) => { let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`), n = 0; for (; x; x &= x - 1n) n++; return n; };

/** Decode a downloaded file and measure it. Throws `{ code }` for anything unusable. */
export async function inspectImage(file, { maxPixels = 60e6 } = {}) {
  const reject = (code, reason) => { throw Object.assign(new Error(reason), { code }); };
  const bytes = readFileSync(file), mime = sniff(bytes);
  if (mime === "image/svg+xml") reject("svg-rejected", "SVG không được nhận (có thể chứa script)");
  if (!RASTER[mime]) reject("bad-format", `không phải ảnh raster được hỗ trợ (${mime})`);
  const demuxer = RASTER[mime][1];
  let stream;
  try { stream = JSON.parse((await ffmpeg(tools().ffprobe, [...input(file, demuxer), "-show_entries", "stream=width,height", "-of", "json"])).out).streams?.[0]; } catch (error) { reject("corrupt", `ffprobe không đọc được: ${error.message}`); }
  const { width, height } = stream ?? {};
  if (!width || !height) reject("corrupt", "ảnh không có kích thước");
  if (width * height > maxPixels) reject("too-large", `${width}×${height} vượt ${maxPixels} điểm ảnh`);
  try {
    const { err } = await ffmpeg(tools().ffmpeg, [...input(file, demuxer), "-xerror", "-f", "null", "-"]);
    if (err.trim()) reject("corrupt", err.trim().slice(0, 200));
  } catch (error) { reject("corrupt", `giải mã lỗi: ${error.message.slice(0, 200)}`); }
  const w = Math.min(1024, width), h = Math.max(3, Math.round((height * w) / width));
  return { mime, width, height, sharpness: Math.round(sharpness(await gray(file, demuxer, w, h), w, h) * 10) / 10, phash: perceptualHash(await gray(file, demuxer, 32, 32)), sha256: sha256(bytes) };
}

/**
 * @param need { needId?, shotIds?, subject, keywords?, query?, location?, locationAliases?, year?, period?, type?, minWidth?, orientation?: "landscape"|"portrait" }
 * @returns {{ assets, rejected: [{ provider, title, sourcePage, code, reason }], fallback: null | { type: "original-graphics", component, reason } }}
 * `dir` receives only files that passed every check.
 */
export async function findImages(need, { adapters = defaultAdapters(), limits = {}, dir, now = new Date(), log = () => {}, deps, signal } = {}) {
  if (!dir) throw new Error("findImages cần thư mục đích `dir`");
  const cfg = { ...assetDefaults(), ...limits };
  const assets = [], rejected = [], sandbox = join(dir, ".sandbox");
  const refuse = (c, code, reason) => rejected.push({ provider: c.provider, title: c.title ?? "", sourcePage: c.sourcePage ?? "", code, reason });
  mkdirSync(sandbox, { recursive: true });
  try {
    for (const adapter of adapters) {
      if (assets.length >= cfg.perNeed) break;
      let candidates = [];
      try { candidates = await adapter.search(need.query ?? [need.subject, need.location].filter(Boolean).join(" "), { limit: cfg.candidates }); } catch (error) { refuse({ provider: adapter.name }, "search-failed", `${error.code ?? "ERROR"}: ${error.message}`); }
      for (const c of candidates) {
        if (assets.length >= cfg.perNeed) break;
        const rights = evaluateRights(c);
        if (rights.rightsStatus !== "APPROVED") { refuse(c, rights.rightsStatus === "REJECTED" ? "license" : "needs-review", rights.reasons.join("; ")); continue; }
        const wrong = checkNeed(c, need);
        if (wrong) { refuse(c, wrong.code, wrong.reason); continue; }
        if (/svg/i.test(c.mime) && /\.svg($|\?)/i.test(c.downloadUrl)) { refuse(c, "svg-rejected", "SVG không được nhận"); continue; }
        const temp = join(sandbox, `${sha256(c.downloadUrl).slice(0, 16)}.part`);
        try {
          const res = await safeFetch(c.downloadUrl, { maxBytes: cfg.maxBytes, timeoutMs: 30000, retries: 1, accept: "image/jpeg,image/png,image/webp,image/tiff", signal }, deps);
          writeFileSync(temp, res.bytes);
          const info = await inspectImage(temp, cfg);
          const minWidth = need.minWidth ?? cfg.minWidth, ratio = info.width / info.height;
          if (info.width < minWidth && info.height < minWidth) { refuse(c, "low-resolution", `${info.width}×${info.height} < ${minWidth}px`); continue; }
          if (ratio > cfg.maxAspect || ratio < 1 / cfg.maxAspect || (need.orientation === "landscape" && ratio < 1) || (need.orientation === "portrait" && ratio > 1)) { refuse(c, "aspect", `tỷ lệ ${ratio.toFixed(2)} không hợp`); continue; }
          if (info.sharpness < cfg.minSharpness) { refuse(c, "blurry", `độ nét ${info.sharpness} < ${cfg.minSharpness}`); continue; }
          const twin = assets.find((a) => a.sha256 === info.sha256 || hashDistance(a.phash, info.phash) <= cfg.duplicateDistance);
          if (twin) { refuse(c, "duplicate", `trùng ${twin.assetId}`); continue; }
          const file = join(dir, `${info.sha256.slice(0, 16)}.${RASTER[info.mime][0]}`);
          renameSync(temp, file);
          const author = c.author || (rights.licenseId.startsWith("CC-BY") ? "" : "không rõ");
          assets.push({
            assetId: `asset-${info.sha256.slice(0, 10)}`, sourcePage: c.sourcePage, originalUrl: c.originalUrl, downloadUrl: c.downloadUrl, author, licenseId: rights.licenseId, licenseUrl: c.licenseUrl,
            attribution: [c.title, author, rights.licenseId, c.licenseUrl, c.sourcePage].filter(Boolean).join(" — "), sha256: info.sha256, width: info.width, height: info.height, mime: info.mime,
            subject: need.subject ?? "", location: need.location ?? "", date: c.date, shotIds: need.shotIds ?? [], rightsStatus: rights.rightsStatus, file,
            provider: c.provider, title: c.title, conditions: rights.conditions, sharpness: info.sharpness, phash: info.phash, retrievedAt: now.toISOString(),
          });
          log(`Nhận ảnh ${c.title} (${rights.licenseId})`);
        } catch (error) {
          refuse(c, error.code ?? "download-failed", error.message);
        } finally {
          rmSync(temp, { force: true });
        }
      }
    }
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
  const component = need.type === "map" ? "worldMap" : need.type === "chart" ? "barChart" : need.type === "document" ? "quote" : "flow";
  return { assets, rejected, fallback: assets.length ? null : { type: "original-graphics", component, reason: rejected.length ? "không ảnh nào qua được kiểm tra quyền và chất lượng" : "không tìm thấy ảnh" } };
}

/** The attribution text that goes out with a film using these assets. */
export function credits(assets) {
  const lines = assets.map((a) => `• ${a.title || a.subject} — ${a.author || "không rõ tác giả"} — ${a.licenseId}${a.licenseUrl ? ` (${a.licenseUrl})` : ""} — ${a.sourcePage}${a.licenseId.startsWith("CC-BY") ? " — đã cắt, thu phóng hoặc phủ đồ họa" : ""}`);
  return lines.length ? `Ảnh sử dụng:\n${lines.join("\n")}\n` : "Không dùng ảnh bên ngoài; toàn bộ hình là đồ họa NTL.\n";
}

export function writeAssets(dir, assets) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "assets.jsonl"), assets.map((a) => `${JSON.stringify(a)}\n`).join(""));
  writeFileSync(join(dir, "credits.txt"), credits(assets));
}
