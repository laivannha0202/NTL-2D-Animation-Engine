// Display text -> spoken Vietnamese, keeping which characters of one became which of the other.
// A single left-to-right scan: at each position the first matching rule wins.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const LEXICON_FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "config", "voices", "pronunciation.vi.json");
export const loadLexicon = (file = LEXICON_FILE) => JSON.parse(readFileSync(file, "utf8")).words;

const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

/** 0..999. `full`: higher groups exist, so the hundreds place is spoken even when it is zero. */
function group(n, full) {
  const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10, out = [];
  if (h || full) out.push(DIGITS[h], "trăm");
  if (t === 0) {
    if (u) out.push(...(h || full ? ["linh"] : []), DIGITS[u]);
  } else {
    out.push(...(t === 1 ? ["mười"] : [DIGITS[t], "mươi"]));
    if (u === 1 && t > 1) out.push("mốt");
    else if (u === 5) out.push("lăm");
    else if (u) out.push(DIGITS[u]);
  }
  return out;
}

function integerWords(n, full = false) {
  if (n >= 1_000_000_000n) {
    const rest = n % 1_000_000_000n;
    return [...integerWords(n / 1_000_000_000n, full), "tỷ", ...(rest ? integerWords(rest, true) : [])];
  }
  const out = [];
  const value = Number(n);
  for (const [size, name] of [[1_000_000, "triệu"], [1000, "nghìn"], [1, ""]]) {
    const part = Math.floor(value / size) % 1000;
    if (part) out.push(...group(part, full || out.length > 0), ...(name ? [name] : []));
  }
  return out;
}

const digitWords = (s) => [...s].map((d) => DIGITS[d]).join(" ");

/** A string of digits; a leading zero or an absurd length is read digit by digit. */
export function readInteger(s) {
  if (/^0\d/.test(s) || s.length > 18) return digitWords(s);
  const n = BigInt(s);
  return n === 0n ? "không" : integerWords(n).join(" ");
}

// "1.250,5" Vietnamese; "1.5" / "4.0" keep the spoken "chấm".
const NUM = String.raw`(?:\d{1,3}(?:\.\d{3})+(?!\d)|\d+)(?:,\d+)?`;
function readNumber(s) {
  const [whole, decimals] = s.replace(/\.(?=\d{3}(?!\d))/g, "").split(",");
  const [head, ...dots] = whole.split(".");
  let out = readInteger(head);
  for (const d of dots) out += ` chấm ${readInteger(d)}`;
  if (decimals !== undefined) out += ` phẩy ${decimals.length <= 2 && decimals[0] !== "0" ? readInteger(decimals) : digitWords(decimals)}`;
  return out;
}
const signed = (s) => (/^[-−]/.test(s) ? `âm ${readNumber(s.slice(1))}` : readNumber(s));

const ORDINAL = (n) => (n === 1 ? "nhất" : n === 4 ? "tư" : readInteger(String(n)));
const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const roman = (s) => [...s].reduce((sum, c, i) => sum + (ROMAN[c] < (ROMAN[s[i + 1]] ?? 0) ? -ROMAN[c] : ROMAN[c]), 0);

const LETTERS = { A: "a", B: "bê", C: "xê", D: "đê", Đ: "đê", E: "e", F: "ép", G: "gi", H: "hát", I: "i", J: "gi", K: "ca", L: "lờ", M: "mờ", N: "nờ", O: "o", P: "pê", Q: "quy", R: "rờ", S: "ét", T: "tê", U: "u", V: "vê", W: "vê kép", X: "ích", Y: "i dài", Z: "dét" };
const spell = (s) => [...s].map((c) => (/\d/.test(c) ? DIGITS[c] : LETTERS[c.toUpperCase()] ?? c)).join(" ");

