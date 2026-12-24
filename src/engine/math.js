// Pure helpers. Everything here is a function of its arguments so any frame can be
// rendered in any order (no Math.random, no clocks).
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, p) => a + (b - a) * p;
export const progress = (t, t0, t1) => clamp((t - t0) / (t1 - t0));

export const ease = {
  linear: (p) => p,
  inQuad: (p) => p * p,
  outQuad: (p) => 1 - (1 - p) ** 2,
  inOutQuad: (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2),
  inOutSine: (p) => -(Math.cos(Math.PI * p) - 1) / 2,
  inBack: (p) => 2.70158 * p ** 3 - 1.70158 * p * p,
  outBack: (p) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2,
  outElastic: (p) => (p === 0 || p === 1 ? p : 2 ** (-10 * p) * Math.sin((p * 10 - 0.75) * (TAU / 3)) + 1),
  hold: (p) => (p < 1 ? 0 : 1),
};

// Keyframes: [[time, value, easingIntoThisKey?], ...]; value is a number or number[].
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, name = "inOutSine"] = keys[i];
    if (t > t1) continue;
    const [t0, v0] = keys[i - 1];
    const p = ease[name](progress(t, t0, t1));
    return Array.isArray(v0) ? v0.map((v, j) => lerp(v, v1[j], p)) : lerp(v0, v1, p);
  }
  return keys[keys.length - 1][1];
}

// Deterministic hash noise in [0, 1).
export function rand(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Two-bone inverse kinematics: returns the joint and the (reach-clamped) end point.
export function ik2(ax, ay, tx, ty, l1, l2, bend = 1) {
  const dx = tx - ax, dy = ty - ay;
  const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-6, l1 + l2 - 1e-6);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return {
    joint: [ax + l1 * Math.cos(base + bend * a), ay + l1 * Math.sin(base + bend * a)],
    end: [ax + d * Math.cos(base), ay + d * Math.sin(base)],
  };
}
