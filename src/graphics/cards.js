// Thẻ chữ và số: tiêu đề, con số nổi bật, trích dẫn, tóm tắt, thẻ dữ liệu, so sánh, niên biểu.
import { lerp } from "../engine/math.js";
import { patternFill, roundRect } from "./kit.js";
import { textWidth } from "./text.js";

/** Tiêu đề: `hero` khi đứng một mình (giữa khung), không thì là đầu trang. Trả chiều cao đã dùng. */
export function title(L, p, a, { hero } = {}) {
  const colors = L.colors, align = hero ? "center" : "left", size = hero ? "display" : "title";
  const parts = [];
  if (p.kicker) parts.push({ id: "kicker", text: p.kicker, size: "heading", weight: 600, color: colors.accent, maxLines: 2, gap: 8 });
  parts.push({ id: "text", text: p.text, size, weight: 700, color: colors.text, maxLines: L.portrait ? 4 : hero ? 3 : 2, gap: 18 });
  const sizes = parts.map((q) => L.measureText(q.text, { ...q, w: a.w }));
  const total = sizes.reduce((s, f, i) => s + f.h + parts[i].gap, 0) + 10;
  let y = hero ? a.y + Math.max(0, (a.h - total) / 2) : a.y;
  parts.forEach((q, i) => {
    const t = L.text({ ...q, tid: q.id, x: a.x, y, w: a.w, align, bg: colors.bgTop, anim: "rise", order: i });
    y += t.h + q.gap;
  });
  const w = hero ? 220 : 160;
  L.add({ tid: "text", id: "rule", kind: "rule", x: hero ? a.x + (a.w - w) / 2 : a.x, y: y - 6, w, h: 10, order: parts.length, paint(c, { p: k }) { roundRect(c, this.x, this.y, this.w * k, this.h, 5); c.fillStyle = colors.accent; c.fill(); } });
  return y + 4 - a.y;
}

export function chapterTitle(L, p, a) {
  const colors = L.colors, label = `CHƯƠNG ${p.number}`;
  const head = L.measureText(p.text, { w: a.w, size: "display", weight: 700, maxLines: L.portrait ? 4 : 2 });
  const lh = L.lineHeight("heading", 700), total = lh + 30 + head.h;
  const y = a.y + Math.max(0, (a.h - total) / 2), w = textWidth(label, L.size("heading"), 700) + 56;
  L.add({ tid: "number", id: "chip", kind: "chip", x: a.x + (a.w - w) / 2, y, w, h: lh + 8, anim: "rise", order: 0, paint(c) { roundRect(c, this.x, this.y, this.w, this.h, this.h / 2); c.fillStyle = colors.accent; c.fill(); } });
  L.text({ tid: "number", id: "number", text: label, x: a.x, y: y + 4, w: a.w, h: lh, valign: "middle", align: "center", size: "heading", weight: 700, color: colors.onAccent, bg: colors.accent, maxLines: 1, anim: "rise", order: 0, onTop: true });
  L.text({ tid: "text", id: "text", text: p.text, x: a.x, y: y + lh + 30, w: a.w, align: "center", size: head.size, weight: 700, bg: colors.bgTop, anim: "rise", order: 1 });
  return total;
}

