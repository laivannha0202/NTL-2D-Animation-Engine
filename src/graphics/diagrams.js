// Sơ đồ luồng và hình tách lớp: chiều mũi tên và chuyển động là chiều của nguyên nhân.
import { ease } from "../engine/math.js";
import { place, roundRect, softShadow } from "./kit.js";
import { textWidth } from "./text.js";

// Hạng của mỗi nút theo đường dài nhất từ nguồn; cạnh quay lại (vòng) không tính.
function ranks(nodes, edges) {
  const rank = new Map(), out = new Map(nodes.map((n) => [n.id, []])), back = new Set(), state = new Map();
  for (const e of edges) out.get(e.from)?.push(e);
  const walk = (id) => {
    state.set(id, 1);
    for (const e of out.get(id)) { if (state.get(e.to) === 1) back.add(e); else if (!state.get(e.to)) walk(e.to); }
    state.set(id, 2);
  };
  nodes.forEach((n) => state.get(n.id) || walk(n.id));
  nodes.forEach((n) => rank.set(n.id, 0));
  for (let i = 0; i < nodes.length; i++) for (const e of edges) if (!back.has(e) && rank.get(e.to) < rank.get(e.from) + 1) rank.set(e.to, rank.get(e.from) + 1);
  return rank;
}

// Điểm trên viền hộp theo hướng tới `to`.
function rim(box, to, pad = 6) {
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2, dx = to[0] - cx, dy = to[1] - cy;
  const k = Math.min((box.w / 2 + pad) / Math.abs(dx || 1e-9), (box.h / 2 + pad) / Math.abs(dy || 1e-9));
  return [cx + dx * Math.min(k, 1), cy + dy * Math.min(k, 1)];
}

