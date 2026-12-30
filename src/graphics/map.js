// Bản đồ Equal Earth từ Natural Earth: kinh tuyến giữa theo nội dung, cắt đúng ở ±180°, phóng
// vào vùng quan tâm, tuyến đường là cung tròn lớn. Vùng tranh chấp không tự quyết, chỉ cờ.
import WORLD from "../assets/geo/world.json" with { type: "json" };
import DISPUTED from "../assets/geo/disputed.json" with { type: "json" };
import { ease, progress } from "../engine/math.js";
import { place, roundRect } from "./kit.js";

export { DISPUTED };
export const COUNTRIES = new Map(WORLD.countries.map((c) => [c.iso3, c]));
const RAD = Math.PI / 180, A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** Equal Earth; `dl` là kinh độ tính từ kinh tuyến giữa (−180…180), y dương về bắc. */
export function equalEarth(dl, lat) {
  const q = Math.asin(M * Math.sin(lat * RAD)), q2 = q * q, q6 = q2 * q2 * q2;
  return [(dl * RAD * Math.cos(q)) / (M * (A1 + 3 * A2 * q2 + q6 * (7 * A3 + 9 * A4 * q2))), q * (A1 + A2 * q2 + q6 * (A3 + A4 * q2))];
}

// Cắt đa giác theo một kinh tuyến (Sutherland–Hodgman); điểm sinh ra nằm trên mép.
function clip(ring, limit, keep) {
  const out = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    if (keep(p[0])) out.push(p);
    if (keep(p[0]) !== keep(q[0])) out.push([limit, p[1] + ((q[1] - p[1]) * (limit - p[0])) / (q[0] - p[0])]);
  });
  return out;
}

/** Vòng của một nước trong hệ có kinh tuyến giữa `lon0`: [[x, y, mép]]. */
export function projectRings(rings, lon0) {
  const out = [];
  for (const ring of rings) for (const k of [-360, 0, 360]) {
    let part = ring.map(([x, y]) => [x - lon0 + k, y, Math.abs(x) === 180]);
    if (part.every(([x]) => x < -180) || part.every(([x]) => x > 180)) continue;
    if (part.some(([x]) => x < -180)) part = clip(part, -180, (x) => x >= -180);
    if (part.some(([x]) => x > 180)) part = clip(part, 180, (x) => x <= 180);
    if (part.length >= 3) out.push(part.map(([x, y, seam]) => [...equalEarth(x, y), seam || Math.abs(Math.abs(x) - 180) < 1e-9]));
  }
  return out;
}

/** Các đoạn của cung tròn lớn từ `a` tới `b` ([lon, lat]), đã tách ở mép bản đồ. */
export function greatCircle(a, b, lon0, steps = 80) {
  const vec = ([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  const u = vec(a), v = vec(b), angle = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
  const parts = [[]];
  let last = null;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps, k0 = angle < 1e-6 ? 1 - s : Math.sin((1 - s) * angle) / Math.sin(angle), k1 = angle < 1e-6 ? s : Math.sin(s * angle) / Math.sin(angle);
    const [x, y, z] = u.map((c, j) => c * k0 + v[j] * k1);
    const dl = wrapLon(Math.atan2(y, x) / RAD - lon0), lat = Math.atan2(z, Math.hypot(x, y)) / RAD;
    if (last !== null && Math.abs(dl - last) > 180) parts.push([]);
    parts.at(-1).push(equalEarth(dl, lat));
    last = dl;
  }
  return parts;
}

/** Vùng tranh chấp mà focus hoặc highlight chạm tới. */
export function disputedTouched({ highlight = [], focus }, list = DISPUTED) {
  const codes = new Set([...highlight, focus?.iso3].filter(Boolean)), box = focus?.bbox;
  return list.filter((r) => r.iso3.some((c) => codes.has(c)) || (box && box[0] < r.bbox[2] && box[2] > r.bbox[0] && box[1] < r.bbox[3] && box[3] > r.bbox[1]));
}

// Khung chiếu của một hộp kinh vĩ.
function extent([w, s, e, n], lon0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const from = wrapLon(w - lon0), span = e - w;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const [x, y] = equalEarth(Math.max(-180, Math.min(180, from + (span * i) / 8)), s + ((n - s) * j) / 8);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}
const viewOf = ([x0, y0, x1, y1], rect) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.min(rect.w / (x1 - x0), rect.h / (y1 - y0)) });