export function statistic(L, p, a) {
  const colors = L.colors, pad = 40, w = a.w - pad * 2;
  const final = L.formatValue(p.value, "", p.decimals), unit = String(p.unit ?? "");
  const labelFit = L.measureText(p.label, { w, size: "heading", maxLines: 4 });
  const big = Math.min(L.portrait ? 230 : 250, Math.floor((a.h - labelFit.h - pad * 2) / 1.6));
  const tight = /^(%|‰|°)/.test(unit);
  let size = Math.max(big, 80);
  const unitSize = () => Math.round(size * (tight ? 0.7 : 0.38));
  const width = () => textWidth(final, size, 700) + (unit ? textWidth(unit, unitSize(), 700) + (tight ? 6 : 24) : 0);
  const unitBelow = !tight && unit && width() > w;
  while (size > 60 && (unitBelow ? textWidth(final, size, 700) : width()) > w) size -= 4;
  const numberH = L.measureText(final, { w: 1e5, size, weight: 700 }).h;
  const unitH = unitBelow ? L.measureText(unit, { w, size: "title", weight: 700 }).h : 0;
  const total = numberH + unitH + labelFit.h + 26;
  const cardH = Math.min(a.h, total + pad * 2), top = a.y + (a.h - cardH) / 2;
  L.card(a.x, top, a.w, cardH, { tid: "value", stripe: colors.accent, order: 0 });
  const y = top + (cardH - total) / 2;
  const nw = textWidth(final, size, 700), uw = unit && !unitBelow ? textWidth(unit, unitSize(), 700) + (tight ? 6 : 24) : 0;
  const nx = a.x + (a.w - nw - uw) / 2;
  const number = L.text({ tid: "value", id: "value", text: final, x: nx, y, w: nw + 2, size, weight: 700, color: colors.accent, maxLines: 1, anim: "rise", order: 1, value: p.value });
  // Đếm chỉ khi kịch bản cho số bắt đầu `from`; con số cuối luôn là con số của dữ liệu.
  if (Number.isFinite(p.from)) {
    const paint = number.paint;
    number.paint = function (c, s) {
      if (s.p >= 1) return paint.call(this, c, s);
      const text = L.formatValue(lerp(p.from, p.value, s.p), "", p.decimals ?? 0);
      c.font = `700 ${this.fontSize}px "NTL Be Vietnam"`; c.fontKerning = "none"; c.textRendering = "geometricPrecision"; c.textBaseline = "alphabetic"; c.fillStyle = colors.accent;
      c.fillText(text, this.x + this.w - textWidth(text, this.fontSize, 700), this.y + this.h * 0.82);
    };
    number.long = true;
  }
  if (unit && !unitBelow) {
    const m = L.measureText(unit, { w: 1e5, size: unitSize(), weight: 700 });
    L.text({ tid: "value", id: "unit", text: unit, x: nx + nw + (tight ? 6 : 24), y: y + (number.h - m.h) - (number.h * 0.14 - m.h * 0.14), w: uw, size: unitSize(), weight: 700, color: colors.accent, maxLines: 1, anim: "rise", order: 1, joined: "value" });
  } else if (unit) L.text({ tid: "value", id: "unit", text: unit, x: a.x + pad, y: y + numberH, w, align: "center", size: "title", weight: 700, color: colors.accent, anim: "rise", order: 1 });
  L.text({ tid: "label", id: "label", text: p.label, x: a.x + pad, y: y + numberH + unitH + 26, w, align: "center", size: "heading", maxLines: 4, anim: "rise", order: 2 });
}

