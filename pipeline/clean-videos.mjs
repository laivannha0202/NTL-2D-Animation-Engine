// Removes the finished films of earlier versions, once, for the V4 upgrade. Two steps: a dry run
// writes a manifest of exactly what would go and why; `--apply` removes the files of that
// manifest, one by one, each only if it is still the same file. Never a folder, never a pattern,
// never anything git knows, a link, or a path that leaves the project.
import { existsSync, lstatSync, readdirSync, realpathSync, rmSync, statSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, isAlive } from "./env.mjs";
import { hashFile, runAlive, writeJson } from "./files.mjs";
import { readJson } from "./learning/history.mjs";

export const VIDEO = new Set([".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"]);
export const PLACES = ["output", "renders", "cache/segments", "cache/failed", "cache/stable", "cache/bench", "cache/qa"];
// This cleaner belongs to one upgrade: whatever is made after it began is none of its business.
export const BEFORE = Date.parse("2026-12-29T00:00:00+07:00");
export const REMOVED = join(ROOT, "quality", "v4", "removed-videos.json");

const shown = (root, file) => relative(root, file).split(sep).join("/");
const within = (root, file) => { const r = relative(root, file); return r !== "" && !r.startsWith("..") && resolve(root, r) === file; };

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isSymbolicLink()) { if (VIDEO.has(extname(entry.name).toLowerCase())) yield { file, link: true }; continue; }
    if (entry.isDirectory()) yield* walk(file); else if (entry.isFile() && VIDEO.has(extname(entry.name).toLowerCase())) yield { file };
  }
}

/** Names the films of this project come out under: { "<name without extension>": why }. */
function knownNames(root) {
  const names = new Map(), dir = join(root, "episodes");
  for (const id of existsSync(dir) ? readdirSync(dir) : []) {
    const manifest = readJson(join(dir, id, "episode.json"), null);
    if (!manifest) continue;
    const own = manifest.filename ?? id.toUpperCase();
    for (const profile of ["FULL", "VERTICAL", "PREVIEW", "HD"]) {
      names.set(`${own}-25D-${profile}`, id);
      if (manifest.filename) names.set(`${own}-${profile}`, id);
      names.set(`${id}-${profile.toLowerCase()}`, id);
      names.set(`${id.toUpperCase()}-2D-25D-${profile}`, id);
    }
    // `compare.mjs <x>-before <x>-after <x>-compare`, as README.md and the comedy report give it.
    if (id.endsWith("-before") && existsSync(join(dir, id.replace(/before$/, "after"), "episode.json"))) names.set(id.replace(/before$/, "compare"), `${id} và bản sau`);
  }
  return names;
}

/** Why a video is known to be made by this project, or null when nothing proves it. */
export function provenance(root, file, names) {
  const name = basename(file, extname(file)), base = join(dirname(file), name), place = shown(root, file);
  if (/^cache\/segments\/[\w-]+\/[\w-]+\/.+-[0-9a-f]{16}\.mp4$/.test(place)) return "phân cảnh trong cache của bộ dựng (tên theo mã băm nguồn)";
  if (/\.\d+(\.[\w-]+)?\.partial\.mp4$/.test(place)) return "bản dựng dở của bộ dựng";
  if (names.has(name)) return `tên xuất bản của tập ${names.get(name)}`;
  // A copy put aside in output/backup/ goes by the records beside the film it was copied from.
  for (const [at, what] of [[base, "đi kèm"], ...(place.startsWith("output/backup/") ? [[join(root, "output", name), "của bản cùng tên trong output/"]] : [])]) {
    const beside = [".render.json", ".master.json", ".cues.json", ".qa.json"].filter((part) => existsSync(at + part));
    if (beside.length) return `có hồ sơ dựng ${what} (${beside.join(", ")})`;
  }
  return null;
}

/** Git's own list of files under `root`, or null when git cannot tell. */
function tracked(root) {
  const r = spawnSync("git", ["ls-files", "-z"], { cwd: root, encoding: "buffer", windowsHide: true, maxBuffer: 1 << 28 });
  return r.status === 0 ? new Set(r.stdout.toString("utf8").split("\0").filter(Boolean)) : null;
}

/** Renders that may be writing now: open journals with a living owner. */
export function busy(root) {
  const stable = join(root, "cache", "stable");
  return existsSync(stable) ? readdirSync(stable).filter((id) => { const j = readJson(join(stable, id, "journal.json"), null); return j && (j.runId ? runAlive(j.runId) : isAlive(j.pid)); }) : [];
}

