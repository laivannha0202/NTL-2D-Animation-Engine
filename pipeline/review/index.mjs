// REVIEW.html: one file a person opens from disk. Everything that came from research or AI travels
// as inert JSON and reaches the page only through textContent; the CSP allows just our own
// script and style, by hash, and no network.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** The 17 criteria of the acceptance sheet (PHẦN 25). Only a person fills them in. */
export const CRITERIA = [
  ["depth", "Hình ảnh có chiều sâu"], ["motion", "Chuyển động tự nhiên"], ["weight", "Cảm giác trọng lượng"], ["camera", "Camera"], ["rhythm", "Nhịp dựng"],
  ["light", "Ánh sáng"], ["color", "Màu sắc"], ["legibility", "Khả năng đọc chữ"], ["accuracy", "Tính chính xác dữ liệu"], ["voice", "Giọng tiếng Việt"],
  ["names", "Phát âm tên riêng"], ["intonation", "Ngữ điệu"], ["smallSpeaker", "Khả năng nghe trên loa nhỏ"], ["sync", "Đồng bộ hình và tiếng"],
  ["engagement", "Mức hấp dẫn"], ["clarity", "Tính dễ hiểu"], ["identity", "Nhận diện nhất quán"],
];
export const KINDS = [
  ["voice_fast", "Giọng nhanh"], ["unnatural_reading", "Đọc chưa tự nhiên"], ["picture_unfit", "Hình chưa phù hợp"], ["chart_unclear", "Biểu đồ khó nhìn"],
  ["transition_fast", "Chuyển cảnh nhanh"], ["music_loud", "Nhạc lớn"], ["check_figure", "Số liệu cần kiểm tra"], ["other", "Khác"],
];
export const VIDEOS = ["full", "vertical", "preview"];
export const FORMAT = "ntl-review-feedback";
const MAX_BYTES = 1 << 20, MAX_COMMENTS = 500, MAX_TEXT = 2000, MAX_SAMPLE = 48000 * 3600 * 4;

// Only files on this computer may be loaded by the page.
function mediaUrl(dir, path) {
  if (typeof path !== "string" || !path) return null;
  const drive = /^[a-z]:[\\/]/i.test(path);
  if ((!drive && /^[a-z][a-z0-9+.-]*:/i.test(path)) || /^[\\/]{2}/.test(path)) return null;
  const local = isAbsolute(path) ? relative(resolve(dir), path) : path;
  if (isAbsolute(local) || /^[a-z]:/i.test(local)) return pathToFileURL(path).href; // another Windows drive
  return local.split(/[\\/]/).map((s) => (s === "." || s === ".." ? s : encodeURIComponent(s))).join("/");
}

/**
 * @typedef {Object} ReviewData  Every part is optional. All times are samples at 48 kHz; paths
 *   are absolute or relative to the output folder.
 * @property {string} [jobId]
 * @property {string} [title]
 * @property {string} [status]     PASS FAIL PARTIAL BLOCKED SKIPPED NEEDS_REVIEW NOT_RUN_BY_REQUEST or free text
 * @property {string} [watermark]  shown as a banner, e.g. the simulated-data label
 * @property {{full?: string, vertical?: string, preview?: string}} [videos]
 * @property {{cues?: Cue[], portraitCues?: Cue[], vtt?: string}} [subtitles]  Cue = { start, end, lines: [text] }
 * @property {{chapterId: string, title?: string, start?: number}[]} [chapters]
 * @property {{lineId: string, chapterId?: string, start?: number, displayText: string, claimIds?: string[]}[]} [lines]
 * @property {Object[]} [sources]   PHẦN 8 records
 * @property {Object[]} [claims]    PHẦN 9 records
 * @property {Object[]} [datasets]  { datasetId, sourceId, title, unit, period, rows: [{ label, value, period }], locator }
 * @property {Object[]} [assets]    PHẦN 10 records with `file`
 * @property {string} [credits]
 * @property {{code?: string, severity?: string, message: string, ref?: string, t?: number}[]} [problems]
 * @property {{label: string, file: string}[]} [stems]
 * @property {Object|string} [learning]
 * @property {{id?: string, title: string, detail?: string, t?: number}[]} [reviewItems]
 * @property {Object|string} [performance]
 */

