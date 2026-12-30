// Vietnamese subtitles cut from the measured word timings. Times are integer samples from the
// start of the film, each rounded once from the absolute value, so long films cannot drift.
// checkSubtitles deliberately shares only the published limits with the builder.

import { COMPOUNDS, CONNECTORS, GROUPS } from "./compounds.mjs";

const RATE = 48000;
export const LIMITS = { cpl: { landscape: 42, portrait: 26 }, maxLines: 2, cps: 17, minSeconds: 1, maxSeconds: 6, gapFrames: 2, syncFrames: 2 };

const nfc = (s) => String(s ?? "").normalize("NFC");
const size = (s) => [...s].length;
const bare = (s) => s.toLowerCase().replace(/^[^\p{L}\p{N}%‰$€°]+|[^\p{L}\p{N}%‰$€°]+$/gu, "");
const CLOSED = /[,.;:!?…)\]"”]$/u;
const words = (s) => new Set(s.split(" "));
const MAGNITUDE = words("trăm nghìn ngàn vạn triệu tỷ tỉ chục");
const UNIT = words("% ‰ °c °f độ km m cm mm µm nm km² m² m³ ha mẫu kg g mg tấn tạ yến lít ml giờ phút giây ngày tuần tháng quý năm tuổi người hộ dân đồng vnd usd đô eur euro yên yên tệ bảng won rupee phần lần điểm chiếc cái con căn xe máy tàu chuyến ca vụ giờ/ngày km/h mw gw kw kwh mwh gwh mhz ghz mb gb tb trăm nghìn ngàn vạn triệu tỷ tỉ chục usd/thùng thùng");
const PREFIX = words("năm ngày tháng quý thứ số kỷ mức lần chương tập $ € khoá khóa");
const CONJUNCTION = words("và hoặc hay nhưng mà vì bởi nên khi nếu tuy song để do còn trong với từ đến theo sau trước tại cho");
const PHRASES = [...COMPOUNDS, ...GROUPS].map((p) => p.split(" ")).filter((p) => p.length > 1).sort((a, b) => b.length - a.length);
const COMPOUND = new Set(COMPOUNDS);
/** Ends on a connector that is not the tail of a compound ("tự do", "bên trong"). */
function dangles(text) {
  if (CLOSED.test(text)) return false;
  const tail = text.split(" ").slice(-3).map(bare);
  return CONNECTORS.has(tail.at(-1)) && !COMPOUND.has(tail.slice(-2).join(" ")) && !COMPOUND.has(tail.join(" "));
}

/** Display tokens of one narration line, each timed by the aligned words it overlaps. */
function tokens(line, timed, index) {
  if (!timed) throw new Error(`Phụ đề: timeline không có câu ${line.lineId}`);
  let at = timed.start;
  return [...String(line.displayText).matchAll(/\S+/g)].map((m) => {
    const hit = timed.words.filter((w) => w.from < m.index + m[0].length && w.to > m.index);
    const start = hit.length ? Math.min(...hit.map((w) => w.start)) : at;
    at = hit.length ? Math.max(...hit.map((w) => w.end)) : at;
    return { text: nfc(m[0]), start, end: at, line: index, chapter: timed.chapterId ?? line.chapterId };
  });
}