const UNITS = {
  "km/h": "ki lô mét trên giờ", "m/s": "mét trên giây", "km²": "ki lô mét vuông", km2: "ki lô mét vuông", "m²": "mét vuông", m2: "mét vuông", "m³": "mét khối", m3: "mét khối",
  km: "ki lô mét", cm: "xăng ti mét", mm: "mi li mét", nm: "na nô mét", "µm": "mi crô mét", m: "mét", kg: "ki lô gam", mg: "mi li gam", g: "gam", ml: "mi li lít", l: "lít", ha: "héc ta",
  "°C": "độ C", "°F": "độ F", "°": "độ", kWh: "ki lô oát giờ", MWh: "mê ga oát giờ", GWh: "gi ga oát giờ", TWh: "tê ra oát giờ", kW: "ki lô oát", MW: "mê ga oát", GW: "gi ga oát",
  Hz: "héc", kHz: "ki lô héc", MHz: "mê ga héc", GHz: "gi ga héc", KB: "ki lô bai", MB: "mê ga bai", GB: "gi ga bai", TB: "tê ra bai",
  "%": "phần trăm", "‰": "phần nghìn", "₫": "đồng", "đ": "đồng", "€": "ơ rô", "$": "đô la",
};
const CURRENCY = { $: "đô la", "US$": "đô la Mỹ", "€": "ơ rô", "£": "bảng Anh", "¥": "yên", "₫": "đồng" };
const SYMBOLS = { "&": "và", "=": "bằng", "+": "cộng", "×": "nhân", "÷": "chia", "≈": "xấp xỉ", "<": "nhỏ hơn", ">": "lớn hơn", "≤": "nhỏ hơn hoặc bằng", "≥": "lớn hơn hoặc bằng", "→": "đến", "%": "phần trăm", "$": "đô la", "°": "độ" };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const L = "\\p{L}\\p{M}";
const END = `(?![${L}\\d])`;
const UNIT_RE = Object.keys(UNITS).sort((a, b) => b.length - a.length).map(esc).join("|");
const date = (d, m, y, before) => `${/ngày\s*$/i.test(before) ? "" : "ngày "}${readInteger(String(+d))} tháng ${+m === 4 ? "tư" : readInteger(String(+m))}${y ? ` năm ${readInteger(y)}` : ""}`;
const clock = (h, m, s) => `${readInteger(String(+h))} giờ${+m || s ? ` ${readInteger(String(+m))} phút` : ""}${s ? ` ${readInteger(String(+s))} giây` : ""}`;
const validDate = (d, m) => +d >= 1 && +d <= 31 && +m >= 1 && +m <= 12;

