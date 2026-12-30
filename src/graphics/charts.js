// Biểu đồ. Hình dữ liệu phẳng, chiều dài tỷ lệ đúng với giá trị, không phối cảnh; chỗ thiếu số
// liệu để trống và ghi rõ, không nối.
import { DASHES, marker, niceTicks, patternFill, place, roundRect } from "./kit.js";
import { textWidth } from "./text.js";

const num = (v) => (Number.isFinite(v) ? v : null);
const MISSING = "không có dữ liệu";

function unitLine(L, props, area, extra) {
  const title = [props.axisTitle, `Đơn vị: ${props.unit || "—"}`, extra].filter(Boolean).join(" · ");
  if (!props.unit) L.problem("missing-unit", "MEDIUM", "Biểu đồ không ghi đơn vị", L.layer);
  const t = L.text({ id: "unit", kind: "label", text: title, x: area.x, y: area.y, w: area.w, size: "label", color: L.colors.muted, bg: L.colors.bgTop, maxLines: 2 });
  return { x: area.x, y: area.y + t.h + 14, w: area.w, h: area.h - t.h - 14 };
}

// Nền thẻ cho vùng biểu đồ; trả về vùng trong.
function panel(L, area, pad = L.portrait ? 26 : 32) {
  L.card(area.x, area.y, area.w, area.h);
  return { x: area.x + pad, y: area.y + pad * 0.7, w: area.w - pad * 2, h: area.h - pad * 1.4 };
}

/* ---------- cột ---------- */

function bars(L, props, area, { horizontal, ranking }) {
  let data = (props.series ?? []).map((s) => ({ ...s, value: num(s.value) }));
  if (!data.length) return L.problem("empty-data", "HIGH", "Biểu đồ không có dữ liệu", L.layer);
  if (ranking) data = [...data].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const inner = unitLine(L, props, panel(L, area));
  const values = data.map((d) => d.value).filter((v) => v !== null);
  const fmt = (v) => L.formatValue(v, props.unit, props.decimals);
  if (!horizontal && columns(L, data, values, inner, fmt)) return;
  rows(L, data, values, inner, fmt, ranking);
}

// Cột đứng; trả về false khi nhãn không vừa để chuyển sang cột ngang.
function columns(L, data, values, area, fmt) {
  const n = data.length, probe = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const axisW = Math.max(...probe.ticks.map((v) => textWidth(L.formatNumber(v), L.min("label")))) + 18;
  const slot = (area.w - axisW) / n;
  const names = data.map((d) => L.measureText(d.label, { w: slot - 14, size: "label", maxLines: 3, kind: "label" }));
  const fits = names.every((f) => f.ok) && data.every((d) => d.value === null || textWidth(fmt(d.value), L.min("label"), 700) <= slot - 8);
  if (!fits) return false;
  const catH = Math.max(...names.map((f) => f.h)) + 10, valueH = L.lineHeight("label", 700) + 8, negative = probe.min < 0;
  const top = area.y + valueH, bottom = area.y + area.h - catH - (negative ? valueH : 0);
  const y = (v) => top + ((probe.max - v) / (probe.max - probe.min)) * (bottom - top), zero = y(0);
  axis(L, probe, { x: area.x + axisW, w: area.w - axisW, y, labelX: area.x, labelW: axisW - 10 });
  data.forEach((d, i) => {
    const cx = area.x + axisW + slot * (i + 0.5), bw = Math.min(slot * 0.6, 200), tid = d.id;
    L.text({ tid, id: `${d.id}-name`, kind: "label", text: d.label, x: cx - slot / 2 + 7, y: area.y + area.h - catH + 6, w: slot - 14, size: "label", align: "center", maxLines: 3, order: i });
    if (d.value === null) return gap(L, { tid, id: d.id, x: cx - bw / 2, y: zero - 170, w: bw, h: 170, order: i });
    const end = y(d.value);
    bar(L, { tid, id: d.id, value: d.value, x: cx - bw / 2, y: Math.min(zero, end), w: bw, h: Math.abs(end - zero), axis: "y", sign: d.value < 0 ? -1 : 1, order: i });
    const label = L.text({ tid, id: `${d.id}-value`, kind: "label", text: fmt(d.value), x: cx - slot / 2, y: d.value < 0 ? end + 4 : end - valueH + 2, w: slot, size: "label", weight: 700, align: "center", maxLines: 1, order: i, anim: "none", follow: true });
    label.shift = (p) => [0, (zero - end) * (1 - p)];
  });
  return true;
}