/** Everything that would go, and every video that stays with the reason. */
export function plan({ root = ROOT, places = PLACES, now = Date.now(), before = BEFORE, git = tracked(root) } = {}) {
  if (!git) throw new Error("git không trả lời: không biết file nào do git quản lý, nên không lập danh sách xóa");
  const home = realpathSync(root), names = knownNames(home), remove = [], keep = [];
  for (const place of places) {
    const dir = join(home, place);
    if (!existsSync(dir)) continue;
    if (lstatSync(dir).isSymbolicLink() || realpathSync(dir) !== dir) { keep.push({ file: place, why: "thư mục là liên kết" }); continue; }
    for (const { file, link } of walk(dir)) {
      const path = shown(home, file), stay = (why) => keep.push({ file: path, why });
      if (link) { stay("là liên kết"); continue; }
      const real = realpathSync(file), s = statSync(file);
      if (real !== file || !within(home, real)) { stay("đường dẫn thật nằm ngoài dự án"); continue; }
      if (git.has(path)) { stay("do git quản lý"); continue; }
      if (s.nlink > 1 && !path.startsWith("cache/")) { stay("còn tên thứ hai cho cùng dữ liệu"); continue; }
      if (now - s.mtimeMs < 60000) { stay("vừa được ghi, có thể đang dựng"); continue; }
      if (s.mtimeMs >= before) { stay("được làm sau khi bắt đầu nâng cấp V4"); continue; }
      const why = provenance(home, file, names);
      if (!why) { stay("không chứng minh được là video do dự án dựng"); continue; }
      remove.push({ file: path, bytes: s.size, mtime: Math.round(s.mtimeMs), sha256: hashFile(file), why });
    }
  }
  return { kind: "ntl-v4-video-cleanup", version: 1, root: home, at: new Date(now).toISOString(), remove, keep, bytes: remove.reduce((n, f) => n + f.bytes, 0) };
}

/** Remove what the manifest names and only that. Returns { removed, skipped, bytes, already }. */
export function apply(manifest, { root = ROOT, places = PLACES, before = BEFORE, ledger = REMOVED, git = tracked(root) } = {}) {
  const home = realpathSync(root);
  if (manifest?.kind !== "ntl-v4-video-cleanup" || manifest.version !== 1 || !Array.isArray(manifest.remove)) throw new Error("đây không phải danh sách dọn video của V4");
  if (manifest.root !== home) throw new Error(`danh sách được lập cho ${manifest.root}, không phải ${home}`);
  if (!git) throw new Error("git không trả lời: dừng, không xóa gì");
  const working = busy(home);
  if (working.length) throw new Error(`đang có tác vụ dựng: ${working.join(", ")}`);
  const removed = [], skipped = [], already = [], record = readJson(ledger, { note: "Video cũ đã chủ động xóa khi nâng cấp V4. Khôi phục sau lỗi không được đưa chúng trở lại.", removed: [] });
  for (const entry of manifest.remove) {
    const file = resolve(home, entry.file), skip = (why) => skipped.push({ file: entry.file, why });
    if (!within(home, file) || !places.some((p) => shown(home, file).startsWith(`${p}/`)) || !VIDEO.has(extname(file).toLowerCase())) { skip("nằm ngoài phạm vi dọn"); continue; }
    if (!existsSync(file)) { already.push(entry.file); continue; }
    const s = lstatSync(file);
    if (s.isSymbolicLink() || !s.isFile() || realpathSync(file) !== file) { skip("là liên kết hoặc đi qua liên kết"); continue; }
    if (git.has(shown(home, file))) { skip("do git quản lý"); continue; }
    if (s.mtimeMs >= before) { skip("được làm sau khi bắt đầu nâng cấp V4"); continue; }
    if (s.size !== entry.bytes || hashFile(file) !== entry.sha256) { skip("nội dung đã đổi từ lúc lập danh sách"); continue; }
    rmSync(file);
    removed.push(entry);
    // Written after each file: a run cut short still knows what is gone.
    record.removed.push({ file: entry.file, bytes: entry.bytes, sha256: entry.sha256, at: new Date().toISOString() });
    if (removed.length % 25 === 0) writeJson(ledger, record);
  }
  if (removed.length) writeJson(ledger, record);
  return { removed, skipped, already, bytes: removed.reduce((n, f) => n + f.bytes, 0) };
}

/** Hashes of films removed on purpose: recovery must never bring them back. */
export const removedHashes = (ledger = REMOVED) => new Set(readJson(ledger, { removed: [] }).removed.map((r) => r.sha256));
