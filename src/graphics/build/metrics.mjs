// Đọc TTF → bảng advance (không kerning) và biên dọc, để Node và Chrome đo chữ giống hệt nhau.
// Chạy: node src/graphics/build/metrics.mjs  (ghi src/graphics/metrics.js)
import { readFileSync, writeFileSync } from "node:fs";

const WEIGHTS = { 400: "Regular", 600: "SemiBold", 700: "Bold" };
// Chữ Việt có dấu chồng hoặc dấu dưới, và dấu câu thò xuống: quyết định chiều cao dòng.
const VIET = "AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXYaăâbdđeêghklmnoôơpqtuưvy"
  + "()[]{},;/|" + [..."aăâeêioôơuưyAĂÂEÊIOÔƠUƯY"].flatMap((c) => ["\u0301", "\u0300", "\u0309", "\u0303", "\u0323"].map((m) => (c + m).normalize("NFC"))).join("");

function parse(file) {
  const b = readFileSync(file), tables = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    tables[b.toString("latin1", at, at + 4)] = b.readUInt32BE(at + 8);
  }
  const upm = b.readUInt16BE(tables.head + 18), longLoca = b.readInt16BE(tables.head + 50);
  const metricsCount = b.readUInt16BE(tables.hhea + 34), glyphs = b.readUInt16BE(tables.maxp + 4);
  const cmap = new Map(), base = tables.cmap;
  for (let i = 0; i < b.readUInt16BE(base + 2); i++) {
    const sub = base + b.readUInt32BE(base + 8 + i * 8), format = b.readUInt16BE(sub);
    if (format === 4) {
      const n = b.readUInt16BE(sub + 6) / 2, ends = sub + 14, starts = ends + n * 2 + 2, deltas = starts + n * 2, offsets = deltas + n * 2;
      for (let s = 0; s < n; s++) {
        const from = b.readUInt16BE(starts + s * 2), to = b.readUInt16BE(ends + s * 2), delta = b.readInt16BE(deltas + s * 2), offset = b.readUInt16BE(offsets + s * 2);
        for (let c = from; c <= to && c < 0xffff; c++) {
          let glyph = offset ? b.readUInt16BE(offsets + s * 2 + offset + (c - from) * 2) : c;
          if (!offset || glyph) glyph = (glyph + delta) & 0xffff;
          if (glyph) cmap.set(c, glyph);
        }
      }
    } else if (format === 12) {
      for (let g = 0; g < b.readUInt32BE(sub + 12); g++) {
        const at = sub + 16 + g * 12, from = b.readUInt32BE(at), to = b.readUInt32BE(at + 4), glyph = b.readUInt32BE(at + 8);
        for (let c = from; c <= to; c++) cmap.set(c, glyph + c - from);
      }
    }
  }
  const advance = (g) => b.readUInt16BE(tables.hmtx + Math.min(g, metricsCount - 1) * 4);
  const extent = (g) => {
    if (g >= glyphs) return null;
    const at = longLoca ? b.readUInt32BE(tables.loca + g * 4) : b.readUInt16BE(tables.loca + g * 2) * 2;
    const next = longLoca ? b.readUInt32BE(tables.loca + g * 4 + 4) : b.readUInt16BE(tables.loca + g * 2 + 2) * 2;
    return next > at ? [b.readInt16BE(tables.glyf + at + 4), b.readInt16BE(tables.glyf + at + 8)] : null;
  };
  let ascent = 0, descent = 0;
  for (const ch of VIET) {
    const g = cmap.get(ch.codePointAt(0));
    if (!g) throw new Error(`${file}: thiếu chữ "${ch}"`);
    const e = extent(g);
    if (e) { descent = Math.min(descent, e[0]); ascent = Math.max(ascent, e[1]); }
  }
  // Ghép các mã liên tiếp thành đoạn [mã đầu, [advance…]].
  const runs = [];
  let last = -2;
  for (const code of [...cmap.keys()].filter((c) => c >= 32).sort((x, y) => x - y)) {
    if (code !== last + 1) runs.push([code, []]);
    runs.at(-1)[1].push(advance(cmap.get(code)));
    last = code;
  }
  return { upm, ascent, descent: -descent, runs };
}

const out = Object.fromEntries(Object.entries(WEIGHTS).map(([w, name]) => [w, parse(new URL(`../../assets/fonts/BeVietnamPro-${name}.ttf`, import.meta.url))]));
writeFileSync(new URL("../metrics.js", import.meta.url), `// Sinh bởi build/metrics.mjs từ Be Vietnam Pro; không sửa tay.\nexport default ${JSON.stringify(out)};\n`);
console.log(Object.entries(out).map(([w, m]) => `${w}: ${m.runs.reduce((n, r) => n + r[1].length, 0)} chữ, ascent ${m.ascent}/${m.upm}, descent ${m.descent}`).join("\n"));
