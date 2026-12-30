// Bộ dựng khung hình: mỗi component chỉ tạo ra các `item` có hộp và hàm vẽ; `measure` đọc
// đúng các hộp mà `draw` tô, nên hai bên không thể lệch nhau.
import { clamp } from "../engine/math.js";
import { FAMILY, fit, formatNumber, formatValue, lineMetrics, missingGlyphs, nfc, textWidth } from "./text.js";
import { alpha, contrast, inkOn } from "./theme.js";

/** Cỡ chữ nhỏ nhất đọc được trên điện thoại (px của khung 1920×1080 hoặc 1080×1920). */
export const MIN_FONT = { landscape: { label: 28, caption: 22 }, portrait: { label: 32, caption: 26 } };

export const overlaps = (a, b, pad = 0) => a.x < b.x + b.w - pad && b.x < a.x + a.w - pad && a.y < b.y + b.h - pad && b.y < a.y + a.h - pad;
export const inside = (a, b, slack = 1) => a.x >= b.x - slack && a.y >= b.y - slack && a.x + a.w <= b.x + b.w + slack && a.y + a.h <= b.y + b.h + slack;

export function setFont(c, size, weight) {
  c.font = `${weight} ${size}px "${FAMILY}"`;
  c.fontKerning = "none";
  c.textRendering = "geometricPrecision";
  c.fontVariantLigatures = "none";
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, Math.max(w, 0), Math.max(h, 0), Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
}

export function createKit({ portrait, style, items, problems }) {
  const min = portrait ? MIN_FONT.portrait : MIN_FONT.landscape, colors = style.colors;
  const kit = {
    portrait, style, colors, items, layer: "", formatNumber, formatValue,
    size: (role) => (typeof role === "number" ? role : Math.round(style.type[role] * (portrait && role !== "display" ? 1.12 : 1))),
    min: (kind) => (kind === "caption" || kind === "watermark" ? min.caption : min.label),
    problem(code, severity, message, ref) {
      if (!problems.some((p) => p.code === code && p.ref === ref && p.message === message)) problems.push({ code, severity, message, ref });
    },
    add(item) {
      const it = { layer: kit.layer, id: item.tid ?? item.kind, ...item };
      items.push(it);
      return it;
    },
    /** Chữ trong khung {x,y,w,h}: tự ngắt dòng và co; hộp trả về ôm sát chữ. */
    text({ text, x, y, w, h = Infinity, size = "body", weight = 400, align = "left", valign = "top", color = colors.text, bg = colors.surface, maxLines, min: floor, kind = "text", ...rest }) {
      const value = nfc(text), want = kit.size(size);
      const f = fit(value, { width: w, height: h, size: want, min: Math.min(want, floor ?? kit.min(kind)), weight, maxLines });
      const ref = `${kit.layer}/${rest.id ?? rest.tid ?? kind}`;
      if (!f.ok) kit.problem("overflow", "HIGH", `Chữ không vừa khung ở cỡ nhỏ nhất: "${value.slice(0, 60)}"`, ref);
      const missing = missingGlyphs(value);
      if (missing.length) kit.problem("missing-glyph", "HIGH", `Phông không có ký tự ${[...new Set(missing)].join(" ")}`, ref);
      const left = align === "center" ? x + (w - f.w) / 2 : align === "right" ? x + w - f.w : x;
      const top = h === Infinity || valign === "top" ? y : valign === "middle" ? y + (h - f.h) / 2 : y + h - f.h;
      return kit.add({
        ...rest, kind, x: left, y: top, w: f.w, h: f.h, text: value, fontSize: f.size, lines: f.lines, color, bg,
        paint(c) {
          setFont(c, f.size, weight);
          c.fillStyle = color;
          f.lines.forEach((line, i) => {
            const spare = f.w - textWidth(line, f.size, weight);
            c.fillText(line, this.x + (align === "center" ? spare / 2 : align === "right" ? spare : 0), this.y + f.ascent + i * f.lineHeight);
          });
        },
      });
    },
    /** Chiều cao chữ sẽ chiếm, không tạo item. */
    measureText(text, { w, size = "body", weight = 400, maxLines, kind = "text", h }) {
      const want = kit.size(size);
      return fit(nfc(text), { width: w, height: h, size: want, min: Math.min(want, kit.min(kind)), weight, maxLines });
    },
    lineHeight: (role, weight) => lineMetrics(kit.size(role), weight).lineHeight,
    /** Thẻ nổi nhẹ trên nền với bóng tiếp xúc mềm. */
    card(x, y, w, h, { tid, fill = colors.surface, stripe, ...rest } = {}) {
      // Bóng mềm trên CPU đắt: thẻ đã đáp được vẽ sẵn một lần cho mỗi tỷ lệ khung rồi dán lại.
      const settled = new Map();
      const slab = (c, box, lift) => {
        const face = () => { roundRect(c, box.x, box.y, w, h, style.radius); c.fillStyle = fill; c.fill(); };
        // Bề dày tấm thẻ ở phía khuất đèn, rồi bóng rộng và bóng tiếp xúc khít dần khi thẻ đáp xuống.
        roundRect(c, box.x - style.light.x * 5, box.y + 8, w, h, style.radius); c.fillStyle = "rgba(10,14,28,0.13)"; c.fill();
        softShadow(c, style, face, lift);
        face();
        if (stripe) { c.save(); roundRect(c, box.x, box.y, w, h, style.radius); c.clip(); c.fillStyle = stripe; c.fillRect(box.x, box.y, 12, h); c.restore(); }
      };
      return kit.add({
        ...rest, kind: "card", tid, x, y, w, h, anim: "rise",
        paint(c, { p }) {
          if (p < 1) return slab(c, this, 1 - p);
          const scale = c.getTransform().a, pad = 100;
          let sprite = settled.get(scale);
          if (!sprite) {
            sprite = new OffscreenCanvas(Math.ceil((w + pad * 2) * scale), Math.ceil((h + pad * 2) * scale));
            const s = sprite.getContext("2d", { willReadFrequently: true });
            s.scale(scale, scale);
            slab(s, { x: pad, y: pad }, 0);
            if (settled.size > 3) settled.clear();
            settled.set(scale, sprite);
          }
          c.drawImage(sprite, this.x - pad, this.y - pad, sprite.width / scale, sprite.height / scale);
        },
      });
    },
    inkOn, alpha, contrast,
  };
  return kit;
}

