// The storyboard, decided by code from what each line means: what kind of data it speaks of,
// whether it is about change, size, places or a process. Every value drawn is a dataset cell;
// the words only choose the picture.
import { readFileSync } from "node:fs";
import { agrees, extractNumbers, nfc, parseUnit } from "../factcheck/numbers.mjs";
import { content, includesPhrase, overlap } from "../factcheck/text.mjs";
import { validate } from "../schemas/validate.mjs";
import { syllables } from "./checks.mjs";

const SCHEMA = JSON.parse(readFileSync(new URL("../schemas/storyboard.json", import.meta.url)));

// Country names as they are said, with a point to hang a marker or a route on.
const PLACES = [
  ["Việt Nam", "VNM", 106, 16], ["Trung Quốc", "CHN", 104, 35], ["Nhật Bản", "JPN", 138, 36], ["Hàn Quốc", "KOR", 128, 36], ["Triều Tiên", "PRK", 127, 40],
  ["Thái Lan", "THA", 101, 15], ["Lào", "LAO", 103, 18], ["Campuchia", "KHM", 105, 13], ["Myanmar", "MMR", 96, 21], ["Malaysia", "MYS", 102, 4],
  ["Singapore", "SGP", 104, 1], ["Indonesia", "IDN", 114, -2], ["Philippines", "PHL", 122, 13], ["Ấn Độ", "IND", 79, 22], ["Pakistan", "PAK", 70, 30],
  ["Bangladesh", "BGD", 90, 24], ["Nga", "RUS", 90, 61], ["Ukraina", "UKR", 31, 49], ["Đức", "DEU", 10, 51], ["Pháp", "FRA", 2, 47],
  ["Vương quốc Anh", "GBR", -2, 54], ["Nước Anh", "GBR", -2, 54], ["Ý", "ITA", 12, 43], ["Tây Ban Nha", "ESP", -4, 40], ["Hà Lan", "NLD", 5, 52],
  ["Thụy Sĩ", "CHE", 8, 47], ["Thụy Điển", "SWE", 16, 62], ["Na Uy", "NOR", 9, 61], ["Ba Lan", "POL", 19, 52], ["Thổ Nhĩ Kỳ", "TUR", 35, 39],
  ["Hoa Kỳ", "USA", -98, 39], ["Mỹ", "USA", -98, 39], ["Canada", "CAN", -106, 56], ["Mexico", "MEX", -102, 24], ["Brazil", "BRA", -52, -10],
  ["Argentina", "ARG", -64, -35], ["Chile", "CHL", -71, -33], ["Ai Cập", "EGY", 30, 27], ["Nam Phi", "ZAF", 25, -29], ["Nigeria", "NGA", 8, 9],
  ["Ethiopia", "ETH", 40, 9], ["Ả Rập Xê Út", "SAU", 45, 24], ["Iran", "IRN", 53, 32], ["Iraq", "IRQ", 44, 33], ["Israel", "ISR", 35, 31],
  ["Úc", "AUS", 134, -25], ["Australia", "AUS", 134, -25], ["New Zealand", "NZL", 172, -42],
];
const wholeWord = (text, name) => new RegExp(`(?<![\\p{L}])${name}(?![\\p{L}])`, "u").test(text);
const placesIn = (text) => PLACES.filter(([name]) => wholeWord(text, name))
  .sort((a, b) => text.indexOf(a[0]) - text.indexOf(b[0])).filter((p, i, all) => all.findIndex((q) => q[1] === p[1]) === i);

const USABLE = /^(approved|cleared|allowed|ok|usable)$/i;
const TYPES = {
  lineChart: "timeline", areaChart: "timeline", timeline: "timeline", beforeAfter: "comparison", comparison: "comparison", barChart: "comparison",
  hbarChart: "comparison", rankingChart: "comparison", donutChart: "statistics", pieChart: "statistics", statistic: "statistics", worldMap: "map",
  exploded: "explanation", quote: "explanation", title: "explanation", lowerThird: "explanation", character: "character-illustration", photo: "documentary-image", summary: "summary",
};
const PURPOSE = {
  timeline: "Cho thấy thay đổi theo thời gian", comparison: "So sánh độ lớn", statistics: "Làm nổi con số chính", map: "Định vị địa lý",
  process: "Giải thích quy trình", "cause-and-effect": "Chỉ ra nguyên nhân và hệ quả", explanation: "Nhấn từ khóa của ý đang nói",
  "character-illustration": "Người dẫn chuyện", "documentary-image": "Ảnh tư liệu minh họa", summary: "Tóm lại ý chính", opening: "Mở đầu bằng câu hỏi của video",
};
const DATA = new Set(["lineChart", "areaChart", "stackedChart", "barChart", "hbarChart", "rankingChart", "pieChart", "donutChart", "comparison", "beforeAfter", "statistic", "dataCard", "progress", "timeline", "worldMap"]);
const ALTERNATES = { title: "lowerThird", lowerThird: "title", barChart: "hbarChart", hbarChart: "barChart", lineChart: "areaChart", areaChart: "lineChart", donutChart: "pieChart", pieChart: "donutChart" };