/** Joins tokens that must stay on one subtitle line; returns atoms. */
function atoms(list, cpl, keep) {
  const glue = new Array(list.length).fill(false), low = list.map((t) => bare(t.text));
  const open = (i) => !CLOSED.test(list[i].text) && list[i + 1]?.line === list[i].line;
  const span = (from, to) => { // length of the atom that gluing from..to would create
    while (from > 0 && glue[from - 1]) from--;
    while (glue[to]) to++;
    return size(list.slice(from, to + 1).map((t) => t.text).join(" "));
  };
  const tryGlue = (from, to) => {
    for (let i = from; i < to; i++) if (!open(i)) return;
    if (span(from, to) <= cpl) glue.fill(true, from, to);
  };
  for (let i = 0; i + 1 < list.length; i++) {
    if (!open(i)) continue;
    const a = low[i], b = low[i + 1];
    glue[i] = ((/\d/.test(a) || MAGNITUDE.has(a)) && UNIT.has(b)) || (PREFIX.has(a) && /^\d/.test(b)) || (/^\d{1,3}$/.test(list[i].text) && /^\d{3}(?!\d)/.test(list[i + 1].text));
  }
  const phrases = [...keep.map((p) => nfc(p).split(/\s+/).map(bare).filter(Boolean)).filter((p) => p.length > 1), ...PHRASES];
  for (const p of phrases) for (let i = 0; i + p.length <= list.length; i++) if (p.every((w, k) => low[i + k] === w)) tryGlue(i, i + p.length - 1);
  for (let i = 0; i + 1 < list.length; i++) if (/^\p{Lu}/u.test(list[i].text) && /^\p{Lu}/u.test(list[i + 1].text)) tryGlue(i, i + 1);

  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (i && glue[i - 1]) { const a = out.at(-1); a.text += ` ${list[i].text}`; a.end = Math.max(a.end, list[i].end); }
    else out.push({ ...list[i] });
  }
  return out;
}

