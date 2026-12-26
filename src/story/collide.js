// Do two solid things overlap? Shapes are convex outlines in world px; each has a row on the
// floor, and things in different rows pass each other however they cross in the picture.
import { apply, place } from "../engine/transform.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

/** Outline of `hull` [[x, y], ...] around a prop's origin, placed in the world. */
export const placed = (hull, { x, y, rot = 0, k = 1 }) => { const m = place(x, y, rot, k); return hull.map((p) => apply(m, p)); };
export const boxHull = ([w, h]) => [[-w / 2, 0], [w / 2, 0], [w / 2, -h], [-w / 2, -h]];

/** How deep two convex outlines go into each other (px), 0 when they are apart. */
export function overlap(a, b) {
  let least = Infinity;
  for (const shape of [a, b]) for (let i = 0; i < shape.length; i++) {
    const [x0, y0] = shape[i], [x1, y1] = shape[(i + 1) % shape.length], l = Math.hypot(x1 - x0, y1 - y0);
    if (l < 1e-6) continue;
    const axis = [(y1 - y0) / l, (x0 - x1) / l], pa = a.map((p) => dot(p, axis)), pb = b.map((p) => dot(p, axis));
    const depth = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
    if (depth <= 0) return 0;
    least = Math.min(least, depth);
  }
  return least === Infinity ? 0 : least;
}
/** Two circles { x, y, r }: how deep they overlap. */
export const circles = (a, b) => Math.max(0, a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y));
/** Things meet only in the same row of the floor and in groups that touch at all. */
export const meets = (a, b, reach = 12) => Math.abs((a.row ?? 0) - (b.row ?? 0)) <= reach && !(a.group && b.group && a.group !== b.group);

/**
 * First moment between t0 and t1 at which `read(t)` → [outlineA, outlineB] touch, or null. Looks
 * at steps no longer than `step`, so nothing fast slips through between two frames.
 */
export function firstTouch(read, t0, t1, step = 1 / 240) {
  for (let t = t0, last = t0; t <= t1 + 1e-9; last = t, t += step) {
    if (!overlap(...read(t))) continue;
    let low = last, high = t;
    for (let i = 0; i < 12 && high > low; i++) { const mid = (low + high) / 2; if (overlap(...read(mid))) high = mid; else low = mid; }
    return high;
  }
  return null;
}
