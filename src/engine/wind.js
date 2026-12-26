// One wind for everything: plants, cloth, hair, drifting leaves and what is heard of it all read
// the same gusts, which travel across the scene from left to right.
import { rand } from "./math.js";

const EVERY = 3.4, SPEED = 700; // seconds between gusts, world px a second
const swell = (p) => (p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p) ** 2);

/** Gusts that begin between two times: [{ t, power }], as they pass x = 960. */
export function gusts(from, to) {
  const out = [];
  for (let n = Math.floor(from / EVERY) - 1; n * EVERY <= to; n++) {
    const t = (n + 0.25 + 0.5 * rand(n + 211)) * EVERY;
    if (t >= from && t < to) out.push({ t, power: 0.5 + 0.5 * rand(n + 97) });
  }
  return out;
}
/** Push of the wind at x, about 0.2 when calm and up to 1.4 in a gust; plants also rock in it. */
export function wind(t, x = 960, strength = 1) {
  const at = t - (x - 960) / SPEED;
  let push = 0.22 + 0.16 * Math.sin(at * 1.3) + 0.08 * Math.sin(at * 3.1 + 1);
  for (const g of gusts(at - 2, at + 0.01)) push += g.power * swell((at - g.t) / 2);
  return push * strength;
}