function rows(L, data, values, area, fmt, ranking) {
  const n = data.length, lo = Math.min(0, ...values), hi = Math.max(0, ...values), span = hi - lo || 1;
  const valueW = Math.max(60, ...values.map((v) => textWidth(fmt(v), L.size("label"), 700))) + 18;
  const rowH = Math.min(area.h / n, L.portrait ? 240 : 150), rankW = ranking ? 64 : 0;
  // Hàng thấp không đủ hai dòng chữ thì cột nhãn rộng ra để mỗi nhãn một dòng.
  // Khung dọc: nhãn nằm trên và được cả bề ngang, số hạng đứng cạnh cột.
  const stacked = L.portrait, short = rowH < L.lineHeight(L.min("label")) * 2 + 10;
  const labelW = stacked ? area.w : Math.min(area.w * (short ? 0.55 : 0.36), Math.max(...data.map((d) => textWidth(d.label, L.size(short ? L.min("label") : "label")))) + 8);
  const barX = area.x + (stacked ? rankW : rankW + labelW + 22), barW = area.x + area.w - barX;
  const x0 = barX + (lo < 0 ? valueW : 0), plotW = barW - valueW - (lo < 0 ? valueW : 0), x = (v) => x0 + ((v - lo) / span) * plotW;
  const top = area.y + (area.h - rowH * n) / 2;
  data.forEach((d, i) => {
    const ry = top + rowH * i, tid = d.id, order = ranking ? n - 1 - i : i;
    const nameFit = L.measureText(d.label, { w: labelW, size: "label", maxLines: 2, kind: "label", h: stacked ? rowH - 34 : rowH - 8 });
    const barH = stacked ? Math.max(34, Math.min(rowH - nameFit.h - 18, 62)) : Math.min(rowH * 0.62, 70);
    const by = stacked ? ry + nameFit.h : ry + (rowH - barH) / 2;
    L.text({ tid, id: `${d.id}-name`, kind: "label", text: d.label, x: area.x + (stacked ? 0 : rankW), y: stacked ? ry : ry + 4, w: labelW, h: stacked ? nameFit.h : rowH - 8, valign: "middle", align: stacked ? "left" : "right", size: nameFit.size, maxLines: 2, order });
    baseline(L, x(0), by, barH, order, tid);
    if (by + barH > ry + rowH + 1) L.problem("overflow", "HIGH", "Quá nhiều hàng cho một khung; tách biểu đồ", `${L.layer}/${d.id}`);
    if (ranking) rankBadge(L, { tid, id: `${d.id}-rank`, x: area.x, y: by + barH / 2 - 24, rank: i + 1, order });
    if (d.value === null) return gap(L, { tid, id: d.id, x: x(0), y: by, w: Math.min(plotW, textWidth(MISSING, L.min("label")) + 30), h: barH, order, inline: true });
    const end = x(d.value), zero = x(0);
    bar(L, { tid, id: d.id, value: d.value, x: Math.min(zero, end), y: by, w: Math.abs(end - zero), h: barH, axis: "x", sign: d.value < 0 ? -1 : 1, order });
    const label = L.text({ tid, id: `${d.id}-value`, kind: "label", text: fmt(d.value), x: d.value < 0 ? end - valueW : end + 10, y: by + (barH - L.lineHeight("label", 700)) / 2, w: valueW - 10, align: d.value < 0 ? "right" : "left", size: "label", weight: 700, maxLines: 1, order, anim: "none", follow: true });
    label.shift = (p) => [(zero - end) * (1 - p), 0];
  });
}

// Vạch 0 của từng hàng: ở khung dọc nhãn nằm trên cột, không được kẻ xuyên qua chữ.
function baseline(L, x, y, h, order, tid) {
  L.add({ tid, id: `${tid}-zero`, kind: "axis", x: x - 2, y: y - 6, w: 4, h: h + 12, order, anim: "fade", paint(c) { c.fillStyle = L.colors.muted; c.fillRect(this.x, this.y, this.w, this.h); } });
}