// Where a sentence may be cut: after punctuation (not the comma inside "12,5") or before a conjunction.
const BOUNDARY = /[,;:—–](?=\s)|(?=\s(?:vì|nhưng|mà|nên|khi|còn|rồi|để|trong khi|tức là|sau đó|đồng thời)\s)/giu;
// An opening clause of these kinds says nothing without what follows it.
const OPENER = /^(theo|khi|nếu|tuy|mặc dù|dù|vì|nhờ|do|sau khi|trước khi|trong khi|để)\s/iu;
const wordCount = (text) => text.split(/\s+/).length;

// The last clause of a cut text must say something by itself: not "..., chỉ dùng".
const stands = (part) => { const tail = part.split(/[,;:—–]\s/u); return tail.length === 1 || wordCount(tail.at(-1)) >= 3; };

/** Text for the screen: whole, or cut only at a clause boundary. Too long beats cut mid-phrase. */
function shorten(text, limit = 9) {
  const whole = nfc(text).trim().replace(/[.!…]+$/u, "");
  if (wordCount(whole) <= limit) return whole;
  const cuts = [...whole.matchAll(BOUNDARY)].map((m) => whole.slice(0, m.index).trim().replace(/[,;:—–]+$/u, ""))
    .filter((part, i) => wordCount(part) >= 3 && wordCount(part) <= limit && stands(part) && !(OPENER.test(whole) && i === 0));
  return cuts.at(-1) ?? whole;
}

/** The last few points, as many as stay readable: never fewer than one, never cut to fit. */
function summaryItems(earlier) {
  const items = [];
  for (const text of earlier.slice(-3).reverse()) {
    const item = shorten(text, 14);
    if (items.length && wordCount([item, ...items].join(" ")) > 36) break;
    items.unshift(item);
  }
  return items.map((text, i) => ({ id: `s${i + 1}`, text }));
}
const slug = (text, i) => `n${i + 1}-${nfc(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 24)}`;
const years = (text) => extractNumbers(text).filter((n) => n.kind === "year");

/** The dataset this line is talking about, if any: named by a calculation, or holding its figures. */
function datasetOf(line, claims, datasets) {
  const numbers = extractNumbers(line.displayText).filter((n) => n.kind === "number");
  let best = null;
  for (const data of datasets) {
    const { scale, unit } = parseUnit(data.unit);
    let score = 0;
    for (const claim of claims) {
      if (claim.calculation?.includes(`[${data.datasetId}:`)) score += 10;
      // Another source may confirm the same series; the drawn values are the dataset's either way.
      if (!claim.sourceIds.includes(data.sourceId) && overlap(data.title, claim.statement) < 0.6) continue;
      const figures = [...numbers, ...extractNumbers(claim.statement).filter((n) => n.kind === "number")];
      const hits = data.rows.filter((r) => Number.isFinite(r.value) && figures.some((n) => (!n.unit || !unit || n.unit === unit) && agrees(n, r.value * scale))).length;
      if (hits) score += hits + overlap(data.title, `${line.displayText} ${claim.statement}`);
    }
    if (score > (best?.score ?? 0)) best = { data, score };
  }
  return best?.data ?? null;
}

