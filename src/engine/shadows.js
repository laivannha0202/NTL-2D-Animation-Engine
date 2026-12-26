// Light on bodies, made from their own outline: the shadow a character or prop throws on the
// floor, the shade where it touches something, and light along the edge toward the sun.
// Outlines are drawn small and enlarged, which softens them for free.
import { TAU, clamp } from "./math.js";

/**
 * World → shadow on the ground at height `ground`, for a sun behind the set: a point h above
 * the ground lands `slant * h` sideways and `fall * h` nearer to the viewer.
 */
export function castMatrix({ dx, length }, ground) {
  const slant = dx * length, fall = 0.1 + 0.2 * length;
  return [1, 0, -slant, -fall, slant * ground, ground * (1 + fall)];
}
/** Strength (0..1) of a cast shadow whose body is `lift` above the ground. */
export const castAlpha = (lift) => clamp(1 - lift / 900, 0.35, 1);
/** Shade where something touches: { k (size), alpha (0..1) } at `height` above the surface. */
export function contactShade(height) {
  const h = clamp(height / 150);
  return { k: 1 + 0.45 * h, alpha: (1 - h) ** 2 };
}

/** A soft pool of shade on a surface. */
export function shade(c, x, y, rx, ry, alpha, color = "46,34,66") {
  if (alpha <= 0.004 || rx < 1) return;
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
  g.addColorStop(0, `rgba(${color},${alpha})`); g.addColorStop(0.55, `rgba(${color},${alpha * 0.55})`); g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
  c.restore();
}

const pool = [];
function canvas(i, w, h) {
  let s = pool[i];
  if (!s) { const own = new OffscreenCanvas(w, h); s = pool[i] = { own, c: own.getContext("2d", { willReadFrequently: true }) }; }
  // Only ever grows, in steps, so a moving body does not allocate every frame.
  if (s.own.width < w || s.own.height < h) { s.own.width = Math.ceil(Math.max(w, s.own.width) / 64) * 64; s.own.height = Math.ceil(Math.max(h, s.own.height) / 64) * 64; }
  s.c.setTransform(1, 0, 0, 1, 0, 0); s.c.globalCompositeOperation = "source-over"; s.c.globalAlpha = 1; s.c.filter = "none";
  s.c.clearRect(0, 0, w + 2, h + 2); // nobody reads past the size they asked for
  return s;
}

/**
 * Draw a body once, for the picture and for its outline. Returns { mask, blit(c) }: the outline
 * (as from `outline`) and a copy to the stage, pixel for pixel where a direct drawing would be.
 */
export function figure(i, c, box, size, paint) {
  const m = c.getTransform(), [x, y, w, h] = box;
  // Under a tilted camera a copy would be resampled: draw it twice instead.
  if (m.b || m.c) return { mask: outline(i, box, size, paint), blit: paint };
  const left = Math.floor(m.a * x + m.e), top = Math.floor(m.d * y + m.f), wide = Math.ceil(w * m.a) + 2, high = Math.ceil(h * m.d) + 2, s = canvas(200 + i, wide, high);
  s.c.setTransform(m.a, 0, 0, m.d, m.e - left, m.f - top); paint(s.c);
  const k = size / m.a, pw = Math.max(2, Math.round(wide * k)), ph = Math.max(2, Math.round(high * k)), small = canvas(i + 2, pw, ph);
  // Plain bilinear: finer filters read the whole canvas, whose size depends on what came before.
  small.c.imageSmoothingQuality = "low"; small.c.drawImage(s.own, 0, 0, wide, high, 0, 0, pw, ph);
  return {
    mask: { own: small.own, x: (left - m.e) / m.a, y: (top - m.f) / m.d, w: wide / m.a, h: high / m.d, pw, ph },
    blit(to) { to.save(); to.setTransform(1, 0, 0, 1, 0, 0); to.drawImage(s.own, 0, 0, wide, high, left, top, wide, high); to.restore(); },
  };
}

/** The outline of whatever `paint(c)` draws inside the world box, in slot `i`; `size` px per world px. */
export function outline(i, [x, y, w, h], size, paint) {
  const pw = Math.max(2, Math.ceil(w * size)), ph = Math.max(2, Math.ceil(h * size)), s = canvas(i + 2, pw, ph);
  s.c.save(); s.c.scale(size, size); s.c.translate(-x, -y); paint(s.c); s.c.restore();
  return { own: s.own, x, y, w: pw / size, h: ph / size, pw, ph };
}
const tint = (from, color, blur = 0) => {
  const s = canvas(0, from.pw, from.ph);
  if (blur) s.c.filter = `blur(${blur}px)`;
  s.c.drawImage(from.own, 0, 0, from.pw, from.ph, 0, 0, from.pw, from.ph);
  s.c.filter = "none"; s.c.globalCompositeOperation = "source-in"; s.c.fillStyle = color; s.c.fillRect(0, 0, from.pw, from.ph);
  return s;
};

/** Lay the shadow of an outline on the ground. */
export function castShadow(c, from, sun, ground, lift = 0) {
  if (!sun?.alpha) return;
  // The farther the body from the ground, the softer the edge of its shadow.
  const s = tint(from, "rgb(34,52,96)", 2 + Math.min(4, lift / 70));
  c.save(); c.transform(...castMatrix(sun, ground)); c.globalAlpha = sun.alpha * 1.25 * castAlpha(lift);
  c.drawImage(s.own, 0, 0, from.pw, from.ph, from.x, from.y, from.w, from.h);
  c.restore();
}

/** Sunlight along the edge that faces it: a band just inside the outline, which stays dark. */
export function rimLight(c, from, dx, color, strength) {
  if (!strength) return;
  const s = tint(from, `rgb(${color})`), size = from.pw / from.w, side = Math.sign(dx || 1);
  // Out goes the outline itself, by keeping what a copy moved inward still covers, then the rest
  // of the body, by a copy moved further.
  const cut = (mode, by) => { s.c.globalCompositeOperation = mode; s.c.drawImage(from.own, 0, 0, from.pw, from.ph, side * by * size, by * 0.8 * size, from.pw, from.ph); };
  cut("destination-in", 7); cut("destination-out", 15);
  // Soft light leaves the dark lines inside the body dark too.
  c.save(); c.globalCompositeOperation = "soft-light"; c.globalAlpha = strength;
  c.drawImage(s.own, 0, 0, from.pw, from.ph, from.x, from.y, from.w, from.h);
  c.restore();
}
