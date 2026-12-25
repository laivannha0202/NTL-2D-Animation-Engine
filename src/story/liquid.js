// Drink in cups, jugs and bowls. A level only ever changes during a named cause (a pour, a sip),
// runs smoothly, and the surface stays level while the vessel tilts, rocking when it is moved.
import { clamp, ease, lerp } from "../engine/math.js";

/**
 * liquid(start, [[t0, t1, level, cause], ...]) → { at(t), changes, slosh(t) }.
 * `slosh` is the tilt of the surface (radians) just after something disturbed it.
 */
export function liquid(start, changes = [], shakes = []) {
  const list = changes.map(([t0, t1, level, cause], i) => ({ t0, t1, from: i ? changes[i - 1][2] : start, to: level, cause }));
  return {
    changes: list,
    at(t) {
      const now = list.findLast((c) => t >= c.t0);
      return now ? lerp(now.from, now.to, ease.inOutSine(clamp((t - now.t0) / (now.t1 - now.t0)))) : start;
    },
    slosh(t) {
      let tilt = 0;
      for (const [at, amount] of [...list.map((c) => [c.t1, 0.09]), ...shakes]) {
        const d = t - at;
        if (d >= 0 && d < 1.2) tilt += amount * Math.exp(-4.2 * d) * Math.sin(d * 19);
      }
      return tilt;
    },
  };
}

/** Fill the vessel traced by `trace` up to `y`, inside a frame turned by `rot`. */
export function pool(c, trace, y, { rot = 0, slosh = 0, color, light, width = 200 }) {
  c.save();
  c.beginPath(); trace(c); c.clip();
  c.translate(0, y); c.rotate(-rot * 0.85 + slosh);
  c.fillStyle = color; c.fillRect(-width, 0, width * 2, width * 2);
  if (light) { c.fillStyle = light; c.fillRect(-width, 0, width * 2, 5); }
  c.restore();
}

/**
 * How far a stream has got: it falls from the lip, runs, and its tail falls away; then one
 * last drop. Returns { top, bottom } in 0 (lip) .. 1 (surface), or null.
 */
export function streamSpan(t, t0, t1, fall = 0.09) {
  if (t < t0 || t > t1 + fall) return null;
  return { top: clamp((t - t1) / fall), bottom: clamp((t - t0) / fall) };
}
