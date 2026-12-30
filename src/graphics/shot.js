// Cảnh đồ họa dựng từ dữ liệu cho engine 2D sẵn có: `fromData(shot)` trả một scene như các
// episode, `measure` trả hộp của mọi thứ sẽ vẽ và lỗi bố cục, chạy được trong Node.
import { clamp, ease, progress } from "../engine/math.js";
import * as charts from "./charts.js";
import * as cards from "./cards.js";
import * as diagrams from "./diagrams.js";
import * as media from "./media.js";
import { backdrop } from "./backdrop.js";
import { worldMap } from "./map.js";
import { createKit, inside, overlaps, roundRect, setFont } from "./kit.js";
import { FAMILY, FONT_URLS, fit, nfc, textWidth } from "./text.js";
import { DEFAULT_STYLE, STYLE_PAIRS, contrast, resolveStyle } from "./theme.js";

export const TRANSITIONS = ["cut", "match", "fade", "dissolve", "wipe", "iris", "whip", "leaves", "pass"];

const S = "string", N = "number", A = "array", O = "object";
const def = (required, optional = {}, meta = {}) => ({ type: "object", required: Object.keys(required), properties: Object.fromEntries(Object.entries({ ...required, ...optional }).map(([k, type]) => [k, { type }])), ...meta });
const chart = def({ series: A, unit: S }, { decimals: N, axisTitle: S }, { dense: true });
const xy = def({ x: A, series: A, unit: S }, { decimals: N, axisTitle: S }, { dense: true });
const round = def({ slices: A, unit: S }, {}, { dense: true });
const sides = def({ left: O, right: O, unit: S }, { decimals: N });

export const COMPONENTS = {
  title: def({ text: S }, { kicker: S }),
  chapterTitle: def({ number: N, text: S }),
  statistic: def({ value: N, unit: S, label: S }, { decimals: N, from: N }, { narrow: true }),
  quote: def({ text: S, by: S }, {}, { narrow: true }),
  summary: def({ items: A }, {}, { narrow: true }),
  barChart: chart, hbarChart: chart, rankingChart: chart,
  lineChart: xy, areaChart: xy, stackedChart: xy,
  pieChart: round, donutChart: round,
  comparison: sides, beforeAfter: sides,
  progress: def({ value: N, max: N, unit: S, label: S }, {}, { narrow: true }),
  dataCard: def({ title: S, rows: A }, {}, { narrow: true, dense: true }),
  timeline: def({ events: A }, {}, { dense: true }),
  worldMap: def({}, { highlight: A, markers: A, routes: A, focus: O }, { dense: true }),
  flow: def({ nodes: A, edges: A }, { layout: S }, { dense: true }),
  exploded: def({ layers: A }, {}, { dense: true }),
  photo: def({ src: S, sha256: S, credit: S, width: N, height: N }, { focus: A }),
  character: def({ who: S }, { mood: S }),
  callout: def({ target: S }, { text: S }),
  magnifier: def({ target: S }, { text: S }),
  lowerThird: def({ title: S }, { subtitle: S }),
};
const RENDER = { ...charts, ...cards, ...diagrams, worldMap, photo: media.photo, character: media.character, callout: media.callout, magnifier: media.magnifier, progress: cards.progressBar };

/** Khung, lề an toàn và vùng dành riêng cho phụ đề (px của khung hình chuẩn 1080). */
export const frameOf = (portrait) => (portrait
  ? { w: 1080, h: 1920, safe: { x: 60, y: 150, w: 960, h: 1500 }, subtitle: { x: 60, y: 1390, w: 960, h: 250 } }
  : { w: 1920, h: 1080, safe: { x: 96, y: 54, w: 1728, h: 972 }, subtitle: { x: 240, y: 868, w: 1440, h: 158 } });

