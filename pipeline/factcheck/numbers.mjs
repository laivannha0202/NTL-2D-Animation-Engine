// Numbers as a Vietnamese reader meets them, and every calculation done on them. Code, never a model:
// the same text and data always give the same answer.

export const nfc = (text) => String(text ?? "").normalize("NFC");

const SCALES = { "trăm": 1e2, "nghìn": 1e3, "ngàn": 1e3, "vạn": 1e4, "triệu": 1e6, "tỷ": 1e9, "tỉ": 1e9, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, mn: 1e6, bn: 1e9, tn: 1e12 };
// "tỷ lệ", "tỷ giá" are not billions.
const NOT_SCALE = /^\s*(lệ|giá|trọng|suất|số)(?![\p{L}])/iu;
const SCALE_AT = /^\s*(trăm|nghìn|ngàn|vạn|triệu|tỷ|tỉ|thousand|million|billion|trillion|mn|bn|tn)(?![\p{L}])/iu;

const UNITS = [
  ["điểm phần trăm", "điểm phần trăm|điểm %|-?percentage[ -]points?"],
  ["%", "%|phần trăm|per ?cent"],
  ["đồng", "đồng|VNĐ|VND"],
  ["SGD", "SGD|đô[ -]la Singapore|Singapore dollars?"],
  ["USD", "US\\$|USD|đô[ -]la Mỹ|đô[ -]la|US dollars?|dollars?"],
  ["EUR", "EUR|euro"],
  ["km²", "km²|km2|ki-lô-mét vuông|kilômét vuông|square kilomet(?:er|re)s?|sq\\.? ?km"],
  ["km", "km|ki-lô-mét|kilômét|kilomet(?:er|re)s?"],
  ["m²", "m²|m2|mét vuông"],
  ["m", "mét|m"],
  ["ha", "ha|héc-ta|hecta|hectares?"],
  ["tấn", "tấn|tonnes?|tons?"], ["kg", "kg|ki-lô-gam"],
  ["người", "người|people|persons?|inhabitants"], ["hộ", "hộ|households?"], ["doanh nghiệp", "doanh nghiệp"], ["thuê bao", "thuê bao|subscriptions?"],
  ["°C", "°C|độ C"], ["kWh", "kWh"], ["MW", "MW"], ["GW", "GW"], ["lít", "lít"], ["lần", "lần"],
  ["năm", "năm|years?"], ["tháng", "tháng"], ["ngày", "ngày"], ["giờ", "giờ"], ["tuổi", "tuổi"],
  ["xe", "xe|vehicles?|cars"], ["chiếc", "chiếc"], ["căn", "căn"],
].map(([unit, pattern]) => [unit, new RegExp(`^\\s*(?:${pattern})(?![\\p{L}\\d])`, "iu")]);

const unitAt = (text) => {
  for (const [unit, re] of UNITS) {
    const found = text.match(re);
    if (found) return { unit, length: found[0].length };
  }
  return null;
};

const KNOWN = new Set(UNITS.map(([unit]) => unit));
/** A unit this parser can recognise in a text, so that its absence or difference means something. */
export const isUnit = (unit) => KNOWN.has(unit);

/** "tỷ đồng" → { scale: 1e9, unit: "đồng" }. Unknown words stay as the unit. */
export function parseUnit(text) {
  // Table headings as the agencies write them: "current US$", "constant 2015 US$", "% of population".
  let rest = nfc(text).trim().replace(/^(current|constant( \d{4})?)\s+/iu, ""), scale = 1, found;
  if (rest.startsWith("%")) return { scale, unit: "%" };
  while ((found = rest.match(SCALE_AT)) && !NOT_SCALE.test(rest.slice(found[0].length))) {
    scale *= SCALES[found[1].toLowerCase()];
    rest = rest.slice(found[0].length).trim();
  }
  const known = unitAt(rest);
  return { scale, unit: known && known.length === rest.length ? known.unit : rest.toLowerCase() };
}

const APPROX = [["gần", /(?:gần|suýt|chưa đến|chưa tới)\s*$/iu], ["hơn", /(?:hơn|trên|vượt|ít nhất|tối thiểu)\s*$/iu],
  ["dưới", /(?:dưới|không quá|tối đa)\s*$/iu], ["khoảng", /(?:khoảng|xấp xỉ|chừng|ước chừng|about|around|nearly)\s*$/iu]];
