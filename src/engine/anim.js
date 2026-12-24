// Series-independent animation helpers. All pure functions of time.
import { clamp, ease, kf, lerp, progress, rand } from "./math.js";

export const smooth = (p) => p * p * (3 - 2 * p);

// Value of the last key at or before t (expressions, flags).
export function step(t, keys) {
  let value = keys[0][1];
  for (const [at, v] of keys) {
    if (at > t) break;
    value = v;
  }
  return value;
}

// Position along x keyframes plus distance travelled and signed speed, for gait cycles.
export function travel(t, keys) {
  const x = kf(t, keys);
  let distance = 0;
  for (let i = 1; i < keys.length; i++) {
    if (t >= keys[i][0]) distance += Math.abs(keys[i][1] - keys[i - 1][1]);
    else {
      if (t > keys[i - 1][0]) distance += Math.abs(x - keys[i - 1][1]);
      break;
    }
  }
  return { x, distance, speed: (kf(t + 0.02, keys) - kf(t - 0.02, keys)) / 0.04 };
}

/**
 * Two feet of a walk or run cycle. `distance` is ground covered in the character's local
 * units. A planted foot moves backwards exactly as fast as the body moves forwards, so
 * feet never slide.
 */
export function gait(distance, stride, lift) {
  return [0, 0.5].map((offset) => {
    const u = (((distance / stride + offset) % 1) + 1) % 1;
    if (u < 0.5) return { forward: stride * (0.25 - u), up: 0, planted: true };
    const s = (u - 0.5) * 2;
    return { forward: stride * (smooth(s) * 0.5 - 0.25), up: lift * Math.sin(Math.PI * s), planted: false };
  });
}

// Times at which a foot lands while moving along `keys` between t0 and t1: the same
// distance the gait uses, so steps are heard exactly when they are seen.
export function footsteps(keys, stride, t0, t1) {
  const times = [];
  let last = Math.floor(travel(t0, keys).distance / (stride / 2));
  for (let t = t0; t <= t1; t += 1 / 120) {
    const now = Math.floor(travel(t, keys).distance / (stride / 2));
    if (now !== last) times.push(Math.round(t * 1000) / 1000);
    last = now;
  }
  return times;
}

// 1 = eyelids shut. Irregular but deterministic, one blink every 2–4 s.
export function blinking(t, seed = 0) {
  const slot = Math.floor((t + seed * 1.37) / 3);
  const local = t + seed * 1.37 - slot * 3 - 0.4 - rand(slot + seed * 17) * 2;
  return local < 0 || local > 0.16 ? 0 : 1 - Math.abs(local - 0.08) / 0.08;
}

// Damped oscillation starting at t0: follow-through after a hit or stop.
export function ring(t, t0, frequency = 3, decay = 4) {
  const d = t - t0;
  return d < 0 ? 0 : Math.exp(-decay * d) * Math.sin(d * frequency * Math.PI * 2);
}

// 0→1 over [t0, t0+rise], 1 until t1, back to 0 over `fall`.
export function window01(t, t0, t1, rise = 0.2, fall = 0.2) {
  return ease.inOutSine(progress(t, t0, t0 + rise)) * (1 - ease.inOutSine(progress(t, t1, t1 + fall)));
}

/**
 * Camera with hard cuts between shots and an eased move inside each shot.
 * shots: [{ t, x, y, zoom, to?: {x,y,zoom}, hold?: seconds to finish the move, v?: {x,w} }]
 */
export function shotCamera(shots, duration) {
  const at = (t) => {
    let i = shots.length - 1;
    while (i > 0 && shots[i].t > t) i--;
    const shot = shots[i];
    const end = shot.hold ? shot.t + shot.hold : (shots[i + 1]?.t ?? duration);
    return { shot, p: smooth(clamp((t - shot.t) / Math.max(end - shot.t, 0.001))) };
  };
  return {
    cuts: shots.slice(1).map((s) => s.t),
    camera(t) {
      const { shot, p } = at(t);
      const to = { ...shot, ...shot.to };
      return { x: lerp(shot.x, to.x, p), y: lerp(shot.y, to.y, p), zoom: lerp(shot.zoom, to.zoom, p) };
    },
    vertical(t) {
      const { shot, p } = at(t);
      const v = shot.v ?? { x: shot.x, w: 1920 / shot.zoom };
      return { x: lerp(v.x, v.to ?? v.x, p), w: v.w };
    },
  };
}