function rankBadge(L, { x, y, rank, ...rest }) {
  L.add({ ...rest, kind: "badge", x, y, w: 48, h: 48, anim: "fade", paint(c) {
    c.beginPath(); c.arc(this.x + 24, this.y + 24, 24, 0, Math.PI * 2); c.fillStyle = rank === 1 ? L.colors.accent : L.colors.grid; c.fill();
  } });
  L.text({ ...rest, id: `${rest.id}-n`, kind: "caption", text: String(rank), x, y, w: 48, h: 48, align: "center", valign: "middle", size: "caption", weight: 700, color: rank === 1 ? L.colors.onAccent : L.colors.text, bg: rank === 1 ? L.colors.accent : L.colors.grid, maxLines: 1, onTop: true });
}

function axis(L, scale, { x, w, y, labelX, labelW }) {
  const lh = L.lineHeight(L.min("label"));
  let lastY = Infinity;
  for (const v of scale.ticks) {
    const at = y(v);
    L.add({ kind: "grid", id: `grid-${v}`, x, y: at - (v === 0 ? 2 : 1), w, h: v === 0 ? 4 : 2, anim: "fade", paint(c) { c.fillStyle = v === 0 ? L.colors.muted : L.colors.grid; c.fillRect(this.x, this.y, this.w, this.h); } });
    if (lastY - at < lh) continue;
    lastY = at;
    L.text({ id: `tick-${v}`, kind: "label", text: L.formatNumber(v), x: labelX, y: at - lh / 2, w: labelW, align: "right", size: L.min("label"), color: L.colors.muted, maxLines: 1 });
  }
}

function bar(L, { sign, axis: along, ...item }) {
  const fill = sign < 0 ? L.colors.muted : L.colors.accent;
  return L.add({ ...item, kind: "bar", axis: along, anim: "grow", ring: true, paint(c, { p }) {
    // Lớn lên từ vạch 0.
    const w = along === "x" ? this.w * p : this.w, h = along === "y" ? this.h * p : this.h;
    const x = along === "x" && sign < 0 ? this.x + this.w - w : this.x, y = along === "y" && sign > 0 ? this.y + this.h - h : this.y;
    if (w <= 0 || h <= 0) return;
    patternFill(c, sign < 0 ? 1 : 0, fill, (q) => q.rect(x, y, w, h), { x, y, w, h });
  } });
}

function gap(L, { inline, ...item }) {
  L.add({ ...item, kind: "gap", value: null, anim: "fade", paint(c) {
    c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeStyle = L.colors.muted; roundRect(c, this.x, this.y, this.w, this.h, 8); c.stroke(); c.setLineDash([]);
  } });
  L.text({ tid: item.tid, id: `${item.id}-missing`, kind: "label", text: MISSING, x: item.x, y: item.y, w: item.w, h: item.h, align: "center", valign: "middle", size: L.min("label"), color: L.colors.muted, maxLines: inline ? 1 : 3, order: item.order, onTop: true });
}

/* ---------- đường, vùng ---------- */

function legend(L, series, area, swatch) {
  let x = area.x, y = area.y;
  const size = L.size("label"), lh = L.lineHeight("label");
  series.forEach((s, i) => {
    const w = 72 + textWidth(s.label, size);
    if (x > area.x && x + w > area.x + area.w) { x = area.x; y += lh + 4; }
    const sx = x, sy = y;
    L.add({ tid: s.id, id: `${s.id}-key`, kind: "swatch", x: sx, y: sy + lh / 2 - 14, w: 52, h: 28, anim: "fade", order: i, paint: (c) => swatch(c, i, sx, sy + lh / 2 - 14) });
    L.text({ tid: s.id, id: `${s.id}-legend`, kind: "label", text: s.label, x: sx + 64, y: sy, w: area.w - 64, size: "label", maxLines: 1, order: i });
    x += w + 34;
  });
  return y + lh + 10 - area.y;
}

function seriesData(L, props) {
  const x = props.x ?? [], series = (props.series ?? []).map((s) => ({ ...s, values: x.map((_, i) => num(s.values?.[i])) }));
  if (!x.length || !series.length) { L.problem("empty-data", "HIGH", "Biểu đồ không có dữ liệu", L.layer); return null; }
  for (const s of props.series) if ((s.values?.length ?? 0) !== x.length) L.problem("bad-data", "HIGH", `Chuỗi "${s.label}" có ${s.values?.length ?? 0} giá trị cho ${x.length} mốc`, `${L.layer}/${s.id}`);
  if (series.length > 6) L.problem("too-many-series", "MEDIUM", "Quá 6 chuỗi thì không phân biệt được", L.layer);
  return { x, series };
}