/** Cost of ending a cue or a line after atom `a`, before atom `b`. */
function breakCost(a, b) {
  if (!b || a.line !== b.line || /[.!?…]["”)]?$/.test(a.text)) return 0;
  if (/[;:]$/.test(a.text)) return 1;
  if (/,$/.test(a.text)) return 2;
  if (dangles(a.text)) return 100;
  if (CONJUNCTION.has(bare(b.text.split(" ")[0])) || b.start - a.end > RATE / 4) return 4;
  return 12;
}

function wrap(part, cpl) {
  const text = part.map((a) => a.text).join(" "), total = size(text);
  if (total <= cpl) return { lines: [text], cost: 0 };
  let best = null, head = 0;
  for (let k = 0; k + 1 < part.length; k++) {
    head += size(part[k].text) + (k ? 1 : 0);
    const tail = total - head - 1;
    if (head > cpl || tail > cpl) continue;
    // Meaning before shape: a clause boundary outweighs even lines; only a tiny orphan line counts against it.
    const cost = Math.abs(head - tail) / 8 + breakCost(part[k], part[k + 1]) + (Math.min(head, tail) < 8 ? 6 : 0);
    if (!best || cost < best.cost) best = { k, cost };
  }
  if (best) return { lines: [best.k + 1, 0].map((_, i) => part.slice(i ? best.k + 1 : 0, i ? part.length : best.k + 1).map((a) => a.text).join(" ")), cost: 1 + best.cost };
  return part.length === 1 ? { lines: [text], cost: 0 } : null; // one unbreakable atom wider than a line
}

/**
 * cues: [{ start, end, lines: [text] }] in samples. `keep`: phrases never to be split.
 */
export function subtitles(timeline, lines, { portrait = false, keep = [] } = {}) {
  const cpl = LIMITS.cpl[portrait ? "portrait" : "landscape"], frame = timeline.rate / timeline.fps;
  const floor = (s) => Math.floor(s / frame) * frame, ceil = (s) => Math.ceil(s / frame) * frame;
  const minS = ceil(LIMITS.minSeconds * timeline.rate), maxS = floor(LIMITS.maxSeconds * timeline.rate), gap = LIMITS.gapFrames * frame;
  const timed = new Map(timeline.lines.map((l) => [l.lineId, l]));
  const list = atoms(lines.flatMap((l, i) => tokens(l, timed.get(l.lineId), i)), cpl, keep);
  const n = list.length, best = new Array(n + 1).fill(Infinity), pick = new Array(n);
  best[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    const start = floor(list[i].start);
    let chars = -1, crossed = 0;
    for (let j = i; j < n; j++) {
      const a = list[j], next = list[j + 1];
      chars += size(a.text) + 1;
      if (j > i) {
        const prev = list[j - 1];
        if (chars > 2 * cpl + 1 || a.chapter !== prev.chapter || a.start - prev.end > timeline.rate || ceil(a.end) - start > maxS) break;
        if (a.line !== prev.line) crossed++;
      }
      const shape = wrap(list.slice(i, j + 1), cpl);
      if (!shape) continue;
      const room = Math.min(maxS, (next ? floor(next.start) - gap : timeline.samples) - start);
      const cps = chars / (Math.max(room, frame) / timeline.rate);
      const cost = 6 + shape.cost + breakCost(a, next) + 16 * crossed + 1.5 * Math.max(0, cps - LIMITS.cps) + (room < minS ? 30 : 0) + (chars < 15 && breakCost(a, next) ? 8 : 0) + best[j + 1];
      if (cost < best[i]) { best[i] = cost; pick[i] = { j, chars, lines: shape.lines }; }
    }
  }

  const cues = [];
  for (let i = 0; i < n; i = pick[i].j + 1) {
    const { j, chars, lines: text } = pick[i];
    const start = Math.max(floor(list[i].start), cues.length ? cues.at(-1).start + frame : 0);
    cues.push({ start, speech: list[j].end, chars, lines: text });
  }
  return cues.map(({ start, speech, chars, lines: text }, i) => {
    const want = Math.min(start + maxS, Math.max(ceil(speech), start + Math.max(minS, ceil((chars / LIMITS.cps) * timeline.rate))));
    const next = cues[i + 1]?.start;
    // Either two clear frames between cues or none at all: a one-frame blink reads as a fault.
    const end = next === undefined ? Math.min(want, timeline.samples) : want <= next - gap ? want : next - start <= maxS ? next : next - gap;
    return { start, end, lines: text };
  });
}

function stamp(samples, mark) {
  const ms = Math.round((samples * 1000) / RATE), pad = (v, w = 2) => String(v).padStart(w, "0");
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}${mark}${pad(ms % 1000, 3)}`;
}
// A blank line or an arrow inside the text would end or corrupt the block.
const clean = (lines) => lines.map((l) => nfc(l).replace(/\s+/g, " ").trim().replaceAll("-->", "→")).filter(Boolean);

export const toSrt = (cues) => cues.map((c, i) => `${i + 1}\n${stamp(c.start, ",")} --> ${stamp(c.end, ",")}\n${clean(c.lines).join("\n")}\n`).join("\n");

const escapeVtt = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export const toVtt = (cues) => `WEBVTT\n\n${cues.map((c) => `${stamp(c.start, ".")} --> ${stamp(c.end, ".")}\n${clean(c.lines).map(escapeVtt).join("\n")}\n`).join("\n")}`;

export function parseSrt(text) {
  return String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/).filter((b) => b.trim()).map((block, i) => {
    const rows = block.replace(/^\n+|\n+$/g, "").split("\n");
    if (/^\d+$/.test(rows[0])) rows.shift();
    const m = rows.shift()?.match(/^(\d+):([0-5]\d):([0-5]\d)[,.](\d{3})\s*-->\s*(\d+):([0-5]\d):([0-5]\d)[,.](\d{3})/);
    if (!m) throw new Error(`SRT: khối ${i + 1} không có mốc thời gian hợp lệ`);
    const at = (k) => (((+m[k] * 60 + +m[k + 1]) * 60 + +m[k + 2]) * 1000 + +m[k + 3]) * (RATE / 1000);
    return { start: at(1), end: at(5), lines: rows.map(nfc) };
  });
}

const NUMBER_END = /(\d|(^|\s)(trăm|nghìn|ngàn|vạn|triệu|tỷ|tỉ|chục))$/iu; // "5." closes a sentence, so no unit can follow it
const UNIT_START = /^(%|‰|°|(km|cm|mm|m|kg|tấn|lít|ha|giờ|phút|giây|ngày|tuần|tháng|năm|tuổi|người|hộ|đồng|USD|đô|euro|yên|phần trăm|lần|điểm|MW|GW|kWh|trăm|nghìn|ngàn|vạn|triệu|tỷ|tỉ|chục)(?![\p{L}\p{N}]))/iu;
const DATE_END = /(^|\s)(năm|ngày|tháng|quý|thứ|thế kỷ)$/iu;
const splitsNumber = (a, b) => (NUMBER_END.test(a) && UNIT_START.test(b)) || (DATE_END.test(a) && /^\d/.test(b));

/** Independent check of any cue list against the text and the word timings. */
export function checkSubtitles(cues, timeline, lines, { portrait = false, keep = [] } = {}) {
  const problems = [], frame = timeline.rate / timeline.fps, cpl = LIMITS.cpl[portrait ? "portrait" : "landscape"];
  const add = (code, severity, message, i) => problems.push({ code, severity, message, ref: i === undefined ? "subtitles" : `cue-${i + 1}`, ...(cues[i] && { t: cues[i].start }) });
  const strip = (s) => nfc(s).replace(/\s+/gu, "");

  // Every non-space character of the script, with the time of the word that says it.
  const timed = new Map(timeline.lines.map((l) => [l.lineId, l])), at = [], lineEnds = new Set();
  let script = "";
  for (const line of lines) {
    const base = script.length, text = String(line.displayText);
    script += strip(text);
    lineEnds.add(script.length);
    for (const w of timed.get(line.lineId)?.words ?? []) {
      const from = base + strip(text.slice(0, w.from)).length, to = base + strip(text.slice(0, w.to)).length;
      for (let k = from; k < to; k++) at[k] = w;
    }
  }
  const shown = cues.map((c) => strip(c.lines.join(" ")));
  const all = shown.join("");
  const exact = all === script;
  if (!exact) {
    let k = 0;
    while (k < all.length && all[k] === script[k]) k++;
    add("SUB_TEXT", "CRITICAL", `Chữ phụ đề không khớp kịch bản từ ký tự ${k + 1}: có "${all.slice(k, k + 20)}", cần "${script.slice(k, k + 20)}"`);
  }
  const spoken = nfc(lines.map((l) => l.displayText).join(" ")).replace(/\s+/g, " ").trim();
  const joined = nfc(cues.flatMap((c) => c.lines).join(" ")).replace(/\s+/g, " ").trim();
  if (exact && joined !== spoken) add("SUB_TEXT", "HIGH", "Khoảng trắng giữa các từ bị mất hoặc thêm so với kịch bản");

  let offset = 0;
  cues.forEach((c, i) => {
    const next = cues[i + 1], seconds = (c.end - c.start) / timeline.rate, chars = size(nfc(c.lines.join(" ")));
    const first = offset, last = offset + shown[i].length;
    offset = last;
    if (!Number.isInteger(c.start) || !Number.isInteger(c.end) || c.start < 0 || c.end <= c.start || c.end > timeline.samples) add("SUB_ORDER", "HIGH", "Mốc thời gian không hợp lệ", i);
    if (c.start % frame) add("SUB_FRAME", "LOW", "Điểm bắt đầu không trùng khung hình", i);
    if (next) {
      if (next.start <= c.start) add("SUB_ORDER", "HIGH", "Phụ đề sau bắt đầu không muộn hơn phụ đề này", i);
      else if (next.start < c.end) add("SUB_OVERLAP", "HIGH", "Hai phụ đề chồng nhau", i);
      else if (next.start > c.end && next.start - c.end < LIMITS.gapFrames * frame) add("SUB_GAP", "LOW", "Khe hở dưới 2 khung hình gây chớp", i);
    }
    if (exact) {
      const said = at.slice(first, last).filter(Boolean), slack = LIMITS.syncFrames * frame;
      if (said.length) {
        const from = said[0].start, to = said.at(-1).end;
        if (Math.abs(c.start - from) > slack) add("SUB_SYNC", "HIGH", `Bắt đầu lệch ${((c.start - from) / frame).toFixed(1)} khung so với lời`, i);
        if (to - c.end > slack) add("SUB_SYNC", "HIGH", `Tắt sớm ${((to - c.end) / frame).toFixed(1)} khung trước khi đọc xong`, i);
      }
    }
    // How long it could have stayed: that decides whether a fast or short cue is our fault.
    const limit = Math.min(c.start + LIMITS.maxSeconds * timeline.rate, next ? next.start : timeline.samples);
    const couldWait = limit - c.end >= frame;
    if (seconds > LIMITS.maxSeconds) add("SUB_DURATION", "MEDIUM", `Hiện ${seconds.toFixed(2)} giây, quá ${LIMITS.maxSeconds} giây`, i);
    if (seconds < LIMITS.minSeconds) add("SUB_DURATION", couldWait ? "MEDIUM" : "LOW", `Chỉ hiện ${seconds.toFixed(2)} giây`, i);
    if (chars / seconds > LIMITS.cps) add("SUB_SPEED", couldWait ? "MEDIUM" : "INFO", `${(chars / seconds).toFixed(1)} ký tự/giây (giới hạn ${LIMITS.cps})${couldWait ? "" : "; do giọng đọc nhanh"}`, i);
    if (c.lines.length > LIMITS.maxLines || !c.lines.length) add("SUB_LINES", "HIGH", `Có ${c.lines.length} dòng`, i);
    for (const l of c.lines) if (size(nfc(l)) > cpl) add("SUB_WIDTH", "MEDIUM", `Dòng dài ${size(nfc(l))} ký tự, giới hạn ${cpl}`, i);
  });

  const rows = cues.flatMap((c, i) => c.lines.map((text) => ({ text: nfc(text), i })));
  const own = new Set(COMPOUNDS), compounds = new Set([...own, ...GROUPS]);
  let shownSoFar = 0;
  rows.slice(1).forEach(({ text }, k) => {
    const a = rows[k];
    shownSoFar += strip(a.text).length;
    // Inside a narration line, not after punctuation: does a compound straddle the break?
    if (!lineEnds.has(shownSoFar) && !CLOSED.test(a.text)) {
      const left = a.text.split(" ").map(bare), right = text.split(" ").map(bare);
      let split = null;
      for (let i = 1; i <= 4 && i <= left.length; i++) for (let j = 1; j <= 4 && j <= right.length; j++) {
        const phrase = [...left.slice(-i), ...right.slice(0, j)].join(" ");
        if (compounds.has(phrase) && !CLOSED.test(right.slice(0, j - 1).join(" "))) split = phrase;
      }
      if (split) add("SUB_COMPOUND", "MEDIUM", `Cụm "${split}" bị chia đôi`, a.i);
      const last = left.at(-1);
      if (CONNECTORS.has(last) && !own.has(left.slice(-2).join(" ")) && !own.has(left.slice(-3).join(" "))) add("SUB_DANGLING", "LOW", `Dòng kết thúc lửng ở "${last}"`, a.i);
    }
    if (splitsNumber(a.text, text)) add("SUB_SPLIT", "HIGH", `Tách số khỏi đơn vị: "${a.text.split(" ").slice(-2).join(" ")} | ${text.split(" ").slice(0, 2).join(" ")}"`, a.i);
    for (const phrase of keep.map((p) => nfc(p).toLowerCase())) {
      const parts = phrase.split(/\s+/);
      for (let cut = 1; cut < parts.length; cut++) if (a.text.toLowerCase().endsWith(parts.slice(0, cut).join(" ")) && text.toLowerCase().startsWith(parts.slice(cut).join(" "))) add("SUB_KEEP", "MEDIUM", `Cụm "${phrase}" bị chia đôi`, a.i);
    }
  });
  return problems;
}