function chartFor(data, text, decimals) {
  const rows = data.rows.slice(0, 40);
  const known = rows.filter((r) => Number.isFinite(r.value));
  if (!known.length) return null;
  const unit = data.unit;
  const label = (r) => r.label || r.period || r.id;
  const periods = rows.map((r) => String(r.period ?? ""));
  const overTime = rows.length >= 2 && new Set(periods).size === rows.length && periods.every((p) => /\d{4}/.test(p))
    && rows.every((r) => !r.label || r.label.includes(r.period) || new Set(rows.map((x) => x.label)).size === 1);
  if (rows.length === 1) return { component: "statistic", props: { value: known[0].value, unit, label: data.title, ...decimals }, marks: known };
  if (overTime) {
    if (rows.length === 2 && known.length === 2) {
      return { component: "beforeAfter", props: { left: { id: rows[0].id, label: String(rows[0].period), value: rows[0].value }, right: { id: rows[1].id, label: String(rows[1].period), value: rows[1].value }, unit, ...decimals }, marks: known };
    }
    return { component: "lineChart", props: { x: periods, series: [{ id: data.datasetId, label: data.title, values: rows.map((r) => (Number.isFinite(r.value) ? r.value : null)) }], unit, ...decimals }, marks: known, series: data.datasetId };
  }
  const total = known.reduce((a, r) => a + r.value, 0);
  if (unit === "%" && known.length === rows.length && rows.length <= 6 && known.every((r) => r.value >= 0) && Math.abs(total - 100) <= 0.5 * rows.length) {
    return { component: "donutChart", props: { slices: rows.map((r) => ({ id: r.id, label: label(r), value: r.value })), unit }, marks: known };
  }
  if (rows.length === 2 && known.length === 2) {
    return { component: "comparison", props: { left: { id: rows[0].id, label: label(rows[0]), value: rows[0].value }, right: { id: rows[1].id, label: label(rows[1]), value: rows[1].value }, unit, ...decimals }, marks: known };
  }
  const component = /xếp hạng|đứng đầu|dẫn đầu/iu.test(text) ? "rankingChart" : rows.length <= 6 && rows.every((r) => label(r).length <= 14) ? "barChart" : "hbarChart";
  return { component, props: { series: rows.slice(0, 12).map((r) => ({ id: r.id, label: label(r), value: Number.isFinite(r.value) ? r.value : null })), unit, ...decimals }, marks: known };
}

function flowFor(text) {
  const t = nfc(text).replace(/[.!?…]+$/u, "");
  const cause = t.match(/^(.+?)\s+(?:đã\s+)?(?:dẫn đến|dẫn tới|khiến|làm cho|gây ra)\s+(.+)$/iu);
  let parts, layout, type;
  if (cause) { parts = [cause[1], cause[2]]; layout = "cause"; type = "cause-and-effect"; }
  else {
    layout = /dòng tiền|chuyển tiền|thanh toán/iu.test(t) ? "money" : /chuỗi cung ứng|vận chuyển/iu.test(t) ? "supply" : /quy trình|công đoạn|các bước|sản xuất/iu.test(t) ? "process" : null;
    if (!layout) return null;
    type = "process";
    parts = t.slice(t.indexOf(":") + 1).split(/\s*(?:→|;|,|(?<!\p{L})(?:rồi|sau đó|tiếp theo|cuối cùng là|cuối cùng)(?!\p{L}))\s*/u);
  }
  parts = parts.map((p) => p.trim()).filter(Boolean).slice(0, 5);
  if (parts.length < 2 || parts.some((p) => p.split(/\s+/).length > 9)) return null;
  const nodes = parts.map((label, i) => ({ id: slug(label, i), label }));
  return { component: "flow", type, props: { nodes, edges: nodes.slice(1).map((n, i) => ({ id: `e${i + 1}`, from: nodes[i].id, to: n.id })), layout } };
}

function partsFor(text) {
  const m = nfc(text).replace(/[.!?…]+$/u, "").match(/(?:gồm|cấu tạo từ|bao gồm)\s+(?:các\s+)?(?:lớp|bộ phận|phần|linh kiện)\s*:?\s+(.+)$/iu);
  const parts = m?.[1].split(/\s*(?:,|(?<!\p{L})và(?!\p{L}))\s*/u).filter(Boolean).slice(0, 6);
  return parts?.length >= 2 ? { component: "exploded", props: { layers: parts.map((label, i) => ({ id: slug(label, i), label })) } } : null;
}

function mapFor(text) {
  const places = placesIn(nfc(text));
  if (!places.length) return null;
  const move = places.length === 2 && /(?<!\p{L})từ(?!\p{L}).+(?<!\p{L})(sang|đến|tới)(?!\p{L})/u.test(text);
  return {
    component: "worldMap", places,
    props: { highlight: places.map((p) => p[1]), markers: [], routes: move ? [{ id: "route-1", from: [places[0][2], places[0][3]], to: [places[1][2], places[1][3]] }] : [], ...(places.length === 1 ? { focus: { iso3: places[0][1] } } : {}) },
  };
}