function propsProblem(name, props) {
  const schema = COMPONENTS[name];
  for (const key of schema.required) if (props[key] === undefined || (props[key] === null && !(name === "statistic" && key === "value"))) return `thiếu "${key}"`;
  for (const [key, { type }] of Object.entries(schema.properties)) {
    const v = props[key];
    if (v === undefined || v === null) continue;
    if (type === "array" ? !Array.isArray(v) : type === "number" ? !Number.isFinite(v) && !(key === "number" && typeof v === "string") : typeof v !== type) return `"${key}" phải là ${type}`;
    if (type === "array" && v.length && typeof v[0] === "object" && !Array.isArray(v[0])) {
      const ids = v.map((q) => q?.id).filter((id) => id !== undefined);
      if (new Set(ids).size !== ids.length) return `"${key}" có id trùng`;
    }
  }
  return null;
}

/* ---------- dàn trang ---------- */

function layout(shot, portrait, images) {
  const items = [], problems = [], frame = frameOf(portrait), { safe } = frame;
  let style = resolveStyle(shot.style);
  if (!style) {
    problems.push({ code: "unknown-style", severity: "MEDIUM", message: `Không có phong cách "${shot.style}"; dùng ${DEFAULT_STYLE}`, ref: shot.id });
    style = resolveStyle(DEFAULT_STYLE);
  }
  const L = createKit({ portrait, style, items, problems });
  const cues = (shot.layers ?? []).flatMap((l) => (l.cues ?? []).map((q) => {
    const parts = String(q.target ?? "").split("/");
    return { ...q, layer: l.id, target: parts.length > 1 && parts[0] === l.id ? parts.slice(1).join("/") : q.target };
  }));

  let top = safe.y, bottom = frame.subtitle.y - 18;
  L.layer = "frame";
  if (shot.watermark) {
    const size = L.size("caption"), f = fit(nfc(shot.watermark), { width: safe.w - 32, size, min: L.min("watermark"), weight: 700, maxLines: 2 });
    const w = f.w + 28, h = f.h + 4, x = safe.x + safe.w - w;
    L.add({ kind: "plate", id: "watermark-plate", x, y: top, w, h, anim: "none", still: true, paint(c) { roundRect(c, this.x, this.y, this.w, this.h, 10); c.fillStyle = style.colors.surface; c.fill(); c.lineWidth = 2; c.strokeStyle = style.colors.muted; c.stroke(); } });
    L.text({ id: "watermark", kind: "watermark", text: shot.watermark, x: x + 14, y: top + 2, w: f.w + 2, size: f.size, weight: 700, maxLines: 2, still: true, anim: "none" });
    top += h + 14;
  }
  if (shot.source) {
    const raw = nfc(Array.isArray(shot.source) ? shot.source.join("; ") : shot.source), text = /^nguồn\s*:/i.test(raw) ? raw : `Nguồn: ${raw}`;
    const f = L.measureText(text, { w: safe.w, size: "caption", maxLines: 2, kind: "caption" });
    L.text({ id: "source", kind: "caption", text, x: safe.x, y: bottom - f.h, w: safe.w, size: f.size, color: style.colors.muted, bg: style.colors.bgBottom, maxLines: 2, still: true, anim: "none" });
    bottom -= f.h + 16;
  }

  const known = [];
  for (const layer of shot.layers ?? []) {
    const props = layer.props ?? {};
    if (!COMPONENTS[layer.component]) { L.problem("unknown-component", "HIGH", `Không có component "${layer.component}"`, layer.id); continue; }
    const bad = propsProblem(layer.component, props);
    if (bad) { L.problem("bad-props", "HIGH", `${layer.component}: ${bad}`, layer.id); continue; }
    known.push({ ...layer, props });
  }
  const of = (...names) => known.filter((l) => names.includes(l.component));
  const headers = of("title", "chapterTitle"), lower = of("lowerThird"), side = of("character"), over = of("callout", "magnifier");
  const mains = known.filter((l) => ![...headers, ...lower, ...side, ...over].includes(l));
  const body = () => ({ x: safe.x, y: top, w: safe.w, h: bottom - top });
  const run = (layer, area, options) => {
    L.layer = layer.id;
    const before = items.length;
    const result = RENDER[layer.component](L, layer.props, area, options ?? { cues: cues.filter((q) => q.layer === layer.id), duration: shot.duration, images });
    for (const item of items.slice(before)) item.component = layer.component;
    return result;
  };

  const content = mains.length || side.length;
  for (const layer of lower) bottom -= run(layer, body()) + 20;
  if (content) for (const layer of headers) {
    const p = layer.component === "title" ? layer.props : { kicker: `CHƯƠNG ${layer.props.number}`, text: layer.props.text };
    L.layer = layer.id;
    top += cards.title(L, p, body()) + (portrait ? 30 : 24);
  } else headers.forEach((layer, i) => {
    const h = (bottom - top) / headers.length;
    run(layer, { x: safe.x, y: top + h * i, w: safe.w, h }, { hero: true });
  });

  let area = body();
  if (side.length) {
    let room = area;
    if (mains.length && portrait) {
      const h = Math.min(440, area.h * 0.34);
      room = { x: area.x, y: area.y + area.h - h, w: area.w, h };
      area = { ...area, h: area.h - h - 20 };
    } else if (mains.length) {
      const w = Math.min(360 * side.length, 620);
      room = { x: area.x + area.w - w, y: area.y, w, h: area.h };
      area = { ...area, w: area.w - w - 32 };
    }
    side.forEach((layer, i) => run(layer, { x: room.x + (room.w / side.length) * i, y: room.y, w: room.w / side.length, h: room.h }));
  }
  const gap = portrait ? 28 : 40;
  mains.forEach((layer, i) => {
    const n = mains.length;
    let box = portrait
      ? { x: area.x, y: area.y + i * ((area.h + gap) / n), w: area.w, h: (area.h - gap * (n - 1)) / n }
      : { x: area.x + i * ((area.w + gap) / n), y: area.y, w: (area.w - gap * (n - 1)) / n, h: area.h };
    if (COMPONENTS[layer.component].narrow && box.w > 1500) box = { ...box, x: box.x + (box.w - 1500) / 2, w: 1500 };
    run(layer, box);
  });
  L.layer = "";
  for (const layer of over) run(layer, body());

  check(L, { items, problems, frame, shot, cues, known });
  return { items, problems, frame, style, cues, subtitles: subtitleBoxes(L, shot, frame) };
}