/** Rules as [regex, (match, context) -> spoken | null]; null lets the next rule try. */
function rules(lexicon) {
  const keys = Object.keys(lexicon).sort((a, b) => b.length - a.length);
  const out = [
    // Web addresses are never spelled out symbol by symbol.
    [/(?:https?:\/\/|www\.)[^\s<>"')\]]+[^\s<>"')\].,;:!?]/u, (m, c) => {
      const host = m[0].replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#:]/)[0];
      const readable = /^[a-z\d-]{2,20}(\.[a-z\d-]{2,12}){1,3}$/i.test(host);
      c.problem("URL_SHORTENED", "LOW", readable ? `URL "${m[0]}" chỉ đọc tên miền` : `URL "${m[0]}" bị bỏ khỏi lời đọc`);
      return readable ? host.split(".").join(" chấm ") : "";
    }],
    [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/u, (m, c) => (c.problem("EMAIL_DROPPED", "LOW", `Địa chỉ thư "${m[0]}" bị bỏ khỏi lời đọc`), "")],
  ];
  if (keys.length) out.push([new RegExp(`(?<![${L}\\d])(?:${keys.map((k) => esc(k) + (/[\p{L}\d]$/u.test(k) ? END : "")).join("|")})`, "u"), (m, c) => {
    c.used[m[0]] = lexicon[m[0]];
    // "v.v." at the end of a sentence must keep its full stop.
    return lexicon[m[0]] + (m[0].endsWith(".") && /^\s*($|\p{Lu})/u.test(c.after) && /v\.v\.$/.test(m[0]) ? "." : "");
  }]);
  out.push(
    // Roman numerals only after words that make them numbers.
    [/(?<=(?:thế kỷ|Thế kỷ|thiên niên kỷ|Thế chiến|thế chiến|quý|Quý|khóa|Khóa|chương|Chương|phần|Phần|giai đoạn|lần thứ|thứ|đời|Đại hội)\s)[IVXLC]+(?![\p{L}\d])/u, (m, c) => {
      const n = roman(m[0]);
      const ordinal = /(Thế chiến|thế chiến|thiên niên kỷ|lần thứ|thứ|Đại hội)\s$/u.test(c.before);
      if (ordinal) return /thứ\s$/.test(c.before) ? ORDINAL(n) : `thứ ${ORDINAL(n)}`;
      return /kỷ\s$/u.test(c.before) && n <= 10 ? `thứ ${ORDINAL(n)}` : readInteger(String(n));
    }],
    [/(?<=(?:thứ|Thứ|hạng)\s)\d+(?![.,]?\d)/u, (m, c) => (/hạng\s$/.test(c.before) && m[0] !== "1" ? readInteger(m[0]) : ORDINAL(+m[0]))],
    [/(\d+)(?:st|nd|rd|th)(?![\p{L}\d])/u, (m) => `thứ ${ORDINAL(+m[1])}`],
    // Dates and times before plain numbers.
    [/(\d{4})-(\d{2})-(\d{2})(?!\d)/u, (m, c) => (validDate(m[3], m[2]) ? date(m[3], m[2], m[1], c.before) : null)],
    [/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?!\d)/u, (m, c) => (validDate(m[1], m[2]) ? date(m[1], m[2], m[3], c.before) : null)],
    [/(?<=[Tt]háng\s)(\d{1,2})\/(\d{4})(?!\d)/u, (m) => `${+m[1] === 4 ? "tư" : readInteger(String(+m[1]))} năm ${readInteger(m[2])}`],
    [/(\d{1,2})\/(\d{4})(?!\d)/u, (m) => (+m[1] >= 1 && +m[1] <= 12 ? `tháng ${+m[1] === 4 ? "tư" : readInteger(String(+m[1]))} năm ${readInteger(m[2])}` : null)],
    [/(?<=[Nn]gày\s)(\d{1,2})\/(\d{1,2})(?![\d/])/u, (m, c) => (validDate(m[1], m[2]) ? date(m[1], m[2], "", c.before) : null)],
    [/([01]?\d|2[0-4]):([0-5]\d)(?::([0-5]\d))?(?!\d)/u, (m) => clock(m[1], m[2], m[3])],
    [/([01]?\d|2[0-4])h([0-5]\d)?(?![\p{L}\d])/u, (m) => clock(m[1], m[2] ?? "0")],
    // Phone-like numbers.
    [/0\d{2,3}(?:[ .]\d{3}){2}(?!\d)|0\d{7,10}(?![\d,])/u, (m) => digitWords(m[0].replace(/\D/g, ""))],
    // Money written symbol first; scale words stay between number and currency.
    [new RegExp(String.raw`(US\$|[$€£¥₫])\s?([-−]?${NUM})(\s(?:nghìn|ngàn|triệu|tỷ|tỉ)(?:\s(?:tỷ|tỉ))?${END})?`, "u"), (m) => `${signed(m[2])}${m[3] ?? ""} ${CURRENCY[m[1]]}`],
    // Ranges: the unit after the second number serves both.
    [new RegExp(String.raw`(${NUM})\s?[-–—~]\s?(${NUM})(?:\s?(${UNIT_RE})${END})?`, "u"), (m) => `${readNumber(m[1])} đến ${readNumber(m[2])}${m[3] ? ` ${UNITS[m[3]]}` : ""}`],
    [/(\d+)\/(\d+)(?![\d/])(?=\s?(km\/h|m\/s)?)/u, (m) => `${readInteger(m[1])} ${+m[1] < +m[2] && +m[2] <= 100 ? "phần" : "trên"} ${readInteger(m[2])}`],
    [new RegExp(String.raw`((?:(?<![\p{L}\d])[-−])?${NUM}(?:\.\d{1,2}(?!\d))*)(?:\s?(${UNIT_RE})${END})?`, "u"), (m, c) => {
      if (/\d\.\d/.test(m[1].replace(/\.(?=\d{3}(?!\d))/g, ""))) c.problem("NUMBER_DOT", "LOW", `"${m[1]}": dấu chấm được đọc là "chấm"; số thập phân tiếng Việt viết bằng dấu phẩy`);
      return `${signed(m[1])}${m[2] ? ` ${UNITS[m[2]]}` : ""}`;
    }],
    // Letters and digits glued together (M4, F16).
    [/(?<![\p{L}\d])([A-ZĐ]{1,4})-?(\d{1,3})(?![\p{L}\d])/u, (m) => `${spell(m[1])} ${readInteger(m[2])}`],
    [/(?<![\p{L}\d])[A-ZĐ]{2,6}(?![\p{L}\d])/u, (m, c) => {
      // A word in capitals with a vowel may be a word ("NAM", "VIỆT"): leave it to the model.
      if (m[0].length > 3 && /[AEIOUY]/.test(m[0])) return null;
      if (/^\s*\p{Lu}{2,}/u.test(c.after) && /[AEIOUY]/.test(m[0])) return null;
      c.problem("ACRONYM_SPELLED", "INFO", `"${m[0]}" được đánh vần; thêm vào từ điển phát âm nếu cần đọc khác`);
      return spell(m[0]);
    }],
    [/[&=+×÷≈<>≤≥→%$°]/u, (m) => SYMBOLS[m[0]]],
    [/\s*[([]\s*/u, () => ", "],
    [/\s*[)\]](?=\s*[.!?,;:…])/u, () => ""],
    [/\s*[)\]]/u, () => ","],
    [/[\p{Extended_Pictographic}\u{FE0F}#*_^~|\\{}]+/u, () => ""],
  );
  return out.map(([re, fn]) => [new RegExp(re.source, `${re.flags}y`), fn]);
}