function photoFor(line, assets) {
  const scored = assets.filter((a) => a.file && a.attribution && USABLE.test(a.rightsStatus) && content(a.subject).length)
    .map((a) => ({ a, score: overlap(a.subject, line.displayText) })).filter((x) => x.score >= 0.6).sort((x, y) => y.score - x.score);
  const asset = scored[0]?.a;
  return asset && { component: "photo", asset, props: { src: asset.file, sha256: asset.sha256, credit: asset.attribution, width: asset.width, height: asset.height } };
}

/** What one line should look like, before runs and groups are considered. */
function visualFor(line, { claims, datasets, assets, profile, index, total, earlier }) {
  const text = nfc(line.displayText);
  const quote = claims.find((c) => c.type === "quote" && (c.quote || c.statement) && (c.by || c.attribution));
  if (quote) return { component: "quote", props: { text: quote.quote || quote.statement, by: quote.by || quote.attribution } };
  const data = datasetOf(line, claims, datasets);
  if (data) {
    const decimals = data.rows.some((r) => Number.isFinite(r.value) && !Number.isInteger(r.value)) ? { decimals: 1 } : {};
    const chart = chartFor(data, text, decimals);
    if (chart) return { ...chart, data };
  }
  const explained = flowFor(text) ?? partsFor(text) ?? mapFor(text);
  if (explained) return explained;
  if (years(text).length >= 2) {
    const events = years(text).map((y, i) => {
      const claim = claims.find((c) => c.statement.includes(String(y.value))) ?? claims[0];
      return { id: `ev${i + 1}`, date: String(y.value), label: shorten(claim?.statement ?? text) };
    });
    return { component: "timeline", props: { events } };
  }
  const photo = photoFor(line, assets);
  if (photo) return photo;
  if (index === total - 1 && earlier.length >= 2) return { component: "summary", props: { items: summaryItems(earlier) } };
  if (index > 0 && profile.presenter && !claims.length) return { component: "character", props: { who: profile.presenter.who, mood: profile.presenter.mood ?? "normal" } };
  return { component: "title", props: { text: shorten(text) } };
}

function alternate(visual, line, profile) {
  const component = ALTERNATES[visual.component];
  const text = visual.props.text ?? visual.props.title;
  if (component === "lowerThird") return { ...visual, component, props: { title: text } };
  if (component === "title") return { ...visual, component, props: { text } };
  if (component) return { ...visual, component };
  return profile.presenter ? { component: "character", props: { who: profile.presenter.who, mood: profile.presenter.mood ?? "normal" } } : { component: "title", props: { text: shorten(line.displayText) } };
}

/** The same cells shown another way, for when the talk stays on them after a picture has had its time. */
function secondLook(visual) {
  const { component, props } = visual;
  const bars = (series) => ({ ...visual, component: "barChart", series: undefined, props: { series, unit: props.unit, ...(props.decimals === undefined ? {} : { decimals: props.decimals }) } });
  if (component === "beforeAfter" || component === "comparison") return bars([props.left, props.right]);
  if (component === "lineChart" && props.x.length <= 6) return bars(visual.data.rows.slice(0, 6).map((r, i) => ({ id: r.id, label: props.x[i], value: props.series[0].values[i] })));
  return ALTERNATES[component] ? { ...visual, component: ALTERNATES[component] } : visual;
}

/** Cues pin what appears to the words that name it. */
function cuesFor(line, visual) {
  const text = nfc(line.displayText), cues = [];
  const add = (word, target, action = "highlight") => cues.push({ lineId: line.lineId, word, action, target });
  if (visual.data) {
    const { scale } = parseUnit(visual.data.unit);
    for (const n of extractNumbers(text)) {
      // "tăng 25%" is a change, not the bar that stands at 25.
      if (/(?<!\p{L})(tăng|giảm)(\s+tương đối)?\s*$/iu.test(text.slice(0, n.from))) continue;
      const row = visual.marks.find((r) => (n.kind === "year" ? String(r.period) === String(n.value) : n.kind === "number" && agrees(n, r.value * scale)));
      if (row) add(n.raw, visual.series ?? (visual.component === "statistic" ? "value" : row.id));
    }
  }
  if (visual.places) for (const [name, iso3] of visual.places) if (wholeWord(text, name)) add(name, iso3);
  for (const item of visual.props.nodes ?? visual.props.layers ?? []) if (includesPhrase(text, item.label)) add(item.label, item.id, "reveal");
  return cues;
}

const onScreenWords = (props) => JSON.stringify(props).match(/"(?:text|label|title|by|date)":"[^"]*"/g)?.join(" ").split(/\s+/).length ?? 0;
const marks = (props) => props.series?.[0]?.values?.length ?? props.series?.length ?? props.slices?.length ?? props.nodes?.length ?? props.events?.length ?? props.items?.length ?? (props.left ? 2 : 1);
const seconds = (line) => syllables(line.spokenText || line.displayText) / 4 + (line.pauseBefore ?? 0) + (line.pauseAfter ?? 0);

