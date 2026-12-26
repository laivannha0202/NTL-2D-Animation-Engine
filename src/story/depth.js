// Who is in front of whom, and what that hides.
import { clamp } from "../engine/math.js";

/**
 * Back to front. `z` sorts; equal ones keep the order they were declared in, so two bodies in
 * the same row never swap from frame to frame.
 */
export const byDepth = (list) => list.map((item, i) => [item, i]).sort(([a, i], [b, j]) => a.z - b.z || i - j).map(([item]) => item);

/** Characters whose order changes back and forth within `window` seconds: [{ pair, t }]. */
export function orderFlicker(read, duration, fps, window = 0.5) {
  const last = new Map(), out = [];
  for (let f = 0; f < duration * fps; f++) {
    const t = f / fps, list = read(t);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (!list[i].overlaps(list[j])) continue;
      const pair = [list[i].id, list[j].id].sort().join("/"), front = list[i].z > list[j].z ? list[i].id : list[j].id, known = last.get(pair);
      if (known && known.front !== front) {
        if (t - known.swapped < window) out.push({ pair, t });
        last.set(pair, { front, swapped: t });
      } else if (!known) last.set(pair, { front, swapped: -Infinity });
    }
  }
  return out;
}

// --- Coverage -----------------------------------------------------------------
// A shape is an ellipse { x, y, rx, ry }: heads, bodies, bubbles and props are all round enough.

/** Share (0..1) of `shape` hidden by `others` drawn in front of it, from 61 points inside it. */
export function hidden(shape, others) {
  if (!others.length) return 0;
  let covered = 0, n = 0;
  for (let ring = 0; ring <= 4; ring++) for (let i = 0, count = ring ? ring * 6 : 1; i < count; i++, n++) {
    const a = (i / count) * Math.PI * 2, r = ring / 4.4, x = shape.x + Math.cos(a) * r * shape.rx, y = shape.y + Math.sin(a) * r * shape.ry;
    if (others.some((o) => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 <= 1)) covered++;
  }
  return covered / n;
}
/** Share of `shape` inside a frame { left, top, right, bottom }. */
export function inside(shape, f) {
  const w = clamp((Math.min(shape.x + shape.rx, f.right) - Math.max(shape.x - shape.rx, f.left)) / (shape.rx * 2)), h = clamp((Math.min(shape.y + shape.ry, f.bottom) - Math.max(shape.y - shape.ry, f.top)) / (shape.ry * 2));
  return w * h;
}