export function flow(L, p, a) {
  const colors = L.colors, nodes = p.nodes ?? [], kind = p.layout ?? "process";
  const edges = (p.edges ?? []).filter((e) => {
    const ok = nodes.some((n) => n.id === e.from) && nodes.some((n) => n.id === e.to);
    if (!ok) L.problem("bad-data", "HIGH", `Cạnh "${e.id}" trỏ tới nút không tồn tại`, `${L.layer}/${e.id}`);
    return ok;
  });
  if (!nodes.length) return L.problem("empty-data", "HIGH", "Sơ đồ không có nút", L.layer);
  const n = nodes.length, centre = new Map(), order = new Map();
  let bw, bh;
  if (kind === "network") {
    bw = Math.min(L.portrait ? a.w * 0.4 : 360, a.w / 3); bh = 130;
    nodes.forEach((q, i) => {
      const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
      centre.set(q.id, [a.x + a.w / 2 + Math.cos(angle) * (a.w - bw) / 2, a.y + a.h / 2 + Math.sin(angle) * (a.h - bh) / 2]);
      order.set(q.id, i);
    });
  } else {
    const rank = ranks(nodes, edges), count = Math.max(...rank.values()) + 1;
    const columns = Array.from({ length: count }, (_, r) => nodes.filter((q) => rank.get(q.id) === r));
    const across = Math.max(...columns.map((c) => c.length));
    // Khung ngang quá nhiều bước thì xuống hàng thứ hai, vẫn đọc trái sang phải.
    const tiers = !L.portrait && count > 5 ? 2 : 1, per = Math.ceil(count / tiers);
    const main = (L.portrait ? a.h : a.w) / per, cross = (L.portrait ? a.w : a.h / tiers) / across;
    // Khoảng giữa hai cột phải đủ cho nhãn cạnh.
    const between = Math.max(110, ...edges.filter((e) => e.label).map((e) => L.measureText(e.label, { w: 190, size: "label", maxLines: 3 }).w + 50));
    bw = L.portrait ? Math.min(cross - 30, 640) : Math.min(main - (per > 1 ? between : 0), 380);
    bh = L.portrait ? Math.min(main - 70, 190) : Math.min(cross - 30, 200);
    columns.forEach((col, r) => col.forEach((q, i) => {
      const along = main * ((r % per) + 0.5), side = cross * (i + 0.5) + (cross * (across - col.length)) / 2;
      centre.set(q.id, L.portrait ? [a.x + side, a.y + along] : [a.x + along, a.y + Math.floor(r / per) * (a.h / tiers) + side]);
      order.set(q.id, r * 2);
    }));
  }
  if (bw < 180 || bh < 70) L.problem("overflow", "HIGH", "Quá nhiều nút cho một khung; tách sơ đồ", L.layer);
  const boxes = new Map(nodes.map((q) => {
    const f = L.measureText(q.label, { w: bw - 36, size: "body", weight: 600, maxLines: 4, h: bh - 24 });
    const h = Math.min(bh, Math.max(f.h + 40, 100)), [cx, cy] = centre.get(q.id);
    return [q.id, { x: cx - bw / 2, y: cy - h / 2, w: bw, h, fit: f }];
  }));
  const taken = [...boxes.values()];
  edges.forEach((e, i) => {
    const from = boxes.get(e.from), to = boxes.get(e.to);
    const p0 = rim(from, centre.get(e.to)), p1 = rim(to, centre.get(e.from), 14);
    const at = order.get(e.from) + 1;
    const length = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, ux = (p1[0] - p0[0]) / length, uy = (p1[1] - p0[1]) / length;
    L.add({ tid: e.id, id: e.id, kind: "edge", x: Math.min(p0[0], p1[0]) - 6, y: Math.min(p0[1], p1[1]) - 6, w: Math.abs(p1[0] - p0[0]) + 12, h: Math.abs(p1[1] - p0[1]) + 12, order: at, anim: "draw", paint(c, { p: k, h, t, start }) {
      const x = p0[0] + ux * length * k, y = p0[1] + uy * length * k;
      c.beginPath(); c.moveTo(...p0); c.lineTo(x, y); c.lineWidth = 7 + 3 * h; c.lineCap = "round"; c.strokeStyle = h > 0.5 ? colors.accent : colors.muted; c.stroke();
      if (k <= 0) return;
      c.beginPath(); c.moveTo(x + ux * 10, y + uy * 10); c.lineTo(x - ux * 14 - uy * 14, y - uy * 14 + ux * 14); c.lineTo(x - ux * 14 + uy * 14, y - uy * 14 - ux * 14); c.closePath(); c.fillStyle = c.strokeStyle; c.fill();
      if (k < 1) return;
      // Hạt chạy theo chiều luồng: tiền là đồng xu, cung ứng là kiện hàng.
      for (let d = ((t - start) * 90) % 70; d < length - 20; d += 70) {
        const px = p0[0] + ux * d, py = p0[1] + uy * d;
        c.beginPath();
        if (kind === "money") c.arc(px, py, 11, 0, Math.PI * 2);
        else if (kind === "supply") c.rect(px - 9, py - 9, 18, 18);
        else c.arc(px, py, 7, 0, Math.PI * 2);
        c.fillStyle = kind === "money" ? colors.highlight : colors.accent; c.fill(); c.lineWidth = 2.5; c.strokeStyle = colors.text; c.stroke();
      }
    } });
    if (!e.label) return;
    const size = L.size("label"), maxW = L.portrait ? 300 : 190;
    const f = L.measureText(e.label, { w: maxW, size, maxLines: 3 }), w = f.w + 20, h = f.h + 6;
    const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
    const spot = (dx, dy) => ({ x: mx - w / 2 + dx, y: my - h / 2 + dy, w, h });
    const beside = [spot(w / 2 + 18, 0), spot(-w / 2 - 18, 0)], around = [spot(0, -h / 2 - 16), spot(0, h / 2 + 16)];
    const box = place(Math.abs(uy) > Math.abs(ux) ? [...beside, ...around] : [spot(0, 0), ...around, ...beside], taken, a);
    if (!box) return L.problem("overlap", "MEDIUM", `Không đủ chỗ cho nhãn cạnh "${e.label}"`, `${L.layer}/${e.id}`);
    taken.push(box);
    L.add({ tid: e.id, id: `${e.id}-plate`, kind: "plate", ...box, order: at, onTop: true, paint(c) { roundRect(c, this.x, this.y, this.w, this.h, 10); c.fillStyle = colors.surface; c.fill(); } });
    L.text({ tid: e.id, id: `${e.id}-label`, kind: "label", text: e.label, x: box.x + 10, y: box.y + 3, w: w - 18, align: "center", size: f.size, maxLines: 3, order: at, onTop: true });
  });
  nodes.forEach((q) => {
    const b = boxes.get(q.id), o = order.get(q.id);
    L.card(b.x, b.y, b.w, b.h, { tid: q.id, stripe: colors.accent, order: o });
    L.text({ tid: q.id, id: q.id, text: q.label, x: b.x + 24, y: b.y, w: b.w - 36, h: b.h, valign: "middle", align: "center", size: b.fit.size, weight: 600, order: o, anim: "rise", ring: true });
  });
}