function check(L, { items, frame, cues, known }) {
  for (const q of items) {
    const ref = `${q.layer}/${q.id}`;
    if (!inside(q, frame.safe, 2)) L.problem("overflow", "HIGH", "Phần tử nằm ngoài vùng an toàn", ref);
    if (overlaps(q, frame.subtitle, 1)) L.problem("subtitle-collision", "HIGH", "Phần tử đè lên vùng phụ đề", ref);
    if (!q.text) continue;
    if (q.fontSize < L.min(q.kind)) L.problem("too-small", "HIGH", `Cỡ chữ ${q.fontSize}px nhỏ hơn ${L.min(q.kind)}px`, ref);
    const ratio = contrast(q.color, q.bg);
    if (ratio < 4.5) L.problem("contrast", "HIGH", `Tương phản ${ratio.toFixed(2)}:1 dưới 4,5:1`, ref);
  }
  for (const [a, b] of STYLE_PAIRS) if (contrast(L.colors[a], L.colors[b]) < 4.5) L.problem("contrast", "HIGH", `Phong cách: ${a} trên ${b} dưới 4,5:1`, L.style.id);
  const texts = items.filter((q) => q.text);
  texts.forEach((a, i) => {
    for (const b of texts.slice(i + 1)) if (overlaps(a, b, 3) && a.joined !== b.id && b.joined !== a.id && !(a.layer !== b.layer && (a.component === "magnifier" || b.component === "magnifier"))) L.problem("overlap", "HIGH", `Chữ chồng nhau: "${a.text.slice(0, 30)}" và "${b.text.slice(0, 30)}"`, `${a.layer}/${a.id}`);
  });
  for (const q of cues) {
    if (!q.target || q.target === "*" || q.target === q.layer || !known.some((l) => l.id === q.layer)) continue;
    if (!items.some((it) => it.layer === q.layer && it.tid === q.target)) L.problem("unknown-target", "LOW", `Cue "${q.action}" trỏ tới "${q.target}" không có`, q.layer);
  }
}