const cache = new WeakMap();
const PLAIN = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/uy;

/**
 * { display, spoken, tokens: [{ display: [from, to], spoken: [from, to] }], problems, used }.
 * Character offsets into `display` (NFC of the input) and `spoken`; `used` = lexicon entries applied.
 */
export function normalize(displayText, { lexicon = loadLexicon() } = {}) {
  const display = String(displayText ?? "").normalize("NFC");
  if (!cache.has(lexicon)) cache.set(lexicon, rules(Object.fromEntries(Object.entries(lexicon).map(([k, v]) => [k.normalize("NFC"), v.normalize("NFC")]))));
  const list = cache.get(lexicon);
  const tokens = [], problems = [], used = {};
  let spoken = "", glue = false;
  const emit = (text, from, to, word) => {
    // A replacement that touches letters on either side needs its own spaces.
    if (text && spoken && /[\p{L}\d]$/u.test(spoken) && (glue || word === "rule") && /^[\p{L}\d]/u.test(text)) spoken += " ";
    const start = spoken.length;
    spoken += text;
    if (word && text) tokens.push({ display: [from, to], spoken: [start, spoken.length] });
    glue = word === "rule";
  };
  for (let i = 0; i < display.length; ) {
    let hit = null;
    const context = { before: display.slice(0, i), used, problem: (code, severity, message) => problems.push({ code, severity, message, ref: `${i}` }) };
    for (const [re, fn] of list) {
      re.lastIndex = i;
      const m = re.exec(display);
      if (!m || !m[0]) continue;
      context.after = display.slice(i + m[0].length);
      const text = fn(m, context);
      if (text === null) continue;
      hit = { text, end: i + m[0].length };
      break;
    }
    if (hit) {
      emit(hit.text, i, hit.end, /[\p{L}\d]/u.test(hit.text) ? "rule" : false);
      i = hit.end;
      continue;
    }
    PLAIN.lastIndex = i;
    const word = PLAIN.exec(display)?.[0];
    const piece = word ?? String.fromCodePoint(display.codePointAt(i));
    emit(piece, i, i + piece.length, word ? "plain" : false);
    i += piece.length;
  }
  // Tidy the spaces dropped pieces left behind, keeping the token offsets true.
  const map = new Array(spoken.length + 1);
  let clean = "";
  for (let i = 0; i < spoken.length; i++) {
    map[i] = clean.length;
    const c = /\s/.test(spoken[i]) ? " " : spoken[i];
    if (c === " " && (!clean || clean.endsWith(" "))) continue;
    if (/[.,;:!?…]/.test(c) && clean.endsWith(" ")) clean = clean.slice(0, -1);
    if (c === "," && /[,;:.!?…]$/.test(clean)) continue;
    clean += c;
  }
  map[spoken.length] = clean.length;
  clean = clean.trimEnd();
  const moved = tokens.map((t) => ({ display: t.display, spoken: [Math.min(map[t.spoken[0]], clean.length), Math.min(map[t.spoken[1]], clean.length)] }));
  return { display, spoken: clean, tokens: moved, problems, used };
}

const ABBREVIATION = /(?:^|[\s(])(?:TP|Tp|TS|GS|PGS|ThS|BS|KS|St|Dr|Mr|Mrs|Ms|No|PGS\.TS|\p{Lu})\.$/u;

/** Sentences of a narration text. Never splits inside a number or after an abbreviation. */
export function splitSentences(text) {
  const out = [];
  for (const paragraph of String(text).normalize("NFC").split(/[\r\n]+/)) {
    let from = 0;
    for (const m of paragraph.matchAll(/(?:[.!?]|…)+["'”’)\]]*(?=\s|$)/gu)) {
      const end = m.index + m[0].length;
      const next = paragraph.slice(end).trimStart();
      // Lower case after the mark means the sentence goes on (also covers "v.v." in the middle).
      if (next && /^[\p{Ll}\d]/u.test(next) && !/^\d[\d.,]*\s+\p{Ll}/u.test(next)) continue;
      if (next && m[0] === "." && ABBREVIATION.test(paragraph.slice(0, end))) continue;
      out.push(paragraph.slice(from, end).trim());
      from = end;
    }
    out.push(paragraph.slice(from).trim());
  }
  return out.filter(Boolean);
}
