// Reusable motion presets. They return pose fragments that character rigs consume.
import { TAU, clamp, ease, progress, lerp } from "./math.js";

// Times (s) at which a walk/run touches the ground; used for footstep audio sync.
export const footfalls = (t0, t1, steps) => Array.from({ length: steps }, (_, i) => t0 + ((t1 - t0) * (i + 1)) / steps);

// Walk or run from x0 to x1. `run` leans further and lifts feet higher.
export function walk(t, { t0, t1, x0, x1, steps, stride = 55, foot = 55, run = false }) {
  const p = progress(t, t0, t1);
  const moving = t > t0 && t < t1;
  const phase = p * steps * Math.PI;
  const s = moving ? Math.sin(phase) : 0;
  const up = run ? 55 : 28;
  return {
    x: lerp(x0, x1, p),
    lift: moving ? Math.abs(s) * (run ? 34 : 14) : 0,
    lean: moving ? (run ? 0.18 : 0.05) : 0,
    feet: [
      [-foot + (moving ? Math.cos(phase) * stride : 0), -8 - Math.max(0, s) * up],
      [foot - (moving ? Math.cos(phase) * stride : 0), -8 - Math.max(0, -s) * up],
    ],
    swing: moving ? Math.cos(phase) * (run ? 70 : 40) : 0,
  };
}

// Ballistic arc between two times.
export function hop(t, t0, t1, height) {
  const p = progress(t, t0, t1);
  return 4 * height * p * (1 - p);
}

// Damped squash-and-stretch after an impact at t0 (volume preserving).
export function squash(t, t0, amount = 0.3) {
  const d = t - t0;
  const sy = d < 0 || d > 0.9 ? 1 : 1 - amount * Math.exp(-6 * d) * Math.cos(d * 18);
  return { sx: 1 / Math.sqrt(sy), sy };
}

// Anticipation crouch between t0..t1, released with a stretch right after t1.
export function crouch(t, t0, t1, depth = 0.25) {
  let sy = 1;
  if (t >= t0 && t < t1) sy = 1 - depth * ease.outQuad(progress(t, t0, t1));
  else if (t >= t1 && t < t1 + 0.3) sy = 1 + depth * 0.7 * Math.sin(progress(t, t1, t1 + 0.3) * Math.PI);
  return { sx: 1 / Math.sqrt(sy), sy };
}

export const breathe = (t, seed = 0) => {
  const sy = 1 + 0.015 * Math.sin(t * 2.6 + seed);
  return { sx: 1 / sy, sy };
};

// Periodic blink: 1 = open, ~0 = closed.
export function blink(t, seed = 0) {
  const c = (t + seed * 0.77) % 2.9;
  return c < 0.16 ? clamp(Math.abs(c - 0.08) / 0.08, 0.05, 1) : 1;
}

export const wave = (t, hz, amp) => Math.sin(t * hz * TAU) * amp;