// Nhãn trục hoành: bỏ bớt cách đều khi chật, không bao giờ bỏ mốc dữ liệu.
function xLabels(L, x, { left, slot, y }) {
  const size = L.size("label"), widest = Math.max(...x.map((v) => textWidth(String(v), size)));
  const wrapped = x.map((v) => L.measureText(v, { w: slot - 10, size: "label", maxLines: 2, kind: "label" }));
  const every = wrapped.every((f) => f.ok) ? 1 : Math.ceil((widest + 24) / slot);
  let h = 0;
  x.forEach((v, i) => {
    if (i % every) return;
    const w = slot * every;
    const t = L.text({ id: `x-${i}`, kind: "label", text: String(v), x: left + slot * (i + 0.5) - w / 2 + 5, y, w: w - 10, size: "label", align: "center", color: L.colors.muted, maxLines: 2 });
    h = Math.max(h, t.h);
  });
  return h;
}

function lines(L, props, area, filled) {
  const data = seriesData(L, props);
  if (!data) return;
  const { x, series } = data, hasGap = series.some((s) => s.values.includes(null));
  let inner = unitLine(L, props, panel(L, area), hasGap ? "× = thiếu dữ liệu (không nối)" : null);
  if (series.length > 1) {
    const h = legend(L, series, inner, (c, i, sx, sy) => {
      c.strokeStyle = L.style.data[i % 6]; c.lineWidth = 5; c.setLineDash(DASHES[i % 6].map((v) => v * 0.6)); c.beginPath(); c.moveTo(sx, sy + 14); c.lineTo(sx + 52, sy + 14); c.stroke(); c.setLineDash([]);
      marker(c, i, sx + 26, sy + 14, 8, L.style.data[i % 6]);
    });
    inner = { ...inner, y: inner.y + h, h: inner.h - h };
  }
  const values = series.flatMap((s) => s.values).filter((v) => v !== null);
  const scale = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const axisW = Math.max(...scale.ticks.map((v) => textWidth(L.formatNumber(v), L.min("label")))) + 18;
  const left = inner.x + axisW, slot = (inner.w - axisW) / x.length;
  const labelH = L.lineHeight("label") * (x.every((v) => L.measureText(v, { w: slot - 10, size: "label", maxLines: 1, kind: "label" }).ok) ? 1 : 2);
  const top = inner.y + L.lineHeight("label", 700), bottom = inner.y + inner.h - labelH - 14 - (scale.min < 0 ? L.lineHeight("label") : 0);
  const Y = (v) => top + ((scale.max - v) / (scale.max - scale.min)) * (bottom - top), X = (i) => left + slot * (i + 0.5);
  axis(L, scale, { x: left, w: inner.w - axisW, y: Y, labelX: inner.x, labelW: axisW - 10 });
  xLabels(L, x, { left, slot, y: inner.y + inner.h - labelH });

  const taken = [];
  series.forEach((s, k) => {
    const color = L.style.data[k % 6], tid = s.id;
    const runs = [];
    s.values.forEach((v, i) => { if (v === null) return; if (i && s.values[i - 1] !== null) runs.at(-1).push([X(i), Y(v)]); else runs.push([[X(i), Y(v)]]); });
    L.add({ tid, id: s.id, kind: "series", x: left, y: top, w: inner.w - axisW, h: bottom - top, anim: "draw", runs, order: k, paint(c, { p, h }) {
      c.save();
      c.beginPath(); c.rect(left - 20, top - 40, (inner.w - axisW + 40) * p, bottom - top + 80); c.clip();
      for (const run of runs) {
        if (filled && run.length > 1) {
          c.beginPath(); c.moveTo(run[0][0], Y(0));
          for (const q of run) c.lineTo(...q);
          c.lineTo(run.at(-1)[0], Y(0)); c.closePath(); c.fillStyle = L.alpha(color, series.length > 1 ? 0.16 : 0.26); c.fill();
        }
        c.beginPath(); c.moveTo(...run[0]);
        for (const q of run.slice(1)) c.lineTo(...q);
        c.lineWidth = 6 + 3 * h; c.lineJoin = "round"; c.strokeStyle = color; c.setLineDash(DASHES[k % 6]); c.stroke(); c.setLineDash([]);
      }
      s.values.forEach((v, i) => {
        if (v !== null) return marker(c, k, X(i), Y(v), 9 + 3 * h, color);
        const gx = X(i) + (k - (series.length - 1) / 2) * 18, gy = Y(0) - 18;
        c.strokeStyle = color; c.lineWidth = 5; c.beginPath(); c.moveTo(gx - 9, gy - 9); c.lineTo(gx + 9, gy + 9); c.moveTo(gx + 9, gy - 9); c.lineTo(gx - 9, gy + 9); c.stroke();
      });
      c.restore();
    } });
    s.values.forEach((v, i) => {
      const at = v === null ? { x: X(i), y: Y(0) } : { x: X(i), y: Y(v) };
      L.add({ tid, id: `${s.id}-${i}`, kind: v === null ? "gap" : "point", value: v, x: at.x - 9, y: at.y - 9, w: 18, h: 18, order: k, paint() {} });
      if (v !== null) taken.push({ x: at.x - 10, y: at.y - 10, w: 20, h: 20 });
    });
  });
  // Đường cũng chiếm chỗ: số không được nằm đè lên nét.
  for (const s of series) s.values.forEach((v, i) => {
    const next = s.values[i + 1];
    if (v === null || next === null || next === undefined) return;
    const steps = Math.ceil(Math.hypot(slot, Y(next) - Y(v)) / 8);
    for (let k = 1; k < steps; k++) taken.push({ x: X(i) + (slot * k) / steps - 3, y: Y(v) + ((Y(next) - Y(v)) * k) / steps - 3, w: 6, h: 6 });
  });
  // Số tại điểm: mọi điểm khi ít, còn lại đầu, cuối, lớn nhất, nhỏ nhất; không chỗ thì bỏ.
  const lh = L.lineHeight("label", 700), size = L.size("label"), bounds = { x: left, y: inner.y - 8, w: inner.w - axisW + 20, h: bottom - inner.y + 8 + (scale.min < 0 ? lh : 0) };
  series.forEach((s, k) => {
    const known = s.values.map((v, i) => [v, i]).filter(([v]) => v !== null);
    if (!known.length) return;
    const wanted = series.length === 1 && known.length <= 8 ? known : [...new Set([known.at(-1), known[0], known.reduce((a, b) => (b[0] > a[0] ? b : a)), known.reduce((a, b) => (b[0] < a[0] ? b : a))])].slice(0, series.length > 2 ? 1 : 4);
    for (const [v, i] of wanted) {
      const text = L.formatValue(v, props.unit, props.decimals), w = textWidth(text, size, 700) + 4;
      const spot = (dx, dy) => ({ x: X(i) - w / 2 + dx, y: Y(v) + dy, w, h: lh });
      const box = place([spot(0, -lh - 10), spot(0, 14), spot(0, -lh - 30), spot(0, 34), spot(w / 2 + 16, -lh / 2), spot(-w / 2 - 16, -lh / 2), spot(-w / 2, -lh - 10), spot(w / 2, -lh - 10), spot(-w / 2, 14), spot(w / 2, 14)], taken, bounds);
      if (!box) continue;
      taken.push(box);
      L.text({ tid: s.id, id: `${s.id}-${i}-value`, kind: "label", text, x: box.x, y: box.y, w: box.w + 1, size: "label", weight: 700, maxLines: 1, order: k + 2, onTop: true });
    }
  });
}