export function quote(L, p, a) {
  const colors = L.colors, pad = 56, w = a.w - pad * 2, byH = L.lineHeight("body", 600) * 2;
  const f = L.measureText(p.text, { w, size: "title", weight: 600, maxLines: L.portrait ? 10 : 6, h: a.h - byH - 190 });
  const total = 100 + f.h + 24 + byH, top = a.y + Math.max(0, (a.h - total - 40) / 2);
  L.card(a.x, top, a.w, total + 40, { tid: "text", order: 0 });
  // Dấu ngoặc kép vẽ bằng hình để không lẫn vào chữ được đo.
  L.add({ tid: "text", id: "mark", kind: "ornament", x: a.x + pad, y: top + 34, w: 84, h: 56, order: 0, paint(c) {
    c.fillStyle = colors.accent;
    for (const dx of [0, 46]) { c.beginPath(); c.arc(this.x + dx + 18, this.y + 36, 18, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(this.x + dx, this.y + 36); c.quadraticCurveTo(this.x + dx + 2, this.y + 4, this.x + dx + 30, this.y); c.lineTo(this.x + dx + 34, this.y + 10); c.quadraticCurveTo(this.x + dx + 16, this.y + 16, this.x + dx + 18, this.y + 36); c.fill(); }
  } });
  L.text({ tid: "text", id: "text", text: p.text, x: a.x + pad, y: top + 108, w, size: f.size, weight: 600, anim: "rise", order: 1 });
  L.text({ tid: "by", id: "by", text: `— ${p.by}`, x: a.x + pad, y: top + 108 + f.h + 24, w, align: "right", size: "body", color: colors.muted, maxLines: 2, anim: "rise", order: 2 });
}

export function summary(L, p, a) {
  const colors = L.colors, list = p.items ?? [], pad = 30, w = a.w - pad * 2 - 74;
  let size = L.size("title"), fits;
  for (; ; size -= 2) {
    fits = list.map((q) => L.measureText(q.text, { w, size, maxLines: 4 }));
    const need = fits.reduce((s, f) => s + f.h + pad * 1.6 + 24, -24);
    if (need <= a.h || size <= L.min("label")) break;
  }
  const hs = fits.map((f) => f.h + pad * 1.6), need = hs.reduce((s, h) => s + h + 24, -24);
  if (need > a.h + 1) L.problem("overflow", "HIGH", "Danh sách tóm tắt cao quá khung", L.layer);
  let y = a.y + Math.max(0, (a.h - need) / 2);
  list.forEach((q, i) => {
    L.card(a.x, y, a.w, hs[i], { tid: q.id, order: i });
    const cx = a.x + pad + 24, cy = y + hs[i] / 2;
    L.add({ tid: q.id, id: `${q.id}-check`, kind: "bullet", x: cx - 24, y: cy - 24, w: 48, h: 48, anim: "rise", order: i, paint(c, { p: k }) {
      const x0 = this.x + 24, y0 = this.y + 24;
      c.beginPath(); c.arc(x0, y0, 24, 0, Math.PI * 2); c.fillStyle = colors.accent; c.fill();
      c.beginPath(); c.moveTo(x0 - 11, y0 + 1); c.lineTo(x0 - 3, y0 + 9 * k); c.lineTo(x0 + 12, y0 - 8 * k); c.lineWidth = 6; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = colors.onAccent; c.stroke();
    } });
    L.text({ tid: q.id, id: q.id, text: q.text, x: a.x + pad + 74, y, w, h: hs[i], valign: "middle", size, anim: "rise", order: i, ring: true });
    y += hs[i] + 24;
  });
}

export function dataCard(L, p, a) {
  const colors = L.colors, rows = p.rows ?? [], pad = 36, w = a.w - pad * 2;
  const head = L.measureText(p.title, { w, size: "heading", weight: 700, maxLines: 3 });
  const values = rows.map((r) => (typeof r.value === "number" ? L.formatValue(r.value, r.unit) : r.value === null || r.value === undefined ? "không có dữ liệu" : `${r.value}${r.unit ? ` ${r.unit}` : ""}`));
  const valueW = Math.min(w * 0.5, Math.max(...values.map((v) => textWidth(v, L.size("body"), 700))) + 8);
  const labelW = w - valueW - 24;
  const hs = rows.map((r) => Math.max(L.measureText(r.label, { w: labelW, size: "body", maxLines: 3 }).h, L.lineHeight("body")) + 26);
  const total = head.h + 30 + hs.reduce((s, h) => s + h, 0);
  const cardH = Math.min(a.h, total + pad * 1.6), top = a.y + (a.h - cardH) / 2;
  if (total + pad * 1.6 > a.h + 1) L.problem("overflow", "HIGH", "Thẻ dữ liệu cao quá khung", L.layer);
  L.card(a.x, top, a.w, cardH, { tid: "title", stripe: colors.accent, order: 0 });
  let y = top + pad * 0.8;
  L.text({ tid: "title", id: "title", text: p.title, x: a.x + pad, y, w, size: head.size, weight: 700, order: 0 });
  y += head.h + 30;
  rows.forEach((r, i) => {
    const rule = y - 2;
    L.add({ tid: r.id, id: `${r.id}-rule`, kind: "rule", x: a.x + pad, y: rule, w, h: 2, order: i + 1, paint(c) { c.fillStyle = colors.grid; c.fillRect(this.x, this.y, this.w, this.h); } });
    L.text({ tid: r.id, id: r.id, text: r.label, x: a.x + pad, y, w: labelW, h: hs[i], valign: "middle", size: "body", maxLines: 3, order: i + 1, anim: "rise", ring: true });
    L.text({ tid: r.id, id: `${r.id}-value`, text: values[i], x: a.x + pad + w - valueW, y, w: valueW, h: hs[i], valign: "middle", align: "right", size: "body", weight: 700, maxLines: 2, order: i + 1, anim: "rise" });
    y += hs[i];
  });
}

export function progressBar(L, p, a) {
  const colors = L.colors, pad = 48, w = a.w - pad * 2;
  const bad = !(p.max > 0) || !(p.value >= 0) || p.value > p.max;
  if (bad) L.problem("bad-data", "HIGH", `Tiến độ ${p.value}/${p.max} không hợp lệ`, L.layer);
  const share = p.max > 0 ? Math.min(1, Math.max(0, p.value / p.max)) : 0;
  const text = `${L.formatNumber(p.value)} / ${L.formatValue(p.max, p.unit)}`;
  const label = L.measureText(p.label, { w, size: "heading", maxLines: 4 }), num = L.measureText(text, { w, size: "title", weight: 700, maxLines: 2 });
  const total = label.h + 24 + num.h + 24 + 56, top = a.y + Math.max(0, (a.h - total - pad * 2) / 2);
  L.card(a.x, top, a.w, total + pad * 2, { tid: "value", order: 0 });
  let y = top + pad;
  L.text({ tid: "label", id: "label", text: p.label, x: a.x + pad, y, w, size: label.size, order: 0 });
  y += label.h + 24;
  L.text({ tid: "value", id: "value-text", text, x: a.x + pad, y, w, size: num.size, weight: 700, color: colors.accent, order: 1 });
  y += num.h + 24;
  L.add({ tid: "value", id: "track", kind: "track", x: a.x + pad, y, w, h: 56, order: 1, paint(c) { roundRect(c, this.x, this.y, this.w, this.h, 12); c.fillStyle = colors.grid; c.fill(); } });
  L.add({ tid: "value", id: "value", kind: "bar", value: p.value, axis: "x", x: a.x + pad, y, w: w * share, h: 56, anim: "grow", order: 2, ring: true, paint(c, { p: k }) { if (this.w * k > 0) { c.fillStyle = colors.accent; c.fillRect(this.x, this.y, this.w * k, this.h); } } });
}

// Chênh lệch đúng chữ: tỷ lệ phần trăm đổi theo "điểm phần trăm", khác với mức tăng tương đối.
export function change(L, from, to, unit, decimals) {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return "Không đủ dữ liệu để so sánh";
  const d = to - from, word = d > 0 ? "Tăng" : "Giảm", percent = /^%/.test(unit ?? "");
  if (!d) return "Không đổi";
  // Số suy ra: ít chữ số nhất mà vẫn đúng, không có số 0 đuôi.
  const short = (v, places = 1) => Math.round(Math.abs(v) * 10 ** places) / 10 ** places;
  const size = short(d, Math.max(1, decimals ?? 0));
  const amount = percent ? `${L.formatNumber(size)} điểm phần trăm` : L.formatValue(size, unit);
  return from > 0 ? `${word} ${amount} (${word.toLowerCase()} tương đối ${L.formatNumber(short((d / from) * 100))}%)` : `${word} ${amount}`;
}

function pair(L, p, a, before) {
  const colors = L.colors, sides = [p.left, p.right];
  const gap = before ? (L.portrait ? 76 : 90) : L.portrait ? 24 : 40;
  const foot = before ? L.measureText(change(L, p.left?.value, p.right?.value, p.unit, p.decimals), { w: a.w - 60, size: "title", weight: 600, maxLines: 4, h: a.h * 0.22 }) : null;
  const h = a.h - (foot ? foot.h + 70 : 0);
  const box = (i) => (L.portrait
    ? { x: a.x, y: a.y + i * ((h - gap) / 2 + gap), w: a.w, h: (h - gap) / 2 }
    : { x: a.x + i * ((a.w - gap) / 2 + gap), y: a.y, w: (a.w - gap) / 2, h });
  const values = sides.map((s) => (Number.isFinite(s?.value) ? s.value : null)), known = values.filter((v) => v !== null);
  const lo = Math.min(0, ...known), hi = Math.max(0, ...known), span = hi - lo || 1;
  sides.forEach((s, i) => {
    const b = box(i), pad = L.portrait ? 20 : 32, w = b.w - pad * 2, value = values[i], text = value === null ? "không có dữ liệu" : L.formatValue(value, p.unit, p.decimals);
    const color = L.style.data[before && !i ? 5 : i];
    const barH = L.portrait ? 44 : Math.min(96, b.h * 0.16);
    const label = L.measureText(s?.label ?? "", { w, size: "title", weight: 600, maxLines: 3, h: b.h * 0.34 });
    const big = L.measureText(text, { w, size: L.portrait ? 200 : 260, weight: 700, maxLines: 2, h: b.h - label.h - barH - (L.portrait ? 48 : 60) });
    const total = label.h + big.h + barH + 40;
    const y = b.y + Math.max(8, (b.h - total) / 2);
    L.card(b.x, b.y, b.w, b.h, { tid: s.id, order: i });
    L.text({ tid: s.id, id: `${s.id}-label`, text: s.label, x: b.x + pad, y, w, align: "center", size: label.size, weight: 600, order: i, ring: true });
    L.text({ tid: s.id, id: `${s.id}-value`, text, x: b.x + pad, y: y + label.h + 16, w, align: "center", size: big.size, weight: 700, color: value === null ? colors.muted : colors.text, order: i, anim: "rise" });
    const by = y + label.h + 16 + big.h + 24, X = (v) => b.x + pad + ((v - lo) / span) * w, zero = X(0);
    L.add({ tid: s.id, id: `${s.id}-track`, kind: "track", x: b.x + pad, y: by, w, h: barH, order: i, paint(c) { c.fillStyle = colors.grid; c.fillRect(this.x, this.y + this.h - 4, this.w, 4); c.fillRect(zero - 2, this.y, 4, this.h); } });
    if (value === null) return;
    const end = X(value);
    L.add({ tid: s.id, id: s.id, kind: "bar", value, axis: "x", x: Math.min(zero, end), y: by, w: Math.abs(end - zero), h: barH, anim: "grow", order: i, paint(c, { p: k }) {
      const len = this.w * k;
      if (len > 0) patternFill(c, i ? 0 : before ? 1 : 0, color, (q) => q.rect(value < 0 ? zero - len : zero, this.y, len, this.h), this);
    } });
  });
  if (!before) return;
  const mid = L.portrait ? { x: a.x + a.w / 2, y: a.y + (h - gap) / 2 + gap / 2 } : { x: a.x + a.w / 2, y: a.y + h / 2 };
  L.add({ tid: p.right.id, id: "arrow", kind: "arrow", x: mid.x - 34, y: mid.y - 34, w: 68, h: 68, order: 1, onTop: true, paint(c) {
    c.save(); c.translate(mid.x, mid.y); if (L.portrait) c.rotate(Math.PI / 2);
    c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.fillStyle = colors.accent; c.fill();
    c.beginPath(); c.moveTo(-16, 0); c.lineTo(14, 0); c.moveTo(2, -13); c.lineTo(16, 0); c.lineTo(2, 13); c.lineWidth = 6; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = colors.onAccent; c.stroke();
    c.restore();
  } });
  L.card(a.x, a.y + h + 24, a.w, foot.h + 46, { tid: "change", order: 2 });
  L.text({ tid: "change", id: "change", text: change(L, p.left?.value, p.right?.value, p.unit, p.decimals), x: a.x + 30, y: a.y + h + 24 + 23, w: a.w - 60, align: "center", size: foot.size, weight: 600, order: 2, ring: true });
}
export const comparison = (L, p, a) => pair(L, p, a, false);
export const beforeAfter = (L, p, a) => pair(L, p, a, true);

export function timeline(L, p, a) {
  const colors = L.colors, events = p.events ?? [], n = events.length;
  if (!n) return L.problem("empty-data", "HIGH", "Niên biểu không có sự kiện", L.layer);
  // Các mốc cách đều: nói rõ khi khoảng cách thời gian thật không đều.
  const years = events.map((e) => Number(String(e.date).match(/\d{3,4}(?!.*\d{3,4})/)?.[0]));
  const uneven = years.every(Number.isFinite) && new Set(years.slice(1).map((y, i) => y - years[i])).size > 1;
  let { y, h } = a;
  if (uneven) {
    const note = L.text({ id: "scale-note", kind: "label", text: "Các mốc không theo tỷ lệ thời gian", x: a.x, y, w: a.w, size: "label", color: colors.muted, bg: colors.bgTop });
    y += note.h + 12; h -= note.h + 12;
  }
  const dot = (e, i, cx, cy) => L.add({ tid: e.id, id: `${e.id}-dot`, kind: "dot", x: cx - 16, y: cy - 16, w: 32, h: 32, order: i, paint(c, { p: k, h: hl }) {
    c.beginPath(); c.arc(cx, cy, (16 + 6 * hl) * k, 0, Math.PI * 2); c.fillStyle = colors.accent; c.fill(); c.lineWidth = 5; c.strokeStyle = colors.surface; c.stroke();
  } });
  const spine = (x0, y0, x1, y1) => L.add({ tid: events[0].id, id: "spine", kind: "axis", x: Math.min(x0, x1) - 3, y: Math.min(y0, y1) - 3, w: Math.abs(x1 - x0) + 6, h: Math.abs(y1 - y0) + 6, anim: "draw", long: n * 0.3, paint(c, { p: k }) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(lerp(x0, x1, k), lerp(y0, y1, k)); c.lineWidth = 6; c.strokeStyle = colors.muted; c.stroke();
  } });
  if (L.portrait) {
    const x = a.x + 26, tx = a.x + 76, w = a.w - 76, row = h / n;
    spine(x, y + 20, x, y + h - 20);
    events.forEach((e, i) => {
      const top = y + row * i + 8;
      const date = L.measureText(e.date, { w: w - 40, size: "heading", weight: 700, maxLines: 1 });
      const text = L.measureText(e.label, { w: w - 40, size: "body", maxLines: 4, h: row - date.h - 44 });
      L.card(tx, top, w, Math.min(row - 14, date.h + text.h + 30), { tid: e.id, order: i });
      dot(e, i, x, top + date.h / 2 + 10);
      L.text({ tid: e.id, id: `${e.id}-date`, text: e.date, x: tx + 20, y: top + 10, w: w - 40, size: date.size, weight: 700, color: colors.accent, maxLines: 1, order: i });
      L.text({ tid: e.id, id: e.id, text: e.label, x: tx + 20, y: top + 14 + date.h, w: w - 40, size: text.size, order: i, ring: true });
    });
    return;
  }
  const slot = a.w / n, w = Math.min(n > 3 ? slot * 2 - 30 : slot - 30, 520), mid = y + h / 2;
  const inset = Math.max(slot / 2, w / 2), step = n > 1 ? (a.w - inset * 2) / (n - 1) : 0;
  spine(a.x + 4, mid, a.x + a.w - 4, mid);
  events.forEach((e, i) => {
    const cx = a.x + (n > 1 ? inset + step * i : a.w / 2), up = i % 2 === 0;
    const room = h / 2 - 46, bw = Math.min(w, n > 1 ? step * (n > 2 ? 2 : 1) - 24 : a.w);
    const date = L.measureText(e.date, { w: bw - 40, size: "heading", weight: 700, maxLines: 1 });
    const text = L.measureText(e.label, { w: bw - 40, size: "body", maxLines: 5, h: room - date.h - 34 });
    const ch = date.h + text.h + 34, top = up ? mid - 46 - ch : mid + 46;
    L.add({ tid: e.id, id: `${e.id}-stem`, kind: "stem", x: cx - 2, y: up ? mid - 46 : mid, w: 4, h: 46, order: i, paint(c) { c.fillStyle = colors.muted; c.fillRect(this.x, this.y, this.w, this.h); } });
    L.card(cx - bw / 2, top, bw, ch, { tid: e.id, order: i });
    dot(e, i, cx, mid);
    L.text({ tid: e.id, id: `${e.id}-date`, text: e.date, x: cx - bw / 2 + 20, y: top + 12, w: bw - 40, align: "center", size: date.size, weight: 700, color: colors.accent, maxLines: 1, order: i });
    L.text({ tid: e.id, id: e.id, text: e.label, x: cx - bw / 2 + 20, y: top + 16 + date.h, w: bw - 40, align: "center", size: text.size, order: i, ring: true });
  });
}

export function lowerThird(L, p, a) {
  const colors = L.colors, maxW = L.portrait ? a.w : a.w * 0.6, pad = 28;
  const head = L.measureText(p.title, { w: maxW - pad * 2 - 16, size: "heading", weight: 700, maxLines: 2 });
  const sub = p.subtitle ? L.measureText(p.subtitle, { w: maxW - pad * 2 - 16, size: "body", maxLines: 2 }) : null;
  const h = head.h + (sub ? sub.h + 6 : 0) + 32, w = Math.max(head.w, sub?.w ?? 0) + pad * 2 + 16, y = a.y + a.h - h;
  L.card(a.x, y, w, h, { tid: "title", stripe: colors.accent, order: 0 });
  L.text({ tid: "title", id: "title", text: p.title, x: a.x + pad + 12, y: y + 16, w: maxW - pad * 2 - 16, size: head.size, weight: 700, anim: "rise", order: 1 });
  if (sub) L.text({ tid: "title", id: "subtitle", text: p.subtitle, x: a.x + pad + 12, y: y + 22 + head.h, w: maxW - pad * 2 - 16, size: sub.size, color: colors.muted, anim: "rise", order: 2 });
  return h;
}
