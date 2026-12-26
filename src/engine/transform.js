// 2D affine transforms [a, b, c, d, e, f] in canvas order: x' = a x + c y + e, y' = b x + d y + f.
export const IDENTITY = [1, 0, 0, 1, 0, 0];

/** Position, turn and size as one matrix. */
export const place = (x, y, rot = 0, k = 1) => [k * Math.cos(rot), k * Math.sin(rot), -k * Math.sin(rot), k * Math.cos(rot), x, y];
/** `parent` after `child`: what a child placed by `child` inside `parent` looks like outside. */
export const multiply = ([a, b, c, d, e, f], [g, h, i, j, k, l]) => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
export function invert([a, b, c, d, e, f]) {
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) throw new Error("a transform without an area cannot be undone");
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}
export const apply = ([a, b, c, d, e, f], [x, y]) => [a * x + c * y + e, b * x + d * y + f];
/** The local transform that keeps `world` where it is under a new parent. */
export const reparent = (parent, world) => multiply(invert(parent), world);
/** Back to { x, y, rot, k } of a matrix made of `place` only. */
export const parts = ([a, b, , , x, y]) => ({ x, y, rot: Math.atan2(b, a), k: Math.hypot(a, b) });