/* ---------- cột chồng ---------- */

function stacked(L, props, area) {
  const data = seriesData(L, props);
  if (!data) return;
  const { x, series } = data;
  let inner = unitLine(L, props, panel(L, area));
  const h = legend(L, series, inner, (c, i, sx, sy) => patternFill(c, i, L.style.data[i % 6], (q) => q.rect(sx, sy, 52, 28), { x: sx, y: sy, w: 52, h: 28 }));
  inner = { ...inner, y: inner.y + h, h: inner.h - h };
  const sums = x.map((_, i) => series.reduce((s, q) => { const v = q.values[i] ?? 0; s[v < 0 ? 1 : 0] += v; return s; }, [0, 0]));
  const scale = niceTicks(Math.min(0, ...sums.map((s) => s[1])), Math.max(0, ...sums.map((s) => s[0])));
  const axisW = Math.max(...scale.ticks.map((v) => textWidth(L.formatNumber(v), L.min("label")))) + 18;
  const left = inner.x + axisW, slot = (inner.w - axisW) / x.length, bw = Math.min(slot * 0.6, 180);
  const lh = L.lineHeight("label", 700);
  const labelH = L.lineHeight("label") * (x.every((v) => L.measureText(v, { w: slot - 10, size: "label", maxLines: 1, kind: "label" }).ok) ? 1 : 2);
  const top = inner.y + lh, bottom = inner.y + inner.h - labelH - 14;
  const Y = (v) => top + ((scale.max - v) / (scale.max - scale.min)) * (bottom - top);
  axis(L, scale, { x: left, w: inner.w - axisW, y: Y, labelX: inner.x, labelW: axisW - 10 });
  xLabels(L, x, { left, slot, y: inner.y + inner.h - labelH });
  x.forEach((_, i) => {
    const cx = left + slot * (i + 0.5), stack = [0, 0];
    let missing = false;
    series.forEach((s, k) => {
      const v = s.values[i];
      if (v === null) { missing = true; return; }
      const side = v < 0 ? 1 : 0, a = Y(stack[side]), b = Y((stack[side] += v));
      const box = { x: cx - bw / 2, y: Math.min(a, b), w: bw, h: Math.abs(a - b) };
      const color = L.style.data[k % 6];
      L.add({ tid: s.id, id: `${s.id}-${i}`, kind: "bar", value: v, axis: "y", ...box, anim: "grow", ring: true, order: k, paint(c, { p }) {
        const zero = Y(0), y = zero + (this.y - zero) * p, height = this.h * p;
        if (height <= 0) return;
        patternFill(c, k, color, (q) => q.rect(this.x, y, this.w, height), { x: this.x, y, w: this.w, h: height });
      } });
      const text = L.formatNumber(v, props.decimals), size = L.min("label");
      if (box.h >= L.lineHeight(size, 700) && textWidth(text, size, 700) + 12 <= bw) {
        const tw = textWidth(text, size, 700) + 10, th = L.lineHeight(size) - 6;
        L.add({ tid: s.id, id: `${s.id}-${i}-plate`, kind: "plate", x: cx - tw / 2, y: box.y + box.h / 2 - th / 2, w: tw, h: th, order: k + 1, paint(c) { roundRect(c, this.x, this.y, this.w, this.h, 8); c.fillStyle = color; c.fill(); } });
        L.text({ tid: s.id, id: `${s.id}-${i}-value`, kind: "label", text, x: box.x, y: box.y, w: bw, h: box.h, align: "center", valign: "middle", size, weight: 700, color: L.inkOn(color), bg: color, maxLines: 1, order: k + 1, onTop: true });
      }
    });
    // Tổng của cột thiếu một phần là số sai: ghi "thiếu" thay vì cộng.
    const text = missing ? "thiếu" : L.formatNumber(sums[i][0] + sums[i][1], props.decimals);
    L.text({ id: `total-${i}`, kind: "label", text, x: cx - slot / 2, y: Y(sums[i][0]) - lh, w: slot, size: "label", weight: 700, align: "center", color: missing ? L.colors.muted : L.colors.text, maxLines: 1, order: series.length });
  });
}