function subtitleBoxes(L, shot, frame) {
  const zone = frame.subtitle, size = L.portrait ? 52 : 46;
  return (shot.subtitles ?? []).map((cue, i) => {
    const text = (cue.lines ?? []).map(nfc).join("\n");
    const f = fit(text, { width: zone.w - 56, height: zone.h - 16, size, min: L.min("label"), weight: 600, maxLines: L.portrait ? 4 : 2 });
    if (!f.ok) L.problem("overflow", "HIGH", "Phụ đề không vừa vùng dành riêng", `subtitle/${i}`);
    const w = f.w + 48, h = f.h + 14;
    return { start: cue.start, end: cue.end, fit: f, box: { id: `subtitle-${i}`, layer: "frame", kind: "subtitle", x: zone.x + (zone.w - w) / 2, y: zone.y + zone.h - h, w, h, text, fontSize: f.size, lines: f.lines } };
  });
}

/** Hộp của mọi phần tử ở trạng thái đầy đủ và các lỗi bố cục. */
export function measure(shot, { portrait = false } = {}) {
  const made = layout(shot, portrait, new Map());
  const boxes = made.items.map(({ id, layer, kind, x, y, w, h, text, fontSize, lines, value, axis, angle, iso3, tiny }) => ({
    id, layer, kind, x, y, w, h,
    ...(text !== undefined && { text, fontSize, lines }), ...(value !== undefined && { value }), ...(axis && { axis }), ...(angle !== undefined && { angle }), ...(iso3 && { iso3, tiny }),
  }));
  return { boxes: [...boxes, ...made.subtitles.map((s) => s.box)], safe: made.frame.safe, subtitle: made.frame.subtitle, problems: made.problems };
}

/* ---------- thời gian ---------- */

const DURATION = { grow: 0.8, draw: 1, rise: 0.45, fade: 0.4, none: 0.8 };

// Khung sườn của nội dung (thẻ, trục, bản đồ) vào ngay sau nhát cắt, kể cả khi số liệu chờ lời.
const SCAFFOLD = new Set(["card", "grid", "axis", "map", "track"]);
const LATE = new Set(["callout", "magnifier"]);

function timing(made, shot) {
  const { items, cues } = made, order = (shot.layers ?? []).map((l) => l.id);
  for (const item of items) {
    const component = item.component, late = LATE.has(component), scaffold = !late && SCAFFOLD.has(item.kind);
    const enter = component === "title" || component === "chapterTitle" ? 0 : late ? Math.min(shot.duration * 0.45, 2.2) : Math.max(0, order.indexOf(item.layer)) * 0.04;
    const last = Math.max(1, ...items.filter((q) => q.layer === item.layer).map((q) => q.order ?? 0));
    const own = cues.filter((q) => q.layer === item.layer), mine = (action) => own.filter((q) => q.action === action && (q.target === item.tid && item.tid !== undefined || !q.target || q.target === "*" || q.target === q.layer));
    const reveal = scaffold ? undefined : mine("reveal")[0]?.t;
    item.start = item.still ? 0
      : scaffold ? Math.min((item.order ?? 0) * 0.06, 0.18)
      : reveal !== undefined ? reveal + (item.order ? 0.02 : 0)
      : item.auto ?? enter + (item.order ?? 0) * Math.min(0.14, 1.4 / (last + 1));
    item.dur = item.long ?? DURATION[item.anim ?? "fade"];
    // Phần đầu tiên hiện nhanh để khung hình không trống.
    if (!item.order && item.anim !== "grow" && item.anim !== "draw") item.dur = Math.min(item.dur, 0.3);
    // Cảnh ngắn: vẫn hiện xong trước khi hết cảnh.
    if (reveal === undefined && !item.still) item.start = Math.min(item.start, Math.max(0, shot.duration * 0.7 - item.dur));
    item.hide = mine("hide")[0]?.t;
    item.marks = item.tid === undefined ? [] : own.filter((q) => (q.action === "highlight" || q.action === "unhighlight") && q.target === item.tid).sort((a, b) => a.t - b.t);
  }
}

