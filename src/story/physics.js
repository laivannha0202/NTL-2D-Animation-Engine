// A thing let go of: it flies, bounces, slides or rolls and comes to rest. Worked out once at a
// fixed step from its start and then only read, so any frame can be asked for in any order.
const STEP = 1 / 240, GRAVITY = 2600;

/**
 * `from` [x, y, rot] and `v` [x, y, turn] per second at the start, `floor` the height its lowest
 * point rests at, `box` [w, h] about its origin at the bottom middle, `bounce` 0..1, `friction`
 * px/s² of slowing on the floor, `roll`: it rolls on radius h/2 instead of sliding, `flat`: turns
 * to the nearest side as it settles. Returns { at(t), impacts: [{ t, speed }], rest }.
 */
export function letGo({ from, v = [0, 0, 0], floor, box: [w, h], bounce = 0.3, friction = 900, roll = false, flat = true, gravity = GRAVITY, limit = 6 }) {
  let [x, y, rot = 0] = from, [vx, vy, spin = 0] = v;
  const frames = [[x, y, rot]], impacts = [];
  // Distance from the origin down to the lowest corner when turned by `a`.
  const reach = (a) => (roll ? 0 : Math.max(...[[-w / 2, 0], [w / 2, 0], [w / 2, -h], [-w / 2, -h]].map(([px, py]) => px * Math.sin(a) + py * Math.cos(a))));
  let still = 0;
  for (let n = 1; n * STEP <= limit; n++) {
    vy += gravity * STEP;
    x += vx * STEP; y += vy * STEP; rot += spin * STEP;
    const low = y + reach(rot) - floor;
    if (low >= 0) {
      y -= low;
      if (vy > 60) impacts.push({ t: n * STEP, speed: vy });
      vy = vy > 90 ? -vy * bounce : 0;
      const slow = friction * STEP;
      vx = Math.abs(vx) <= slow ? 0 : vx - Math.sign(vx) * slow;
      if (roll) spin = vx / (h / 2);
      else if (flat) {
        // A flat thing comes to rest on its broad side, a boxy one on any.
        const step = w > h * 1.6 ? Math.PI : Math.PI / 2, side = Math.round(rot / step) * step;
        spin += ((side - rot) * 260 - spin * 22) * STEP;
      } else spin *= 1 - 6 * STEP;
    }
    frames.push([x, y, rot]);
    still = low >= 0 && Math.abs(vx) < 4 && Math.abs(vy) < 4 && Math.abs(spin) < 0.05 ? still + 1 : 0;
    if (still > 12) break;
  }
  const last = frames.length - 1;
  return {
    impacts, rest: last * STEP,
    at(t) {
      const n = Math.min(Math.max(t / STEP, 0), last), i = Math.floor(n), a = frames[i], b = frames[Math.min(i + 1, last)];
      return a.map((value, j) => value + (b[j] - value) * (n - i));
    },
  };
}