function around(points, pad) {
  const lon = points.map((p) => p[0]), lat = points.map((p) => p[1]);
  const box = [Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)];
  const w = Math.max((box[2] - box[0]) * pad, 24), h = Math.max((box[3] - box[1]) * pad, 18), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  return [cx - w / 2, Math.max(-85, cy - h / 2), cx + w / 2, Math.min(85, cy + h / 2)];
}

export function worldMap(L, p, a, { cues, duration }) {
  const colors = L.colors, markers = p.markers ?? [], routes = p.routes ?? [];
  const extra = cues.filter((q) => q.action === "highlight" && COUNTRIES.has(q.target)).map((q) => q.target);
  const highlight = [...new Set([...(p.highlight ?? []), ...extra])];
  for (const code of [...highlight, p.focus?.iso3].filter(Boolean)) {
    const c = COUNTRIES.get(code);
    if (!c) L.problem("unknown-country", "HIGH", `Không có mã nước "${code}" trong dữ liệu bản đồ`, `${L.layer}/${code}`);
    else if (c.tiny) L.problem("tiny-country", "LOW", `${c.name} quá nhỏ cho bản đồ 1:110m: đánh dấu bằng vòng tròn (đường bờ 1:50m)`, `${L.layer}/${code}`);
  }
  for (const r of disputedTouched({ highlight, focus: p.focus })) L.problem("disputed-region", "MEDIUM", `Chạm vùng tranh chấp ${r.name}, cần người duyệt. ${r.note}`, `${L.layer}/${r.id}`);

  const known = highlight.map((c) => COUNTRIES.get(c)).filter(Boolean);
  const points = [...markers.map((m) => [m.lon, m.lat]), ...routes.flatMap((r) => [r.from, r.to])];
  let target = p.focus?.bbox ?? (COUNTRIES.get(p.focus?.iso3) && around([COUNTRIES.get(p.focus.iso3).bbox.slice(0, 2), COUNTRIES.get(p.focus.iso3).bbox.slice(2)], 1.8));
  // Khung dọc: bản đồ cả thế giới quá nhỏ trên điện thoại, nên tự phóng vào nội dung.
  if (!target && L.portrait) {
    const all = [...points, ...known.flatMap((c) => [c.bbox.slice(0, 2), c.bbox.slice(2)])];
    if (all.length) { const box = around(all, 1.35); if (box[2] - box[0] < 180) target = box; }
  }
  const mean = (list) => { const s = list.reduce((m, [x]) => [m[0] + Math.sin(x * RAD), m[1] + Math.cos(x * RAD)], [0, 0]); return Math.hypot(...s) < 1e-6 ? 0 : Math.atan2(s[0], s[1]) / RAD; };
  const lon0 = Math.round(target ? (target[0] + target[2]) / 2 : routes.length ? mean(points) : 0) || 0;

  const rect = { x: a.x, y: a.y, w: a.w, h: a.h };
  const world = viewOf([equalEarth(-180, 0)[0], equalEarth(0, -58)[1], equalEarth(180, 0)[0], equalEarth(0, 84)[1]], rect);
  let final = world;
  if (target) {
    final = viewOf(extent(target, lon0), rect);
    final.s = Math.min(final.s, world.s * 16);
  } else {
    // Toàn cầu: thẻ ôm sát bản đồ, không để hai dải biển trống.
    const h = Math.min(rect.h, world.s * (equalEarth(0, 84)[1] - equalEarth(0, -58)[1]) + 40);
    rect.y += (rect.h - h) / 2; rect.h = h;
  }
  const zoomed = target && duration >= 3, t0 = 0.6, t1 = 1.9;
  const view = (t) => {
    const k = zoomed ? ease.inOutSine(progress(t, t0, t1)) : 1;
    if (k >= 1) return final;
    const s = world.s * (final.s / world.s) ** k, q = Math.abs(final.s - world.s) < 1e-6 ? k : (1 / world.s - 1 / s) / (1 / world.s - 1 / final.s);
    return { x: world.x + (final.x - world.x) * q, y: world.y + (final.y - world.y) * q, s };
  };
  const screen = (v, [x, y]) => [rect.x + rect.w / 2 + (x - v.x) * v.s, rect.y + rect.h / 2 - (y - v.y) * v.s];
  const at = (v, lon, lat) => screen(v, equalEarth(wrapLon(lon - lon0), lat));
  const projected = new Map();
  const ringsOf = (c) => projected.get(c.iso3) ?? projected.set(c.iso3, projectRings(c.rings, lon0)).get(c.iso3);
  const trace = (c, v, ring, stroke) => {
    ring.forEach((q, i) => {
      const [x, y] = screen(v, q);
      // Mép cắt ±180° không phải đường bờ: không kẻ.
      if (!i || (stroke && q[2] && ring[i - 1][2])) c.moveTo(x, y); else c.lineTo(x, y);
    });
    if (!stroke || !(ring[0][2] && ring.at(-1)[2])) c.closePath();
  };
  const clipMap = (c) => { roundRect(c, rect.x, rect.y, rect.w, rect.h, L.style.radius); c.clip(); };
  const shape = (c, v, country, fill, line, width) => {
    const rings = ringsOf(country);
    c.beginPath(); for (const r of rings) trace(c, v, r, false); c.fillStyle = fill; c.fill("evenodd");
    c.beginPath(); for (const r of rings) trace(c, v, r, true); c.lineWidth = width; c.lineJoin = "round"; c.strokeStyle = line; c.stroke();
  };
  L.card(rect.x, rect.y, rect.w, rect.h, { fill: colors.water });
  L.add({ kind: "map", id: "countries", ...rect, anim: "fade", live: true, lon0, paint(c, { t }) {
    const v = view(t);
    c.save(); clipMap(c);
    for (const country of WORLD.countries) if (!country.tiny) shape(c, v, country, colors.land, colors.border, 1.5);
    c.restore();
  } });

  const zoomEnd = zoomed ? t1 : 0.4;
  const bounds = (country) => {
    const pts = (ringsOf(country)[0] ?? []).map((q) => screen(final, q));
    const x = pts.map((q) => q[0]), y = pts.map((q) => q[1]);
    return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) };
  };
  highlight.forEach((code, i) => {
    const country = COUNTRIES.get(code);
    if (!country) return;
    const box = bounds(country), small = Math.max(box.w, box.h) < 30;
    const x0 = Math.max(rect.x, box.x), y0 = Math.max(rect.y, box.y), x1 = Math.min(rect.x + rect.w, box.x + box.w), y1 = Math.min(rect.y + rect.h, box.y + box.h);
    if (x1 < x0 || y1 < y0) L.problem("offmap", "MEDIUM", `${country.name} nằm ngoài khung bản đồ`, `${L.layer}/${code}`);
    const centre = [(country.bbox[0] + country.bbox[2]) / 2, (country.bbox[1] + country.bbox[3]) / 2];
    L.add({ tid: code, id: code, kind: "highlight", iso3: code, tiny: Boolean(country.tiny), x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0), anim: "fade", auto: zoomEnd + i * 0.25, live: true, paint(c, { h, t }) {
      const v = view(t);
      c.save(); clipMap(c);
      shape(c, v, country, colors.accent, colors.text, 2 + 4 * h);
      if (small || h > 0) {
        const [x, y] = at(v, ...centre);
        if (small) { c.beginPath(); c.arc(x, y, 22 + 8 * h, 0, Math.PI * 2); c.lineWidth = 6; c.strokeStyle = colors.accent; c.stroke(); }
      }
      c.restore();
    } });
  });

  const taken = [], label = (id, text, anchor, spots, order, auto, follow) => {
    const size = L.size("label"), f = L.measureText(text, { w: L.portrait ? 340 : 320, size, weight: 600, maxLines: 3 }), w = f.w + 22, h = f.h + 6;
    const box = place(spots(anchor, w, h), taken, rect);
    if (!box) return L.problem("overlap", "MEDIUM", `Không đủ chỗ cho nhãn "${text}" trên bản đồ`, `${L.layer}/${id}`);
    taken.push(box);
    const shift = (s) => { const [x, y] = follow(s.t); return [x - anchor[0], y - anchor[1]]; };
    const plate = L.add({ tid: id, id: `${id}-plate`, kind: "plate", ...box, order, auto, anim: "fade", live: true, onTop: true, paint(c) { roundRect(c, this.x, this.y, this.w, this.h, 10); c.fillStyle = colors.surface; c.fill(); c.lineWidth = 2; c.strokeStyle = colors.border; c.stroke(); } });
    const item = L.text({ tid: id, id: `${id}-label`, kind: "label", text, x: box.x + 11, y: box.y + 3, w: w - 20, align: "center", size: f.size, weight: 600, maxLines: 3, order, auto, onTop: true });
    plate.shift = item.shift = (_, s) => shift(s);
  };
  const dots = markers.map((m) => at(final, m.lon, m.lat));
  for (const [x, y] of dots) taken.push({ x: x - 14, y: y - 14, w: 28, h: 28 });
  routes.forEach((r, i) => {
    const parts = greatCircle(r.from, r.to, lon0), total = parts.reduce((n, q) => n + q.length, 0), color = L.style.data[(i + 1) % 6];
    const ends = [at(final, ...r.from), at(final, ...r.to)];
    L.add({ tid: r.id, id: r.id, kind: "route", parts: parts.length, x: Math.min(ends[0][0], ends[1][0]), y: Math.min(ends[0][1], ends[1][1]), w: Math.abs(ends[1][0] - ends[0][0]), h: Math.abs(ends[1][1] - ends[0][1]), anim: "draw", long: 1.4, auto: zoomEnd + 0.2 + i * 0.5, live: true, paint(c, { p: k, h, t, start }) {
      const v = view(t);
      let left = Math.max(2, Math.round(total * k)), tip = null, before = null;
      c.save(); clipMap(c);
      c.lineCap = "round"; c.lineJoin = "round";
      for (const part of parts) {
        const pts = part.slice(0, left).map((q) => screen(v, q));
        left -= pts.length;
        if (pts.length < 2) continue;
        c.beginPath(); c.moveTo(...pts[0]); for (const q of pts.slice(1)) c.lineTo(...q);
        c.lineWidth = 11 + 4 * h; c.strokeStyle = colors.surface; c.stroke();
        // Nét đứt chạy theo chiều đi của tuyến.
        c.setLineDash([22, 12]); c.lineDashOffset = -(Math.max(0, t - start) * 40); c.lineWidth = 6 + 4 * h; c.strokeStyle = color; c.stroke(); c.setLineDash([]);
        [before, tip] = [pts.at(-2), pts.at(-1)];
        if (left <= 0) break;
      }
      if (tip) {
        const angle = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
        c.translate(...tip); c.rotate(angle);
        c.beginPath(); c.moveTo(16, 0); c.lineTo(-14, -15); c.lineTo(-14, 15); c.closePath(); c.fillStyle = color; c.fill(); c.lineWidth = 3; c.strokeStyle = colors.surface; c.stroke();
      }
      c.restore();
    } });
  });
  const spots = ([x, y], w, h) => [
    { x: x + 22, y: y - h / 2, w, h }, { x: x - 22 - w, y: y - h / 2, w, h }, { x: x - w / 2, y: y - 22 - h, w, h }, { x: x - w / 2, y: y + 22, w, h },
    { x: x + 22, y: y - h - 14, w, h }, { x: x + 22, y: y + 14, w, h }, { x: x - 22 - w, y: y - h - 14, w, h }, { x: x - 22 - w, y: y + 14, w, h },
    { x: x + 60, y: y - h / 2, w, h }, { x: x - 60 - w, y: y - h / 2, w, h }, { x: x - w / 2, y: y - 70 - h, w, h }, { x: x - w / 2, y: y + 70, w, h },
  ];
  markers.forEach((m, i) => {
    const [x, y] = dots[i], auto = zoomEnd + i * 0.3;
    if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) return L.problem("offmap", "MEDIUM", `Điểm "${m.label}" nằm ngoài khung bản đồ`, `${L.layer}/${m.id}`);
    L.add({ tid: m.id, id: m.id, kind: "marker", x: x - 14, y: y - 14, w: 28, h: 28, auto, anim: "fade", live: true, paint(c, { p: k, h, t }) {
      const [px, py] = at(view(t), m.lon, m.lat);
      c.save(); clipMap(c);
      c.beginPath(); c.arc(px, py, (11 + 5 * h) * (0.6 + 0.4 * k), 0, Math.PI * 2); c.fillStyle = colors.highlight; c.fill(); c.lineWidth = 5; c.strokeStyle = colors.text; c.stroke();
      c.restore();
    } });
    if (m.label) label(m.id, m.label, [x, y], spots, 0, auto, (t) => at(view(t), m.lon, m.lat));
  });
  routes.forEach((r, i) => {
    if (!r.label) return;
    const parts = greatCircle(r.from, r.to, lon0), mid = parts.flat()[Math.floor(parts.flat().length / 2)];
    label(r.id, r.label, screen(final, mid), spots, 0, zoomEnd + 1 + i * 0.5, (t) => screen(view(t), mid));
  });
}