export function exploded(L, p, a) {
  const colors = L.colors, list = p.layers ?? [], n = list.length;
  if (!n) return L.problem("empty-data", "HIGH", "Hình tách lớp không có lớp", L.layer);
  const sw = L.portrait ? a.w * 0.5 : Math.min(a.w * 0.44, 720), depth = sw * 0.34, labelX = a.x + sw + (L.portrait ? 40 : 110), labelW = a.x + a.w - labelX;
  const gap = Math.min((a.h - depth - 60) / Math.max(n - 1, 1), 190), thick = Math.min(34, gap * 0.45);
  if (gap < 56) L.problem("overflow", "HIGH", "Quá nhiều lớp cho một khung", L.layer);
  const cx = a.x + sw / 2, mid = a.y + a.h / 2 - thick / 2;
  // Vẽ từ lớp dưới lên để lớp trên che đúng thứ tự.
  [...list.keys()].reverse().forEach((i) => {
    const q = list[i], cy = mid + (i - (n - 1) / 2) * gap, color = L.style.data[i % 6];
    L.add({ tid: q.id, id: q.id, kind: "slab", x: cx - sw / 2, y: cy - depth / 2, w: sw, h: depth + thick, order: n - 1 - i, anim: "fade", paint(c, { h, t, start }) {
      // Các lớp tách ra sau khi đã thấy khối ghép.
      const k = ease.inOutSine(Math.min(1, Math.max(0, (t - start - 0.3) / 1.2)));
      const y = cy + (i - (n - 1) / 2) * (thick - gap) * (1 - k) - h * 14, x = cx;
      const top = () => { c.beginPath(); c.moveTo(x - sw / 2, y); c.lineTo(x, y - depth / 2); c.lineTo(x + sw / 2, y); c.lineTo(x, y + depth / 2); c.closePath(); };
      for (const [dir, shade] of [[-1, 0.18], [1, 0.34]]) {
        c.beginPath(); c.moveTo(x + (dir * sw) / 2, y); c.lineTo(x, y + depth / 2); c.lineTo(x, y + depth / 2 + thick); c.lineTo(x + (dir * sw) / 2, y + thick); c.closePath();
        c.fillStyle = color; c.fill(); c.fillStyle = `rgba(0,0,0,${shade})`; c.fill();
      }
      softShadow(c, L.style, () => { top(); c.fillStyle = color; c.fill(); });
      top(); c.lineWidth = 3 + 4 * h; c.strokeStyle = h > 0.5 ? colors.highlight : colors.surface; c.stroke();
    } });
  });
  list.forEach((q, i) => {
    const cy = mid + (i - (n - 1) / 2) * gap, f = L.measureText(q.label, { w: labelW - 24, size: "body", weight: 600, maxLines: 4, h: gap - 16 });
    const h = f.h + 14, order = n - 1 - i;
    L.add({ tid: q.id, id: `${q.id}-leader`, kind: "leader", x: cx + sw / 2 - 30, y: cy - 2, w: labelX - cx - sw / 2 + 30, h: 4, order, paint(c) {
      c.beginPath(); c.arc(this.x, cy, 8, 0, Math.PI * 2); c.fillStyle = colors.text; c.fill(); c.fillRect(this.x, this.y + 0.5, this.w, 3);
    } });
    L.card(labelX, cy - h / 2, Math.min(labelW, Math.max(f.w, textWidth(q.label, 1)) + 26), h, { tid: q.id, order });
    L.text({ tid: q.id, id: `${q.id}-label`, text: q.label, x: labelX + 14, y: cy - h / 2, w: labelW - 24, h, valign: "middle", size: f.size, weight: 600, order, ring: true });
  });
}