function highlightAt(marks, t) {
  let value = 0, target = 0;
  for (const q of marks) {
    const next = q.action === "highlight" ? 1 : 0;
    value += (next - target) * ease.inOutSine(progress(t, q.t, q.t + 0.3));
    target = next;
  }
  return clamp(value);
}

function paintItem(c, item, s) {
  const alphaIn = item.anim === "none" ? (item.still ? 1 : s.p) : item.anim === "grow" ? Math.min(1, s.p * 4) : item.anim === "draw" ? Math.min(1, s.p * 5) : s.p;
  const a = alphaIn * s.alpha;
  if (a <= 0.001) return;
  c.save();
  c.globalAlpha *= a;
  if (item.shift) c.translate(...item.shift(s.p, s));
  // Thẻ sau đáp từ cao hơn một chút: thứ tự phối cảnh.
  if (item.anim === "rise") c.translate(0, (1 - s.p) * (24 + 8 * Math.min(item.order ?? 0, 4)));
  item.paint(c, s);
  c.restore();
}

function content(c, made, t, items) {
  const dim = new Map();
  const states = items.map((item) => {
    const p = item.still ? 1 : ease.outQuad(progress(t, item.start, item.start + item.dur));
    const h = highlightAt(item.marks, t);
    if (h > (dim.get(item.layer) ?? 0)) dim.set(item.layer, h);
    return { p, h };
  });
  const repaint = (to, item) => { to.save(); if (item.shift) to.translate(...item.shift(1, { t, p: 1, h: 0 })); item.paint(to, { p: 1, h: 0, t, start: item.start, repaint }); to.restore(); };
  items.forEach((item, i) => {
    const { p, h } = states[i];
    let alpha = item.hide === undefined ? 1 : 1 - progress(t, item.hide, item.hide + 0.35);
    if (item.tid !== undefined) alpha *= 1 - 0.55 * (dim.get(item.layer) ?? 0) * (1 - h);
    paintItem(c, item, { p, h, alpha, t, start: item.start, repaint });
    // Viền nhấn: chữ thì gạch chân, hình thì khung.
    if (item.ring && h > 0.01 && p > 0) {
      c.save(); c.globalAlpha *= h * alpha; c.strokeStyle = c.fillStyle = made.style.colors.accent;
      if (item.text) { roundRect(c, item.x, item.y + item.h + 1, item.w * h, 7, 3.5); c.fill(); }
      else { c.lineWidth = 6; roundRect(c, item.x - 7, item.y - 7, item.w + 14, item.h + 14, 12); c.stroke(); }
      c.restore();
    }
  });
}

function burnIn(c, made, t) {
  const cue = made.subtitles.find((s) => t >= s.start && t < s.end);
  if (!cue) return;
  const { box, fit: f } = cue, colors = made.style.colors;
  roundRect(c, box.x, box.y, box.w, box.h, 16);
  c.fillStyle = colors.subtitleBg;
  c.fill();
  setFont(c, f.size, 600);
  c.fillStyle = colors.subtitleText;
  f.lines.forEach((line, i) => c.fillText(line, box.x + (box.w - textWidth(line, f.size, 600)) / 2, box.y + 7 + f.ascent + i * f.lineHeight));
}

/* ---------- scene ---------- */

