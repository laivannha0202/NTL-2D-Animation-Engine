// Shots by name: `shot("closeUp", 3.2, { on: "koko", x: 700, y: 640 })` gives an entry for
// `scene({ shots })` with a size, a move and a portrait framing of its own. Every size and move
// exists to tell the audience something; the comment says what.
const SIZES = {
  establishing: { zoom: 1, w: 1180 }, // where we are
  wide: { zoom: 1.2, w: 1000 }, // who is where
  medium: { zoom: 1.5, w: 800 }, // what somebody does
  overShoulder: { zoom: 1.7, w: 700 }, // what somebody looks at, past the other one
  closeUp: { zoom: 1.95, w: 620 }, // what somebody feels
  reaction: { zoom: 1.95, w: 600 }, // how it landed: cut here right after the event
  insert: { zoom: 2.5, w: 440 }, // the thing that matters, large
  extremeCloseUp: { zoom: 3, w: 380 }, // one detail; seldom
};
// Moves change one thing over the shot: { d: how much }.
const MOVES = {
  hold: () => ({}),
  pan: ({ dx = 200 }, s) => ({ to: { x: s.x + dx }, v: { to: { x: s.v.x + dx } } }), // the world is wider than the frame
  tilt: ({ dy = -160 }, s) => ({ to: { y: s.y + dy }, v: { to: { y: s.v.y + dy } } }), // it is taller too
  dolly: ({ dx = 120, k = 1.12 }, s) => ({ to: { x: s.x + dx, zoom: s.zoom * k }, v: { to: { x: s.v.x + dx, w: s.v.w / k } } }), // walk up beside it
  pushIn: ({ k = 1.18 }, s) => ({ to: { zoom: s.zoom * k }, v: { to: { w: s.v.w / k } } }), // a thought grows
  pullOut: ({ k = 1.25 }, s) => ({ to: { zoom: s.zoom / k }, v: { to: { w: s.v.w * k } } }), // alone, or surrounded
  reveal: ({ dx = 260, k = 1.15 }, s) => ({ to: { x: s.x + dx, zoom: s.zoom / k }, v: { to: { x: s.v.x + dx, w: s.v.w * k } } }), // what was outside the frame all along
  track: ({ follow }) => ({ follow, v: { follow } }), // go along with somebody
};
export const SHOT_SIZES = Object.keys(SIZES), SHOT_MOVES = Object.keys(MOVES);

/**
 * `on`: who or what must stay in view (a name or a list). `x`, `y`: the middle of the frame,
 * `vx`, `vy` where the portrait frame differs. `move`: a name, or [name, options].
 */
export function shot(size, t, { on = [], x = 960, y = 640, vx = x, vy = y, move = "hold", zoom, w } = {}) {
  if (!SIZES[size]) throw new Error(`unknown shot "${size}" (${SHOT_SIZES.join(", ")})`);
  const [name, options = {}] = Array.isArray(move) ? move : [move];
  if (!MOVES[name]) throw new Error(`unknown camera move "${name}" (${SHOT_MOVES.join(", ")})`);
  const see = [on].flat(), base = { t, x, y, zoom: zoom ?? SIZES[size].zoom, see, v: { x: vx, y: vy, w: w ?? SIZES[size].w } };
  const { v, ...rest } = MOVES[name]({ follow: see, ...options }, base);
  return { ...base, ...rest, v: { ...base.v, ...v } };
}

/**
 * A camera with weight, for shots with `follow` and `rig: { dead, lead, damp, speed }`. It rests
 * while the subject stays within `dead` px of the middle, then catches up on a critically damped
 * spring (`damp` seconds), looks `lead` px ahead of where the subject goes and never exceeds
 * `speed` px/s. `read(t)` → { x, lead, width }. Simulated once at a fixed step, then only read.
 */
export function bakeFollow(read, from, to, { dead = 40, lead = 0, damp = 0.45, speed = 900, portrait = false } = {}) {
  const STEP = 1 / 60, count = Math.max(2, Math.ceil((to - from) / STEP) + 1), out = new Float64Array(count * 2), quiet = portrait ? dead * 0.6 : dead, ahead = portrait ? lead * 0.5 : lead;
  const first = read(from), rate = 2 / damp;
  let x = first.x, v = 0, width = first.width, side = 0, before = first.x, goal = first.x;
  for (let n = 0; n < count; n++) {
    const now = read(Math.min(from + n * STEP, to - 0.001)), pace = (now.x - before) / STEP;
    before = now.x;
    side += ((Math.abs(pace) > 40 ? Math.sign(pace) : 0) - side) * (STEP / 0.5);
    const want = now.x + side * ahead, off = want - goal;
    if (Math.abs(off) > quiet) goal = want - Math.sign(off) * quiet;
    v += (rate * rate * (goal - x) - 2 * rate * v) * STEP;
    v = Math.min(speed, Math.max(-speed, v));
    x += v * STEP;
    width += (now.width - width) * (STEP / 0.6);
    out[n * 2] = x; out[n * 2 + 1] = width;
  }
  return (t) => {
    const p = Math.min(count - 1.001, Math.max(0, (t - from) / STEP)), i = Math.floor(p), k = p - i, at = (j) => out[i * 2 + j] + (out[i * 2 + 2 + j] - out[i * 2 + j]) * k;
    return { x: at(0), width: at(1) };
  };
}

/** Background blur over time for a rack focus: `focus: rack([[0, 0], [2, 7]])` → { back: px }. */
export const rack = (keys) => (t) => {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= t) i++;
  const [t0, from] = keys[i], next = keys[i + 1];
  // The pull itself takes 0.4 s, ending on the key.
  const p = next ? Math.min(1, Math.max(0, (t - next[0] + 0.4) / 0.4)) : 0, k = p * p * (3 - 2 * p);
  return { back: next && t > t0 ? from + (next[1] - from) * k : from };
};