// `lift` 0..1: vật còn lơ lửng thì bóng rộng, nhạt và xa; đáp xuống thì khít lại.
export function softShadow(c, style, paint, lift = 0) {
  // shadowBlur và độ lệch tính bằng điểm ảnh thật: nhân tỷ lệ để mọi độ phân giải giống nhau.
  const { alpha: a, blur, y } = style.shadow, k = c.getTransform().a;
  for (const [spread, reach, strength] of [[1.6, 1.8, a], [0.3, 0.35, a * 0.9]]) {
    c.save();
    c.shadowColor = `rgba(8,12,24,${strength * (1 - 0.45 * lift)})`;
    c.shadowBlur = k * blur * spread * (1 + 1.4 * lift);
    // Bóng đổ ngược hướng đèn.
    c.shadowOffsetX = -style.light.x * k * y * reach * (1 + 2 * lift);
    c.shadowOffsetY = Math.abs(style.light.y) * k * y * reach * (1 + 2 * lift);
    paint();
    c.restore();
  }
}

export const DASHES = [[], [20, 12], [4, 11], [26, 9, 4, 9], [11, 7], [34, 12]];

export function marker(c, shape, x, y, r, color, hollow) {
  c.save();
  c.beginPath();
  const k = shape % 6;
  if (k === 0) c.arc(x, y, r, 0, Math.PI * 2);
  else if (k === 1) c.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
  else if (k === 2) { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 1.1, y + r * 0.8); c.lineTo(x - r * 1.1, y + r * 0.8); c.closePath(); }
  else if (k === 3) { c.moveTo(x, y - r * 1.3); c.lineTo(x + r * 1.2, y); c.lineTo(x, y + r * 1.3); c.lineTo(x - r * 1.2, y); c.closePath(); }
  else if (k === 4) { c.moveTo(x, y + r * 1.2); c.lineTo(x + r * 1.1, y - r * 0.8); c.lineTo(x - r * 1.1, y - r * 0.8); c.closePath(); }
  else for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.55 : r * 1.35; c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath();
  c.lineWidth = 4;
  c.strokeStyle = color;
  c.fillStyle = color;
  if (!hollow) c.fill();
  c.stroke();
  c.restore();
}

/** Tô mảng bằng màu và hoa văn: các chuỗi vẫn phân biệt được khi bỏ màu. */
export function patternFill(c, index, color, trace, box) {
  c.save();
  c.beginPath();
  trace(c);
  c.fillStyle = color;
  c.fill();
  const k = index % 6;
  if (k) {
    c.clip();
    c.strokeStyle = c.fillStyle = alpha(inkOn(color), 0.45);
    c.lineWidth = 4;
    const { x, y, w, h } = box, step = 22;
    c.beginPath();
    if (k === 1 || k === 4) for (let d = -h; d < w; d += step) { c.moveTo(x + d, y + h); c.lineTo(x + d + h, y); }
    if (k === 4) for (let d = 0; d < w + h; d += step) { c.moveTo(x + d, y + h); c.lineTo(x + d - h, y); }
    if (k === 3) for (let d = step / 2; d < h; d += step) { c.moveTo(x, y + d); c.lineTo(x + w, y + d); }
    if (k === 5) for (let d = step / 2; d < w; d += step) { c.moveTo(x + d, y); c.lineTo(x + d, y + h); }
    c.stroke();
    if (k === 2) for (let j = step / 2; j < h; j += step) for (let i = step / 2; i < w; i += step) { c.beginPath(); c.arc(x + i, y + j, 4, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
}

/** Chỗ đầu tiên trong `candidates` không đè lên `taken` và nằm trong `bounds`. */
export function place(candidates, taken, bounds) {
  return candidates.find((box) => inside(box, bounds) && !taken.some((o) => overlaps(box, o))) ?? null;
}

export function niceTicks(lo, hi, count = 5) {
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) * mag;
  const from = Math.floor(lo / step + 1e-9) * step, to = Math.ceil(hi / step - 1e-9) * step, ticks = [];
  for (let i = 0; from + i * step <= to + step / 2; i++) ticks.push(Math.round((from + i * step) * 1e9) / 1e9);
  return { min: ticks[0], max: ticks.at(-1), ticks };
}

export const lerpBox = (a, b, p) => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, w: a.w + (b.w - a.w) * p, h: a.h + (b.h - a.h) * p });
export { clamp };