const YEAR_LEAD = /(?:^|[^\p{L}])(?:năm|đầu|cuối|từ|đến|tới|sang|và|giai đoạn|thời kỳ|in|since|by)\s*$|[-–/(|]\s*$/iu;
const ORDINAL_LEAD = /(?:^|[^\p{L}])(?:ngày|tháng|quý|thế kỷ|thứ|chương|bước|phần|số)\s+$/iu;

function digitValue(raw, lang) {
  const thousands = lang === "en" ? /^\d{1,3}(,\d{3})+(\.\d+)?$/ : /^\d{1,3}(\.\d{3})+(,\d+)?$/;
  let clean = raw;
  if (thousands.test(raw)) clean = lang === "en" ? raw.replace(/,/g, "") : raw.replace(/\./g, "").replace(",", ".");
  else if (lang !== "en") clean = raw.replace(",", ".");
  const decimals = clean.includes(".") ? clean.length - clean.indexOf(".") - 1 : 0;
  return { number: Number(clean), decimals, plain: /^\d+$/.test(raw) };
}

/**
 * Every number written with digits. `value` includes the scale word, `step` is the worth of the
 * last digit shown (the rounding the writer allowed themself), `kind`: number | year | ordinal.
 */
export function extractNumbers(text, { lang = "vi" } = {}) {
  const source = nfc(text), found = [];
  const re = /\d+(?:[.,]\d+)*/g;
  for (let m; (m = re.exec(source)); ) {
    const before = source.slice(0, m.index);
    // Names such as G7, COVID-19 or CO2 carry digits but are not quantities.
    if (/\p{L}$|\p{L}-$/u.test(before) && !/(?:\$|€|USD|SGD|EUR)$/.test(before)) continue;
    const { number, decimals, plain } = digitValue(m[0], lang);
    if (!Number.isFinite(number)) continue;
    let from = m.index, to = from + m[0].length, sign = 1;
    const minus = before.match(/(?:(?<=^|[\s(:])[-−]|(?<!\p{L})âm\s+)$/iu);
    if (minus) { sign = -1; from -= minus[0].length; }
    let scale = 1, rest = source.slice(to), word;
    while ((word = rest.match(SCALE_AT)) && !NOT_SCALE.test(rest.slice(word[0].length))) {
      scale *= SCALES[word[1].toLowerCase()];
      to += word[0].length;
      rest = source.slice(to);
    }
    const known = unitAt(rest);
    let unit = known?.unit ?? "";
    if (known) to += known.length;
    const money = before.match(/(?:(?<![\p{L}])(S|A|C|HK|NZ|NT)\$|US\$|\$|€|(?<![\p{L}])(USD|SGD|EUR))\s*$/u);
    if (!unit && money) unit = money[1] ? (money[1] === "S" ? "SGD" : `${money[1]}D`) : money[2] ?? (money[0].startsWith("€") ? "EUR" : "USD");
    const lead = before.slice(0, from);
    let kind = "number";
    if (plain && m[0].length === 4 && scale === 1 && number >= 1500 && number <= 2100 && (!unit || unit === "năm")
      && (YEAR_LEAD.test(lead) || /^\s*(?:$|[.,;:?!)|\-–/])/.test(rest))) { kind = "year"; if (unit === "năm") { to -= known.length; unit = ""; } }
    else if (ORDINAL_LEAD.test(lead) && plain && !unit && scale === 1) kind = "ordinal";
    else if (/^\/\d/.test(rest) || /\d\/$/.test(lead)) kind = "ordinal";
    const approx = APPROX.find(([, pattern]) => pattern.test(lead))?.[0] ?? null;
    found.push({ raw: source.slice(from, to), from, to, value: sign * number * scale, mantissa: sign * number, scale, unit, step: 10 ** -decimals * scale, approx, kind });
    re.lastIndex = Math.max(re.lastIndex, to);
  }
  // "10–15%" and "5 đến 7 triệu": the unit and scale written once belong to both ends.
  for (let i = found.length - 2; i >= 0; i--) {
    const a = found[i], b = found[i + 1];
    if (a.kind !== "year" && !a.unit && a.scale === 1 && a.mantissa <= b.mantissa && /^\s*(?:[-–]|đến|tới)\s*$/iu.test(source.slice(a.to, b.from))) {
      Object.assign(a, { unit: b.unit, scale: b.scale, value: a.mantissa * b.scale, step: a.step * b.scale, kind: "number" });
    }
  }
  return found;
}

const DIGIT = { "không": 0, "một": 1, "mốt": 1, "hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "lăm": 5, "nhăm": 5, "sáu": 6, "bảy": 7, "bẩy": 7, "tám": 8, "chín": 9 };
const BIG = { "nghìn": 1e3, "ngàn": 1e3, "vạn": 1e4, "triệu": 1e6, "tỷ": 1e9, "tỉ": 1e9 };

// Several of these words mean something else most of the time ("năm" year, "không" not, "tư" in "đầu tư").
function isNumberWord(words, i, inside) {
  const word = words[i], next = words[i + 1], prev = inside ? words[i - 1] : undefined;
  if (word === "năm") return ["mươi", "trăm", "nghìn", "ngàn", "triệu", "tỷ", "tỉ", "phần", "phẩy", "điểm"].includes(next) && !(["tỷ", "tỉ"].includes(next) && words[i + 2] === "lệ") || ["linh", "lẻ", "phẩy"].includes(prev);
  if (word === "không") return ["trăm", "phẩy", "phần"].includes(next) || prev === "phẩy";
  if (word === "tư" || word === "mốt") return prev === "mươi";
  if (word === "lăm" || word === "nhăm") return prev === "mươi" || prev === "mười" || prev in DIGIT;
  if (word in DIGIT || word === "mười") return true;
  if (!inside) return false;
  if (word === "trăm") return words[i - 1] !== "phần";
  if (word === "tỷ" || word === "tỉ") return !["lệ", "giá", "trọng", "suất", "số"].includes(next);
  if (word === "linh" || word === "lẻ" || word === "phẩy") return next in DIGIT || next === "mười";
  return word === "mươi" || word in BIG;
}

function wordsValue(words) {
  let total = 0, current = 0, pending = null, fraction = null, decimals = 0, mantissa = null;
  for (const word of words) {
    if (word === "phẩy") { fraction = []; continue; }
    if (fraction && !(word in BIG)) { fraction.push(word); continue; }
    if (fraction) {
      const [value, length] = fractionValue(fraction);
      current += (pending ?? 0) + value;
      pending = null;
      decimals = length;
      fraction = null;
    }
    if (word === "mươi") { current += (pending ?? 1) * 10; pending = null; }
    else if (word === "mười") current += 10;
    else if (word === "trăm") { current += (pending ?? 1) * 100; pending = null; }
    else if (word === "linh" || word === "lẻ") continue;
    else if (word in BIG) {
      const amount = current + (pending ?? 0);
      mantissa ??= amount;
      total = BIG[word] >= 1e9 ? (total + amount || 1) * BIG[word] : total + (amount || 1) * BIG[word];
      current = 0; pending = null;
    } else {
      if (pending !== null) current += pending * 10; // "hai lăm"
      pending = DIGIT[word];
    }
  }
  if (fraction) {
    const [value, length] = fractionValue(fraction);
    current += (pending ?? 0) + value;
    decimals = length;
  } else current += pending ?? 0;
  return { value: total + current, decimals };
}
function fractionValue(words) {
  // "không năm" is read digit by digit, "bảy mươi lăm" as one number.
  const digits = words.every((w) => w in DIGIT) ? words.map((w) => DIGIT[w]).join("") : String(wordsValue(words).value);
  return [digits ? Number(`0.${digits}`) : 0, digits.length];
}

/** Numbers spelled out. Unless `loose`, a lone digit word ("một nước", "hai bên") is not a number. */
export function extractSpoken(text, { loose = false } = {}) {
  const tokens = [...nfc(text).toLowerCase().matchAll(/[\p{L}]+|\d+|%|[^\s\p{L}\d]/gu)];
  const words = tokens.map((t) => t[0]), found = [];
  for (let i = 0; i < words.length; i++) {
    if (!isNumberWord(words, i, false)) continue;
    let end = i + 1;
    while (end < words.length && isNumberWord(words, end, true)) end++;
    const run = words.slice(i, end);
    const tail = words.slice(end, end + 3).join(" ");
    const unit = tail.startsWith("điểm phần trăm") ? "điểm phần trăm" : tail.startsWith("phần trăm") ? "%" : unitAt(tail)?.unit ?? "";
    const negative = words[i - 1] === "âm";
    const strict = run.length > 1 || run[0] === "mười" || unit === "%" || unit === "điểm phần trăm";
    if (loose || strict) {
      const { value, decimals } = wordsValue(run);
      const scale = BIG[run.at(-1)] ?? 1;
      found.push({ raw: run.join(" "), from: tokens[i].index, to: tokens[end - 1].index + words[end - 1].length, value: negative ? -value : value, unit, step: 10 ** -decimals * scale });
    }
    i = end - 1;
  }
  return found;
}

export const sum = (values) => values.reduce((a, b) => a + b, 0);
export const difference = (from, to) => to - from;
export const ratio = (part, whole) => (whole === 0 ? null : part / whole);
/** Relative change in percent: 20 → 25 is +25. */
export const percentChange = (from, to) => (from === 0 ? null : (difference(from, to) / Math.abs(from)) * 100);
/** Difference between two percentages: 20 % → 25 % is +5 points. */
export const percentagePoints = (from, to) => difference(from, to);
/** Compound annual growth rate in percent. */
export const cagr = (from, to, years) => (from <= 0 || to < 0 || !(years > 0) ? null : ((to / from) ** (1 / years) - 1) * 100);

/** Half of the last digit shown: what rounding alone can explain. */
export const tolerance = (step) => step / 2 + Math.abs(step) * 1e-9;

/** Whether a written number (from extractNumbers) may stand for `value`. */
export function agrees(written, value) {
  const x = written.value, slack = tolerance(written.step), size = Math.abs(x);
  if (Math.abs(x - value) <= slack) return true;
  if (written.approx === "hơn") return value > x && value - x <= size * 0.1 + slack;
  if (written.approx === "gần") return value < x && x - value <= size * 0.1 + slack;
  if (written.approx === "dưới") return value < x && x - value <= size * 0.25 + slack;
  return written.approx === "khoảng" && Math.abs(x - value) <= Math.max(size * 0.05, slack);
}

/** Whether the parts add up to the total, allowing each shown figure its own rounding. */
export function componentTotal(parts, total, { step = 1 } = {}) {
  const got = sum(parts);
  return { sum: got, ok: Math.abs(got - total) <= tolerance(step) * (parts.length + 1) };
}

const FACTORS = {
  length: { m: 1, km: 1e3 }, area: { "m²": 1, ha: 1e4, "km²": 1e6 }, mass: { kg: 1, "tấn": 1e3 },
  energy: { kWh: 1 }, power: { MW: 1, GW: 1e3 }, time: { "tháng": 1, "năm": 12 },
};
/** Convert between units of one kind, scale words included: convertUnit(2, "nghìn ha", "km²") = 20. */
export function convertUnit(value, from, to) {
  const a = parseUnit(from), b = parseUnit(to);
  if (a.unit === b.unit) return (value * a.scale) / b.scale;
  const family = Object.values(FACTORS).find((f) => a.unit in f && b.unit in f);
  if (!family) throw new Error(`không đổi được đơn vị "${from}" sang "${to}"`);
  return (value * a.scale * family[a.unit]) / (family[b.unit] * b.scale);
}

/** A currency is only converted with a rate someone stated, with its date. */
export function convertCurrency(value, { from, to, rate, date }) {
  if (!(rate > 0) || !date) throw new Error(`đổi ${from} sang ${to} cần tỷ giá và ngày áp dụng`);
  return { value: value * rate, unit: to, note: `1 ${from} = ${rate} ${to} (${date})` };
}

/** "real" (inflation removed), "nominal" (current prices) or null when the text does not say. */
export function priceBasis(text) {
  const t = nfc(text).toLowerCase();
  if (/giá (cố định|so sánh)|đã (điều chỉnh|loại trừ|trừ) (theo )?lạm phát|(gdp|thu nhập|lương|tăng trưởng) thực(?! tế)|constant prices|inflation[- ]adjusted|real (terms|gdp)/u.test(t)) return "real";
  return /giá hiện hành|danh nghĩa|chưa (điều chỉnh|loại trừ) lạm phát|current prices|nominal/u.test(t) ? "nominal" : null;
}

/**
 * How a sentence words the change between two values of a percentage. "Tăng 5%" for 20 % → 25 %
 * mistakes points for relative change; "tăng 25 điểm phần trăm" mistakes it the other way.
 */
export function changeWording(text, from, to) {
  const points = percentagePoints(from, to), relative = percentChange(from, to);
  const source = nfc(text), problems = [];
  for (const n of extractNumbers(source)) {
    if (n.unit !== "%" && n.unit !== "điểm phần trăm") continue;
    const lead = source.slice(Math.max(0, n.from - 40), n.from);
    const verb = lead.match(/(tăng|giảm)(?:\s+(?:thêm|bớt|lên|xuống|tương đối|tới|đến|được|khoảng|gần|hơn))*\s*$/iu);
    // "tăng lên 25%" states the new level, not the change.
    if (!verb || /(lên|xuống|đến|tới)/iu.test(verb[0])) continue;
    const signed = verb[1].toLowerCase() === "giảm" ? -Math.abs(n.value) : n.value;
    const right = n.unit === "%" ? relative : points;
    if (right !== null && agrees({ ...n, value: signed }, right)) continue;
    const other = n.unit === "%" ? points : relative;
    const code = other !== null && agrees({ ...n, value: signed }, other) ? "PERCENT_VS_POINT" : "WRONG_CHANGE";
    problems.push({ code, raw: n.raw, points, relative });
  }
  return problems;
}