let fonts;
function loadFonts() {
  if (typeof FontFace === "undefined") return;
  return (fonts ??= Promise.all(Object.entries(FONT_URLS).map(async ([weight, url]) => {
    const face = new FontFace(FAMILY, `url("${url.href}")`, { weight });
    await face.load();
    (globalThis.document?.fonts ?? globalThis.fonts).add(face);
  })));
}

// XHR đọc được file:// trong renderer (fetch thì không); vẽ từ blob nên canvas không bị nhiễm.
const readFile = (url) => new Promise((ok, fail) => {
  const x = new XMLHttpRequest();
  x.open("GET", url.href); x.responseType = "arraybuffer";
  x.onload = () => (x.response?.byteLength ? ok(x.response) : fail(new Error(`ảnh rỗng: ${url.href}`)));
  x.onerror = () => fail(new Error(`không đọc được ảnh: ${url.href}`));
  x.send();
});

async function loadImage(props, images) {
  const url = media.photoUrl(props.src);
  if (!url) throw new Error(`ảnh không hợp lệ (phải là raster trong dự án): ${props.src}`);
  if (images.has(url.href)) return;
  const bytes = await readFile(url);
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hash !== String(props.sha256).toLowerCase()) throw new Error(`ảnh đã đổi so với khi duyệt (sha256): ${props.src}`);
  images.set(url.href, await createImageBitmap(new Blob([bytes])));
}

export function fromData(shot) {
  const images = new Map(), cache = new Map();
  const made = (portrait) => {
    let m = cache.get(portrait);
    if (!m) { m = layout(shot, portrait, images); timing(m, shot); cache.set(portrait, m); }
    return m;
  };
  const dense = (shot.layers ?? []).some((l) => COMPONENTS[l.component]?.dense);
  const asked = typeof shot.camera === "string" ? shot.camera : shot.camera?.type;
  // Máy chỉ đẩy nhẹ một lần rồi đứng; đang đọc biểu đồ, bản đồ, sơ đồ thì đứng yên.
  const zoom = (t) => (asked !== "push" || dense ? 1 : 1 + (clamp(shot.camera.zoom ?? 1.03, 1, 1.04) - 1) * ease.inOutSine(progress(t, 0.3, Math.max(1.5, shot.duration * 0.75))));
  const type = shot.transition?.in ?? "cut";
  const transitionIn = type === "cut" || type === "match" || type === "fade" || !TRANSITIONS.includes(type) ? undefined
    : { type, ...(shot.transition.duration && { duration: shot.transition.duration }), color: (resolveStyle(shot.style) ?? resolveStyle()).colors.bgBottom };

  // Mờ dần lúc mở cảnh do chính cảnh vẽ, để watermark vẫn còn ngay từ khung đầu.
  const fade = type === "fade" ? shot.transition.duration ?? 0.3 : 0;

  return {
    id: shot.id,
    duration: shot.duration,
    light: false,
    camera: (t) => ({ x: 960, y: 540, zoom: zoom(t) }),
    vertical: (t) => ({ x: 960, y: 540, w: 1080 / zoom(t) }),
    ...(transitionIn && { transitionIn }),
    sfx: shot.sfx ?? [],
    async load() {
      await loadFonts();
      if (typeof createImageBitmap === "undefined") return;
      for (const layer of shot.layers ?? []) if (layer.component === "photo") await loadImage(layer.props ?? {}, images);
    },
    draw(g, t) {
      const m = made(Boolean(g.portrait));
      backdrop(g, m.style, t, shot.duration);
      g.layer(1, (c) => {
        c.save();
        if (g.portrait) c.translate(420, -420);
        content(c, m, t, m.items.filter((q) => q.layer !== "frame"));
        if (fade && t < fade) {
          c.save(); c.globalAlpha = 1 - t / fade; c.fillStyle = m.style.colors.bgBottom; c.fillRect(-600, -900, 3120, 3720); c.restore();
        }
        content(c, m, t, m.items.filter((q) => q.layer === "frame"));
        burnIn(c, m, t);
        c.restore();
      });
    },
  };
}