/* ---------- tròn ---------- */

function pie(L, props, area, hole) {
  const slices = (props.slices ?? []).map((s) => ({ ...s, value: num(s.value) }));
  const sum = slices.reduce((a, s) => a + (s.value ?? 0), 0);
  const why = !slices.length ? "không có phần nào"
    : slices.length > 6 ? "quá 6 phần"
    : slices.some((s) => s.value === null || s.value < 0) ? "có giá trị âm hoặc thiếu"
    : sum <= 0 ? "tổng bằng 0"
    : /^%/.test(props.unit ?? "") && Math.abs(sum - 100) > 0.5 ? `tổng ${L.formatNumber(sum)}% không phải 100%` : null;
  if (why) {
    // Không vẽ hình tròn sai; đổi sang cột để người duyệt vẫn thấy số.
    L.problem("pie-misuse", "HIGH", `Không dùng được biểu đồ tròn: ${why}`, L.layer);
    return bars(L, { series: slices, unit: props.unit }, area, { horizontal: true });
  }
  const inner = unitLine(L, { unit: props.unit }, panel(L, area));
  const r = L.portrait ? Math.min(inner.w * 0.4, inner.h * 0.25) : Math.min(inner.h / 2 - 10, inner.w * 0.22);
  const cx = L.portrait ? inner.x + inner.w / 2 : inner.x + r + 30, cy = L.portrait ? inner.y + r + 10 : inner.y + inner.h / 2;
  const list = L.portrait ? { x: inner.x, y: cy + r + 40, w: inner.w, h: inner.y + inner.h - cy - r - 40 } : { x: cx + r + 70, y: inner.y, w: inner.x + inner.w - cx - r - 70, h: inner.h };
  const rowH = Math.min(list.h / slices.length, 118), top = list.y + (list.h - rowH * slices.length) / 2;
  let from = -Math.PI / 2;
  slices.forEach((s, i) => {
    const sweep = (s.value / sum) * Math.PI * 2, start = from, color = L.style.data[i % 6];
    from += sweep;
    L.add({ tid: s.id, id: s.id, kind: "slice", value: s.value, angle: sweep, x: cx - r, y: cy - r, w: r * 2, h: r * 2, anim: "draw", order: i, paint(c, { p, h }) {
      const mid = start + sweep / 2, ox = Math.cos(mid) * 16 * h, oy = Math.sin(mid) * 16 * h, end = start + sweep * p;
      if (p <= 0) return;
      const trace = (q) => { q.arc(cx + ox, cy + oy, r, start, end); q.arc(cx + ox, cy + oy, r * hole, end, start, true); q.closePath(); };
      patternFill(c, i, color, trace, { x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
      c.beginPath(); trace(c); c.lineWidth = 4; c.strokeStyle = L.colors.surface; c.stroke();
    } });
    const y = top + rowH * i;
    L.add({ tid: s.id, id: `${s.id}-key`, kind: "swatch", x: list.x, y: y + rowH / 2 - 20, w: 40, h: 40, order: i, paint(c) { patternFill(c, i, color, (q) => q.rect(this.x, this.y, this.w, this.h), this); } });
    const value = `${L.formatValue(s.value, props.unit)}${/^%/.test(props.unit ?? "") ? "" : ` (${L.formatNumber((s.value / sum) * 100, 1)}%)`}`;
    const vw = textWidth(value, L.size("label"), 700) + 6;
    L.text({ tid: s.id, id: `${s.id}-name`, kind: "label", text: s.label, x: list.x + 56, y, w: list.w - 56 - vw - 16, h: rowH, valign: "middle", size: "label", maxLines: 2, order: i });
    L.text({ tid: s.id, id: `${s.id}-value`, kind: "label", text: value, x: list.x + list.w - vw, y, w: vw, h: rowH, valign: "middle", align: "right", size: "label", weight: 700, maxLines: 1, order: i });
  });
  if (hole > 0) {
    // Số trên, đơn vị dưới để vừa lòng bánh.
    const w = r * hole * 1.7, x = cx - w / 2;
    const top = L.text({ id: "total", kind: "label", text: L.formatNumber(sum), x, y: cy - L.lineHeight("heading", 700) * 0.85, w, align: "center", size: "heading", weight: 700, maxLines: 1 });
    L.text({ id: "total-unit", kind: "label", text: props.unit ?? "", x, y: top.y + top.h, w, align: "center", size: "label", maxLines: 2 });
  }
}

export const barChart = (L, p, a) => bars(L, p, a, {});
export const hbarChart = (L, p, a) => bars(L, p, a, { horizontal: true });
export const rankingChart = (L, p, a) => bars(L, p, a, { horizontal: true, ranking: true });
export const lineChart = (L, p, a) => lines(L, p, a, false);
export const areaChart = (L, p, a) => lines(L, p, a, true);
export const stackedChart = stacked;
export const pieChart = (L, p, a) => pie(L, p, a, 0);
export const donutChart = (L, p, a) => pie(L, p, a, 0.55);
