// Two-bone arm with fixed bone lengths, in rig space [lateral, y, forward].
import { clamp } from "./math.js";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / (len(a) || 1));

/**
 * Knee for a hip, a placed ankle and the total leg length, in rig space. `bend` is +1 for
 * a knee that folds forward, -1 for a bird's backward hock. The ankle is never moved: the
 * caller keeps it within reach.
 */
export function solveKnee(hip, ankle, length, bend = 1) {
  const bone = length / 2, raw = sub(ankle, hip), reach = Math.min(len(raw), length);
  const dir = len(raw) < 1e-6 ? [0, 1, 0] : unit(raw);
  let pole = [0, 0, bend];
  pole = unit(sub(pole, mul(dir, dot(pole, dir))));
  const out = Math.sqrt(Math.max(0, bone * bone - (reach / 2) ** 2));
  return add(add(hip, mul(dir, reach / 2)), mul(pole, out));
}

// Interior elbow angle limits (degrees) and how far behind the body a hand may go.
export const ELBOW = { min: 35, max: 172 };
export const BACK_LIMIT = -0.75;

const chord = (bone, degrees) => 2 * bone * Math.sin((degrees * Math.PI) / 360);

/**
 * Elbow and wrist for a shoulder, a wanted hand position and the total arm length.
 * The wanted position is a request: the wrist stays inside what the joints allow.
 * `side` is -1 screen-left, +1 screen-right in front view.
 */
export function solveArm(shoulder, target, length, side, bias = [0, 0, 0]) {
  const bone = length / 2;
  const raw = sub(target, shoulder);
  let dir = len(raw) < 1e-6 ? [0, 1, 0] : unit(raw);
  // Shoulder cone: the hand cannot swing far behind the back.
  if (dir[2] < BACK_LIMIT) {
    const rest = Math.hypot(dir[0], dir[1]), keep = Math.sqrt(1 - BACK_LIMIT * BACK_LIMIT);
    // Straight behind has no sideways part to keep: let the hand hang.
    dir = rest < 1e-6 ? [0, keep, BACK_LIMIT] : [(dir[0] / rest) * keep, (dir[1] / rest) * keep, BACK_LIMIT];
  }
  const reach = clamp(len(raw), chord(bone, ELBOW.min), chord(bone, ELBOW.max));
  const wrist = add(shoulder, mul(dir, reach));
  // The elbow folds mostly backwards (toward the depth axis, so the front silhouette
  // stays as designed), slightly outward and down.
  // `bias` turns it, e.g. to stick the elbows out where the silhouette should show them.
  let pole = [side * 0.5 + bias[0], 0.4 + bias[1], -0.75 + bias[2]];
  pole = unit(sub(pole, mul(dir, dot(pole, dir))));
  const out = Math.sqrt(Math.max(0, bone * bone - (reach / 2) ** 2));
  const elbow = add(add(shoulder, mul(dir, reach / 2)), mul(pole, out));
  return { shoulder, elbow, wrist };
}