const asset = (name) => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const hash = (s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Writes <dir>/REVIEW.html and returns its path. @param {ReviewData} data */
export function writeReview(dir, data = {}) {
  const page = {
    ...data,
    videos: Object.fromEntries(VIDEOS.flatMap((k) => { const url = mediaUrl(dir, data.videos?.[k]); return url ? [[k, url]] : []; })),
    subtitles: data.subtitles && { ...data.subtitles, vtt: mediaUrl(dir, data.subtitles.vtt) },
    stems: data.stems?.map((s) => ({ label: s.label, url: mediaUrl(dir, s.file) })),
    assets: data.assets?.map((a) => ({ ...a, url: mediaUrl(dir, a.file) })),
    criteria: CRITERIA, kinds: KINDS, format: FORMAT,
  };
  const json = JSON.stringify(page).replace(/[<>&\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  const script = asset("./page.js"), style = asset("./page.css");
  const csp = `default-src 'none'; script-src ${hash(script)}; style-src ${hash(style)}; img-src 'self' file:; media-src 'self' file:; base-uri 'none'; form-action 'none'`;
  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Duyệt phim – ${escapeHtml(data.title ?? data.jobId ?? "")}</title>
<style>${style}</style>
</head>
<body>
<noscript>Trang duyệt cần bật JavaScript.</noscript>
<script type="application/json" id="data">${json}</script>
<script>${script}</script>
</body>
</html>
`;
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "REVIEW.html"), partial = `${file}.${process.pid}.partial`;
  writeFileSync(partial, html);
  renameSync(partial, file);
  return file;
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Validates a feedback file exported by REVIEW.html. Anything that does not fit is dropped and
 * reported; nothing is filled in.
 * @returns {{origin: "human_feedback", jobId: string|null, scores: Object<string, number>, comments: {at: number, video: string, kind: string, text: string}[], problems: Object[]}}
 */
export function readFeedback(file) {
  const out = { origin: "human_feedback", jobId: null, scores: {}, comments: [], problems: [] };
  const bad = (message, ref = "feedback", severity = "HIGH") => { out.problems.push({ code: "FEEDBACK_INVALID", severity, message, ref }); return out; };
  let raw;
  try {
    if (statSync(file).size > MAX_BYTES) return bad("Tệp phản hồi lớn hơn 1 MB");
    raw = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    return bad(`Không đọc được tệp phản hồi: ${error.message}`);
  }
  if (!isObject(raw) || raw.format !== FORMAT || raw.version !== 1) return bad("Không phải tệp phản hồi xuất từ REVIEW.html (format/version)");
  if (typeof raw.jobId !== "string" || !/^[^\p{Cc}/\\]{1,120}$/u.test(raw.jobId) || /^\.+$/.test(raw.jobId)) return bad("jobId không hợp lệ");
  if (!isObject(raw.scores) || !Array.isArray(raw.comments)) return bad("Thiếu scores hoặc comments");
  if (raw.comments.length > MAX_COMMENTS) return bad(`Quá ${MAX_COMMENTS} ghi chú`);
  out.jobId = raw.jobId;
  for (const key of Object.keys(raw)) if (!["format", "version", "jobId", "exportedAt", "scores", "comments"].includes(key)) bad(`Trường lạ "${key.slice(0, 40)}"`, "feedback", "LOW");
  const known = new Set(CRITERIA.map(([id]) => id));
  for (const [id, score] of Object.entries(raw.scores)) {
    if (known.has(id) && Number.isInteger(score) && score >= 1 && score <= 5) out.scores[id] = score;
    else bad(`Điểm không hợp lệ: ${id.slice(0, 40)}`, "scores");
  }
  const kinds = new Set(KINDS.map(([id]) => id));
  raw.comments.forEach((c, i) => {
    const ok = isObject(c) && Object.keys(c).every((k) => ["at", "video", "kind", "text"].includes(k))
      && Number.isInteger(c.at) && c.at >= 0 && c.at <= MAX_SAMPLE && VIDEOS.includes(c.video) && kinds.has(c.kind)
      && typeof c.text === "string" && c.text.length <= MAX_TEXT;
    if (ok) out.comments.push({ at: c.at, video: c.video, kind: c.kind, text: c.text });
    else bad(`Ghi chú ${i + 1} không hợp lệ`, `comment-${i + 1}`);
  });
  return out;
}
