// Đo, ngắt và co chữ bằng bảng advance của Be Vietnam Pro (không kerning): Node và Chrome cho
// cùng một kết quả. Kèm định dạng số kiểu Việt, không dùng Intl.
import METRICS from "./metrics.js";

export const FAMILY = "NTL Be Vietnam";
export const FONT_URLS = {
  400: new URL("../assets/fonts/BeVietnamPro-Regular.ttf", import.meta.url),
  600: new URL("../assets/fonts/BeVietnamPro-SemiBold.ttf", import.meta.url),
  700: new URL("../assets/fonts/BeVietnamPro-Bold.ttf", import.meta.url),
};

const tables = Object.fromEntries(Object.entries(METRICS).map(([w, m]) => {
  const adv = new Map();
  for (const [from, list] of m.runs) list.forEach((v, i) => adv.set(from + i, v));
  return [w, { ...m, adv }];
}));

export const nfc = (s) => String(s ?? "").normalize("NFC");
export function textWidth(text, size, weight = 400) {
  const { adv, upm } = tables[weight];
  let units = 0;
  for (const ch of text) units += adv.get(ch.codePointAt(0)) ?? upm * 0.6;
  return (units * size) / upm;
}
export const missingGlyphs = (text) => [...text].filter((ch) => ch !== "\n" && !tables[400].adv.has(ch.codePointAt(0)));

/** Vị trí đường chân chữ và khoảng dòng đủ cho dấu chồng (Ẫ, Ỗ) và dấu nặng. */
export function lineMetrics(size, weight = 400) {
  const { ascent, descent, upm } = tables[weight];
  return { ascent: (ascent * size) / upm, descent: (descent * size) / upm, lineHeight: size * Math.max(1.4, (ascent + descent) / upm * 0.98) };
}

const UNITS = new Set("% ‰ °C °F km km² m m² m³ cm mm kg g tấn tạ tỷ tỉ triệu nghìn ngàn trăm USD EUR VND đô đồng ₫ người năm tháng ngày giờ phút giây tuổi lần ha MW GW kW kWh TWh điểm phần lượt chiếc căn con nước độ lít".split(" "));
const bare = (w) => w.replace(/^[("“]+|[.,;:!?)"”…]+$/g, "");

// Số không tách khỏi đơn vị: "5 tỷ USD", "3 điểm phần trăm" là một khối.
function tokens(text) {
  const out = [];
  let gluing = false;
  for (const word of text.split(/[ \t]+/).filter(Boolean)) {
    if (gluing && UNITS.has(bare(word))) out[out.length - 1] += ` ${word}`;
    else { out.push(word); gluing = /\d$/.test(word); continue; }
    gluing = bare(word) === word;
  }
  return out;
}

// Từ ghép hay gặp: không ngắt dòng ở giữa.
const COMPOUNDS = new Set(("việt nam|hà nội|hồ chí|chí minh|thành phố|đà nẵng|thế giới|kinh tế|xã hội|chính phủ|quốc gia|quốc tế|khu vực|phát triển|tăng trưởng|xuất khẩu|nhập khẩu|đầu tư|sản xuất|công nghiệp|nông nghiệp|dịch vụ|công nghệ|thông tin|dữ liệu|mô phỏng|kiểm thử|hệ thống|khoa học|giáo dục|y tế|môi trường|khí hậu|năng lượng|dân số|lạm phát|lãi suất|ngân hàng|thị trường|doanh nghiệp|người dân|gia đình|hộ gia|phần trăm|tương đối|tỷ lệ|kết quả|nguyên nhân|thế kỷ|trung bình|trung quốc|hoa kỳ|nhật bản|hàn quốc|châu á|châu âu|châu phi|tiết kiệm|thanh toán|chi tiêu|giá cả|đồng tiền|người dùng|quyết định|xây dựng|thương mại|tự do|hiệp định|đổi mới").split("|"));
const plain = (word) => bare(word).toLowerCase();

// Cùng số dòng như ngắt tham lam, nhưng cân các dòng, không để một chữ đứng lẻ, không xé từ ghép.
function balance(words, count, size, weight, width) {
  const n = words.length, memo = new Map();
  const best = (from, left) => {
    const key = from * 100 + left;
    if (memo.has(key)) return memo.get(key);
    let found = null, line = "";
    for (let to = from; to < n; to++) {
      line = line ? `${line} ${words[to]}` : words[to];
      const w = textWidth(line, size, weight);
      if (w > width && to > from) break;
      const last = to === n - 1;
      if (last !== (left === 1)) continue;
      const rest = last ? { cost: 0, lines: [] } : best(to + 1, left - 1);
      if (!rest) continue;
      let cost = ((width - Math.min(w, width)) / width) ** 2 + rest.cost;
      if (to === from && !line.includes(" ") && n > 3) cost += 4;
      if (!last && COMPOUNDS.has(`${plain(words[to])} ${plain(words[to + 1])}`) && !/[.,;:!?]$/.test(words[to])) cost += 8;
      if (!found || cost < found.cost) found = { cost, lines: [line, ...rest.lines] };
    }
    memo.set(key, found);
    return found;
  };
  return best(0, count)?.lines;
}

/** Các dòng không rộng quá `width` (một khối dài hơn thì đứng riêng, vẫn nguyên vẹn). */
export function wrap(text, size, weight, width) {
  const lines = [];
  for (const paragraph of nfc(text).split("\n")) {
    const words = tokens(paragraph), greedy = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next, size, weight) > width) { greedy.push(line); line = word; } else line = next;
    }
    greedy.push(line);
    lines.push(...((greedy.length > 1 && greedy.length < 12 && balance(words, greedy.length, size, weight, width)) || greedy));
  }
  return lines;
}

/** Cỡ lớn nhất trong [min, size] để chữ nằm trong khung; `ok` false khi ở cỡ `min` vẫn tràn. */
export function fit(text, { width, height = Infinity, size, min = size, weight = 400, maxLines = 99 }) {
  for (let s = size; ; s = Math.max(min, s - 2)) {
    const lines = wrap(text, s, weight, width), m = lineMetrics(s, weight);
    const w = Math.max(...lines.map((l) => textWidth(l, s, weight))), h = (lines.length - 1) * m.lineHeight + m.ascent + m.descent;
    const ok = lines.length <= maxLines && w <= width + 0.5 && h <= height + 0.5;
    if (ok || s <= min) return { size: s, lines, w, h, ok, ...m };
  }
}

export function formatNumber(value, decimals) {
  if (!Number.isFinite(value)) return "–";
  const fixed = decimals === undefined ? String(Math.round(Math.abs(value) * 100) / 100) : Math.abs(value).toFixed(decimals);
  const [int, frac] = fixed.split(".");
  return `${value < 0 && /[1-9]/.test(fixed) ? "−" : ""}${int.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${frac ? `,${frac}` : ""}`;
}
/** "25%", "1.250,5 tỷ USD"; khoảng trắng không ngắt. */
export function formatValue(value, unit = "", decimals) {
  const tight = /^(%|‰|°)/.test(unit);
  return formatNumber(value, decimals) + (unit ? (tight ? "" : "\u00a0") + unit.replace(/ /g, "\u00a0") : "");
}
