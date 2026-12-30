// Ảnh, nhân vật dàn diễn viên, chú thích và kính lúp.
import { CAST } from "../assets/characters/cast.js";
import { idle, mix, perform } from "../assets/characters/act.js";
import { EXPRESSIONS } from "../assets/characters/toon.js";
import { overlaps, place, roundRect, softShadow } from "./kit.js";

export const RASTER = /\.(png|jpe?g|webp|gif)$/i;
const ROOT = new URL("../../", import.meta.url);

/** Đường dẫn ảnh trong dự án → URL; ngoài dự án hoặc không phải ảnh raster thì null. */
export function photoUrl(src) {
  const text = String(src ?? "").replace(/\\/g, "/");
  // Chỉ đường dẫn hoặc file:; mọi giao thức khác (http:, data:) bị từ chối.
  if (!RASTER.test(text) || /^(?!file:)[a-z][a-z0-9+.-]+:/i.test(text)) return null;
  const path = () => text.split("/").map(encodeURIComponent).join("/");
  let url;
  try { url = /^file:/i.test(text) ? new URL(text) : /^[a-z]:\//i.test(text) ? new URL(`file:///${text.slice(0, 2)}${path().slice(4)}`) : new URL(path(), ROOT); } catch { return null; }
  return url.protocol === "file:" && url.href.startsWith(ROOT.href) ? url : null;
}

export function photo(L, p, a, { images }) {
  const colors = L.colors, url = photoUrl(p.src);
  if (!url) L.problem("bad-asset", "HIGH", `Ảnh phải là tệp raster trong dự án: ${p.src}`, L.layer);
  if (!p.credit) L.problem("missing-credit", "HIGH", "Ảnh không ghi nguồn/tác giả", L.layer);
  if (!(p.width > 0 && p.height > 0)) return L.problem("bad-asset", "HIGH", "Ảnh thiếu kích thước", L.layer);
  const credit = `Ảnh: ${p.credit ?? "không rõ"}`, f = L.measureText(credit, { w: a.w, size: "caption", maxLines: 2, kind: "caption" });
  const pad = 14, room = { w: a.w - pad * 2, h: a.h - f.h - pad * 2 - 12 };
  const scale = Math.min(room.w / p.width, room.h / p.height), w = p.width * scale, h = p.height * scale;
  if (scale > 1.6) L.problem("low-resolution", "MEDIUM", `Ảnh ${p.width}×${p.height} phải phóng ${scale.toFixed(1)} lần`, L.layer);
  const x = a.x + (a.w - w) / 2, y = a.y + (a.h - h - f.h - 12) / 2;
  L.card(x - pad, y - pad, w + pad * 2, h + pad * 2, { tid: "photo", order: 0 });
  L.add({ tid: "photo", id: "photo", kind: "photo", x, y, w, h, anim: "rise", ring: true, order: 0, paint(c) {
    const image = url && images.get(url.href);
    if (image) return c.drawImage(image, this.x, this.y, this.w, this.h);
    c.fillStyle = colors.grid; c.fillRect(this.x, this.y, this.w, this.h);
  } });
  L.text({ tid: "photo", id: "credit", kind: "caption", text: credit, x: a.x, y: y + h + pad + 6, w: a.w, align: "center", size: "caption", color: colors.muted, bg: colors.bgBottom, maxLines: 2, order: 1 });
}

export const MOODS = Object.keys(EXPRESSIONS);

export function character(L, p, a) {
  const ch = CAST.find((q) => q.id === p.who);
  if (!ch) return L.problem("unknown-character", "HIGH", `Không có nhân vật "${p.who}"`, L.layer);
  if (p.mood && !EXPRESSIONS[p.mood]) L.problem("unknown-mood", "MEDIUM", `Không có biểu cảm "${p.mood}"`, L.layer);
  // Cùng một thước cho cả dàn để giữ tỷ lệ giữa các nhân vật; bạn tí hon được phóng thêm chút.
  const scale = Math.min(a.h / (Math.max(ch.height, 70) * 3.9), a.w / 300, 1.6);
  const tall = ch.height * 3.6 * scale, wide = Math.min(a.w, Math.max(200, ch.height * 3) * scale);
  const x = a.x + a.w / 2, floor = a.y + a.h - 14;
  L.add({ tid: p.who, id: p.who, kind: "character", x: x - wide / 2, y: floor - tall, w: wide, h: tall, anim: "fade", order: 0, live: true, paint(c, { t }) {
    // Chỉ thở và chớp mắt (lệch nhịp theo từng nhân vật); lời ngoài hình không nhép miệng.
    perform(c, ch, { x, y: floor, scale, yaw: 0, face: EXPRESSIONS[p.mood] ? p.mood : "normal", pose: mix(idle(ch, t)), t });
  } });
}

// Hộp của "<lớp>/<id>": phần dữ liệu trước, chữ sau.
function target(L, ref) {
  const [layer, id] = String(ref ?? "").split("/");
  const own = L.items.filter((q) => q.layer === layer && (q.tid === id || q.id === id || q.id === `${id}-value`));
  const solid = own.filter((q) => ["bar", "slice", "point", "marker", "highlight", "slab", "photo", "character"].includes(q.kind));
  // Kèm con số của phần đó, để chú thích không đè lên nó.
  const from = solid.length ? [...solid, ...own.filter((q) => q.text && q.id.endsWith("-value"))] : own;
  if (!from.length) return L.problem("unknown-target", "HIGH", `Không tìm thấy đích "${ref}"`, L.layer) ?? null;
  const x = Math.min(...from.map((q) => q.x)), y = Math.min(...from.map((q) => q.y));
  return { x, y, w: Math.max(...from.map((q) => q.x + q.w)) - x, h: Math.max(...from.map((q) => q.y + q.h)) - y, layer, items: L.items.filter((q) => q.layer === layer) };
}

export function callout(L, p, a) {
  const to = target(L, p.target);
  if (!to) return;
  const colors = L.colors, cx = to.x + to.w / 2, cy = to.y + to.h / 2, order = 0;
  const ring = () => L.add({ tid: "callout", id: "ring", kind: "ring", x: to.x - 8, y: to.y - 8, w: to.w + 16, h: to.h + 16, order, anim: "draw", paint(c, { p: k }) {
    c.lineWidth = 6; c.strokeStyle = colors.accent; roundRect(c, this.x, this.y, this.w, this.h, 14); c.globalAlpha *= k; c.stroke();
  } });
  if (!p.text) return ring();
  const maxW = L.portrait ? 440 : 420, f = L.measureText(p.text, { w: maxW, size: "body", weight: 600, maxLines: 4 });
  const w = f.w + 44, h = f.h + 24, gap = 56;
  const spot = (x, y) => ({ x, y, w, h });
  const candidates = [gap, 22].flatMap((d) => [spot(cx - w / 2, to.y - h - d), spot(to.x + to.w + d, cy - h / 2), spot(to.x - w - d, cy - h / 2), spot(cx - w / 2, to.y + to.h + d)]).concat([ spot(a.x + a.w - w, a.y), spot(a.x, a.y), spot(a.x + a.w - w, a.y + a.h - h), spot(a.x, a.y + a.h - h)]);
  // Tránh đè cả chữ lẫn hình dữ liệu.
  const texts = L.items.filter((q) => (q.text && q.kind !== "watermark") || ["bar", "point", "slice", "marker"].includes(q.kind));
  const box = place(candidates, texts, a) ?? candidates.map((b) => ({ ...b, x: Math.min(Math.max(b.x, a.x), a.x + a.w - w), y: Math.min(Math.max(b.y, a.y), a.y + a.h - h) })).sort((m, k) => texts.filter((q) => overlaps(m, q)).length - texts.filter((q) => overlaps(k, q)).length)[0];
  ring();
  L.add({ tid: "callout", id: "bubble", kind: "bubble", ...box, order, onTop: true, anim: "rise", paint(c) {
    const bx = Math.min(Math.max(cx, this.x + 20), this.x + this.w - 20), by = Math.min(Math.max(cy, this.y + 10), this.y + this.h - 10);
    const ex = Math.min(Math.max(bx, to.x), to.x + to.w), ey = Math.min(Math.max(by, to.y), to.y + to.h);
    c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.lineWidth = 6; c.strokeStyle = colors.accent; c.stroke();
    c.beginPath(); c.arc(ex, ey, 9, 0, Math.PI * 2); c.fillStyle = colors.accent; c.fill();
    softShadow(c, L.style, () => { roundRect(c, this.x, this.y, this.w, this.h, 16); c.fillStyle = colors.accent; c.fill(); });
  } });
  L.text({ tid: "callout", id: "callout", text: p.text, x: box.x + 22, y: box.y + 12, w: w - 42, align: "center", size: f.size, weight: 600, color: colors.onAccent, bg: colors.accent, anim: "rise", order, onTop: true });
}

export function magnifier(L, p, a) {
  const to = target(L, p.target);
  if (!to) return;
  const colors = L.colors, cx = to.x + to.w / 2, cy = to.y + to.h / 2;
  const r = L.portrait ? 190 : 200, zoom = Math.max(1.3, Math.min(2.4, (r * 1.7) / Math.max(to.w, to.h)));
  const corners = [[a.x + a.w - r, a.y + r], [a.x + r, a.y + r], [a.x + a.w - r, a.y + a.h - r], [a.x + r, a.y + a.h - r]];
  // Góc che ít dữ liệu và chữ nhất, rồi mới đến xa đích nhất.
  const data = L.items.filter((q) => q.text || ["point", "bar", "marker", "slice"].includes(q.kind));
  const hidden = ([x, y]) => data.filter((q) => overlaps(q, { x: x - r, y: y - r, w: r * 2, h: r * 2 })).length;
  const [lx, ly] = corners.sort((m, k) => hidden(m) - hidden(k) || Math.hypot(k[0] - cx, k[1] - cy) - Math.hypot(m[0] - cx, m[1] - cy))[0];
  L.add({ tid: "magnifier", id: "lens", kind: "lens", x: lx - r, y: ly - r, w: r * 2, h: r * 2, order: 0, onTop: true, anim: "rise", live: true, paint(c, s) {
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(lx, ly); c.lineWidth = 5; c.strokeStyle = colors.accent; c.stroke();
    c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, Math.max(to.w, to.h) / 2 + 8, 0, Math.PI * 2); c.stroke();
    softShadow(c, L.style, () => { c.beginPath(); c.arc(lx, ly, r, 0, Math.PI * 2); c.fillStyle = colors.surface; c.fill(); });
    c.save(); c.beginPath(); c.arc(lx, ly, r, 0, Math.PI * 2); c.clip();
    c.translate(lx, ly); c.scale(zoom, zoom); c.translate(-cx, -cy);
    // Phóng đều hai chiều nên tỷ lệ dữ liệu giữ nguyên.
    for (const item of to.items) s.repaint(c, item);
    c.restore();
    c.beginPath(); c.arc(lx, ly, r, 0, Math.PI * 2); c.lineWidth = 10; c.strokeStyle = colors.accent; c.stroke();
  } });
}