export function direct({ narration, claims = [], datasets = [], assets = [], profile = {} }) {
  const byId = new Map(claims.map((c) => [c.claimId, c]));
  const shots = [];
  narration.lines.forEach((line, index) => {
    const own = (line.claimIds ?? []).map((id) => byId.get(id)).filter(Boolean);
    let visual = visualFor(line, { claims: own, datasets, assets, profile, index, total: narration.lines.length, earlier: narration.lines.slice(0, index).filter((l) => l.claimIds.length).map((l) => l.displayText) });
    const previous = shots.at(-1);
    const sameData = Boolean(visual.data) && previous?.visual.data?.datasetId === visual.data.datasetId;
    const signature = `${visual.component}:${JSON.stringify(visual.props)}`;
    const length = seconds(line);
    // The same picture stays on screen while the talk stays on it: no cut, no redraw.
    if (previous && (sameData || previous.signature === signature) && previous.chapterId === line.chapterId && previous.estimate + length <= previous.maxHold) {
      previous.lineIds.push(line.lineId);
      previous.claimIds = [...new Set([...previous.claimIds, ...line.claimIds])];
      previous.estimate += length;
      previous.layers[0].cues.push(...cuesFor(line, previous.visual));
      return;
    }
    if (sameData && previous.component === visual.component) visual = secondLook(visual);
    // Never three of the same kind in a row, unless it is the same data carrying on.
    if (shots.length >= 2 && shots.at(-1).component === visual.component && shots.at(-2).component === visual.component && !visual.data) visual = alternate(visual, line, profile);

    const { component, props } = visual;
    const minHold = Math.round((1.2 + 0.25 * onScreenWords(props) + (DATA.has(component) ? 0.35 * marks(props) : 0)) * 10) / 10;
    const chapterChange = previous && previous.chapterId !== line.chapterId;
    const type = index === 0 && component === "title" ? "opening" : visual.type ?? TYPES[component] ?? "explanation";
    const transition = !previous ? { type: "fade", reason: "mở đầu" }
      : sameData ? { type: "continue", reason: "cùng bộ dữ liệu" }
        : chapterChange ? { type: "chapter", reason: "sang chương mới" }
          : component === "worldMap" || previous.component === "worldMap" ? { type: "map", reason: "đổi địa điểm" }
            : own.some((c) => c.type === "causal") || /^(vì vậy|do đó|kết quả là|từ đó)/iu.test(line.displayText) ? { type: "direction", reason: "nguyên nhân dẫn đến hệ quả" }
              : { type: "cut", reason: "ý mới" };
    const fallback = component === "photo" ? { layers: [{ id: "main", component: "title", props: { text: shorten(line.displayText) }, cues: [] }] } : {};
    shots.push({
      signature, component, visual, estimate: length, maxHold: Math.min(20, minHold + 12),
      shotId: `shot-${String(shots.length + 1).padStart(3, "0")}`, chapterId: line.chapterId, lineIds: [line.lineId], claimIds: [...line.claimIds],
      type, purpose: PURPOSE[type] ?? PURPOSE.explanation, assetIds: visual.asset ? [visual.asset.assetId] : [],
      layers: [{ id: "main", component, props, cues: [{ lineId: line.lineId, at: "start", action: "reveal", target: "main" }, ...cuesFor(line, visual)] }],
      camera: DATA.has(component) || component === "flow" ? { type: "still" } : { type: "push", zoom: 1.04 },
      animation: { enter: "reveal", minHold }, labels: visual.data && /MÔ PHỎNG/u.test(visual.data.title) ? ["DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ"] : [],
      transition,
      // A new chapter is heard a moment before it is seen (J-cut); the picture times stay untouched.
      audioEvents: chapterChange ? [{ type: "j-cut", lineId: line.lineId, offset: 0.2 }] : [], fallback,
    });
  });
  const storyboard = {
    shots: shots.map(({ signature, component, visual, estimate, maxHold, ...shot }) => ({ ...shot, animation: { ...shot.animation, maxHold, estimatedSeconds: Math.round(estimate * 10) / 10 } })),
  };
  const errors = validate(SCHEMA, storyboard);
  if (errors.length) throw new Error(`storyboard sai schema: ${errors.slice(0, 5).map((e) => `${e.path} ${e.message}`).join("; ")}`);
  return storyboard;
}

