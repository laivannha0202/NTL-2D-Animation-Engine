// Acting beats used by episode scenes. Each factory returns act(ch, t, t0, t1, state). An act
// may carry `timing` (how it blends in and out) and `events(t0, t1)` (the sounds it makes).
import { kf, clamp, ease, progress, rand } from "../engine/math.js";
import { window01 } from "../engine/anim.js";
import { surprise, laugh, angry, fear, fall, slide, jump, reach } from "../assets/characters/act.js";
import { wings } from "../assets/characters/koko.js";
import * as G from "./gestures.js";

const env = (t, t0, t1, ramp = 0.18) => window01(t, t0, t1 - ramp, ramp, ramp);
const blend = (rest, goal, k) => rest.map((h, i) => h.map((v, j) => v + (goal[i][j] - v) * k));
const hands = (ch, goal, k) => ({ hands: blend(ch.pose.hands, goal, k) });
const made = (act, { timing, events } = {}) => Object.assign(act, timing && { timing }, events && { events });
// Acts that are already timed curves only need a short hand-over.
const SHARP = { rise: 0.12, fall: 0.18, overshoot: 0 };

// Finger height over a remote: lift, strike on the press time, hold, rebound.
const pressKeys = (times) => times.flatMap((p) => [[p - 0.22, 0], [p - 0.1, -17, "outQuad"], [p, 13, "inQuad"], [p + 0.07, 12], [p + 0.15, -3, "outQuad"], [p + 0.23, 0, "inOutSine"]]);
export const pressed = (times, t) => times.some((p) => t >= p - 0.02 && t < p + 0.1);
const stomps = (t0, t1) => Array.from({ length: Math.ceil((t1 - t0) / G.STOMP.period) }, (_, i) => t0 + (i + G.STOMP.hit) * G.STOMP.period).filter((p) => p < t1 - 0.1);
// Uneven press times between two moments: nobody presses on a metronome.
export function presses(from, to, seed = 1) {
  const times = [];
  for (let t = from + 0.35, i = 0; t < to - 0.2; i++, t += 0.55 + rand(seed + i) * 0.45) times.push(Math.round(t * 30) / 30);
  return times;
}
// Contacts of a clap, again slightly uneven.
const clapTimes = (t0, t1) => presses(t0 - 0.1, t1, 7).flatMap((p, i) => [p, p + 0.3 + rand(i + 3) * 0.06]).filter((p) => p < t1 - 0.2).map((p) => Math.round(p * 30) / 30);

// `motion: 3` scenes get the posture and body marks of gestures.js; earlier scenes keep the
// fixed poses they were approved with.
const acting = (state) => state?.motion >= 3;

export const A = {
  surprise: () => made((ch, t, t0, t1, state) => surprise(ch, t, t0, state?.soft), { timing: { rise: 0.2, fall: 0.35, overshoot: 0 } }),
  laugh: () => (ch, t, t0, t1, state) => (acting(state) ? G.laugh(ch, t) : laugh(ch, t)),
  // With `motion: 3` each stomp is heard when the foot lands.
  angry: () => made((ch, t, t0, t1, state) => (acting(state) ? G.angry(ch, t - t0) : angry(ch, t)), {
    events: (t0, t1, actor) => (actor?.motion >= 3 ? stomps(t0, t1).map((p) => [p, "n_thud", { gain: 0.35 }]) : []),
  }),
  fear: () => (ch, t, t0, t1, state) => (acting(state) ? G.fear(ch, t) : fear(ch, t)),
  fall: () => made((ch, t, t0) => fall(ch, t, t0), { timing: SHARP }),
  slide: () => (ch, t, t0, t1) => slide(ch, t, t0, t1 - 0.3),
  jump: (height = 120, air = 0.55) => made((ch, t, t0, t1, state) => jump(t, t0 + 0.2, air, height, state?.soft), { timing: SHARP }),
  // Fixed pose eased in and out.
  pose: (fragment) => () => fragment,
  hands: (goal) => (ch, t, t0, t1) => hands(ch, goal, env(t, t0, t1)),
  cheer: () => (ch, t, t0, t1, state) => {
    const k = env(t, t0, t1), hop = Math.abs(Math.sin((t - t0) * 9));
    if (acting(state)) return G.cheer(ch, t, hop, k);
    if (ch.id === "koko") return { ...wings("up"), lift: 34 * hop * k };
    const [a, b] = ch.pose.hands;
    return { ...hands(ch, [[a[0] * 1.15, a[1] - 130, 10], [b[0] * 1.15, b[1] - 130, 10]], k), lift: 34 * hop * k, sy: 1 + 0.06 * hop * k, sx: 1 - 0.04 * hop * k };
  },
  // Belly rumble: wobble, look down, rub.
  rumble: () => (ch, t, t0, t1, state) => {
    const k = env(t, t0, t1), a = t * 9, { yaw } = state;
    if (acting(state)) return G.rumble(ch, t, k);
    return { hands: [ch.pose.hands[0], reach(yaw, 16 + Math.cos(a) * 30, -116 + Math.sin(a) * 26, 30)], roll: 0.05 * Math.sin(t * 25) * k, tilt: 0.16 * k, look: [0.2, k] };
  },
  sniff: () => (ch, t, t0, t1) => ({ tilt: -0.18 * env(t, t0, t1), lift: 16 * Math.max(0, Math.sin((t - t0) * 7)), sy: 1 + 0.04 * Math.sin((t - t0) * 7), blink: env(t, t0, t1) > 0.6 ? 0.5 : 0 }),
  // Hands together rubbing, one brow up: the idea.
  scheme: () => (ch, t, t0, t1, state) => (acting(state) ? G.scheme(ch, t) : { hands: [[-8 + Math.sin(t * 14) * 9, -92, 80], [10 - Math.sin(t * 14) * 9, -90, 82]], tilt: 0.14, tail: -0.2 }),
  // Both paws to a screen point dx in front of the feet at height y.
  grab: (dx, y, spread = 30) => (ch, t, t0, t1, { yaw }) => hands(ch, [reach(yaw, dx - spread, y, 50), reach(yaw, dx + spread, y, 20)], env(t, t0, t1)),
  // One paw holds the remote, the other strikes it once per entry of `times`.
  press: (times) => {
    if (!Array.isArray(times)) throw new TypeError(`A.press takes a list of press times, got ${times}; presses(from, to) makes one`);
    return made((ch, t, t0, t1, { yaw }) => {
    const side = Math.sin(yaw) >= 0 ? 1 : -1, dip = kf(t, pressKeys(times));
    return { hands: [reach(yaw, side * 30, -98, 44), reach(yaw, side * 46, -122 + dip, 56)], look: [0.6 * side, 0.6], sy: 1 - 0.0025 * Math.max(0, dip), tilt: 0.004 * dip };
    }, { timing: { rise: 0.35, fall: 0.3, overshoot: 0 }, events: () => times.map((p) => [p, "n_click", { gain: 0.7 }]) });
  },
  rub: () => made((ch, t, t0, t1, state) => (acting(state) ? G.rub(ch, t) : { hands: [[-30 + Math.sin(t * 11) * 9, -262, 90], [30 - Math.sin(t * 11) * 9, -262, 90]], blink: 1, sy: 0.92, tilt: 0.06 * Math.sin(t * 6) }), { events: (t0) => [[t0 + 0.2, "n_cloth", { gain: 0.45 }]] }),
  blinks: (...times) => (ch, t) => ({ blink: times.reduce((b, at) => Math.max(b, window01(t, at, at + 0.04, 0.05, 0.08)), 0) }),
  look: (x, y = 0, tilt = 0) => (ch, t, t0, t1) => ({ look: [x, y], tilt: tilt * env(t, t0, t1) }),
  lean: (amount) => (ch, t, t0, t1) => ({ lean: amount * env(t, t0, t1) }),
  // Deep crouch before a dash.
  windup: () => (ch, t, t0, t1) => {
    const k = ease.inOutSine(progress(t, t0, t0 + 0.35));
    return { sy: 1 - 0.22 * k, sx: 1 + 0.13 * k, lean: 0.14 * k, tilt: 0.05 * Math.sin(t * 30) * k };
  },
  puff: () => (ch, t, t0, t1, state) => (acting(state) ? G.puff(ch) : { puff: true, hands: [[-86, -144, 54], [86, -144, 54]] }),
  dizzy: () => (ch, t, t0, t1) => ({ roll: 0.14 * Math.sin((t - t0) * 9) * env(t, t0, t1), tilt: 0.2 * Math.sin((t - t0) * 9 + 1), look: [Math.cos(t * 14), Math.sin(t * 14)] }),
  // Spin on the spot, slowing down.
  spin: (turns = 2) => made((ch, t, t0, t1) => ({ headYaw: 0, roll: Math.PI * 2 * turns * ease.outQuad(progress(t, t0, t1)), lift: 70 * Math.sin(Math.PI * progress(t, t0, t1)) }), { timing: SHARP, events: (t0) => [[t0 + 0.05, "n_whoosh", { gain: 0.5 }]] }),
  shake: () => (ch, t) => ({ roll: 0.09 * Math.sin(t * 40), sx: 1 + 0.03 * Math.sin(t * 40) }),
  wings: (state, lift = 0) => (ch, t) => ({ ...wings(state), lift }),
  // Wings swing smoothly between spread and up, three beats a second.
  flap: () => made((ch, t) => {
    const k = 0.5 + 0.5 * Math.sin(t * Math.PI * 6), a = wings("spread"), b = wings("up");
    return { hands: blend(a.hands, b.hands, k), spread: [1, 1], bend: [6 + 18 * k, 6 + 18 * k], hairs: 1 };
  }, { events: (t0, t1) => presses(t0, t1, 0).length ? Array.from({ length: Math.floor((t1 - t0 - 0.2) * 3) }, (_, i) => [t0 + 0.2 + i / 3, "n_flap", { gain: 0.3 }]) : [] }),
  adjustGlasses: () => made((ch, t, t0, t1) => {
    const push = t0 + (t1 - t0) * 0.65;
    return { ...wings("fold", "adjust"), tilt: 0.08, glasses: kf(t, [[push - 0.14, 0], [push - 0.05, 5], [push, -10, "inQuad"], [push + 0.22, 0, "outQuad"]]) };
  }, { timing: { rise: 0.45, fall: 0.4, overshoot: 0.5 }, events: (t0, t1) => [[t0, "n_cloth", { gain: 0.35 }], [t0 + (t1 - t0) * 0.65, "n_tick", { gain: 0.45 }]] }),
  // Broom strokes held in both wings.
  sweep: () => made((ch, t) => ({ hands: [[-30 + Math.sin(t * 5) * 24, -170, 80], [50 + Math.sin(t * 5) * 24, -130, 80]], spread: [0.2, 0.2], bend: [26, 26], lean: 0.08, look: [0.4, 0.8] }), { events: (t0, t1) => Array.from({ length: Math.floor((t1 - t0) / 1.26) }, (_, i) => [t0 + 0.3 + i * 1.26, "n_cloth", { gain: 0.3 }]) }),
  // Dozing on the feet: eyes shut, head nodding, slow deep breaths.
  sleep: () => (ch, t, t0, t1) => {
    const k = env(t, t0, t1, 0.5), breath = Math.sin((t - t0) * 2.1);
    return { blink: k > 0.6 ? 1 : 0, tilt: 0.19 * k + 0.02 * breath, sy: 1 - 0.035 * k + 0.02 * breath, sx: 1 + 0.02 * k - 0.01 * breath };
  },
  yawn: () => (ch, t, t0, t1, state) => {
    const k = env(t, t0, t1, 0.4);
    if (acting(state)) return G.yawn(ch, t, k);
    return { ...hands(ch, [[-92, -150, 10], [34, -168, 70]], k), tilt: -0.14 * k, sy: 1 + 0.08 * k, blink: k > 0.45 ? 1 : 0 };
  },
  think: () => (ch, t, t0, t1, state) => (acting(state) ? G.think(ch, t) : { ...hands(ch, [ch.pose.hands[0], [50 + Math.sin(t * 12) * 6, -178, 30]], env(t, t0, t1)), tilt: -0.14 }),
  wrench: () => () => ({ hold: "wrench", hands: [[-58, -74, 40], [78, -100, 44]] }),
  point: (dx = 1) => (ch, t, t0, t1, state) => (acting(state) ? G.point(ch, dx, state.yaw) : hands(ch, [ch.pose.hands[0], [138 * dx, -178, 30]], env(t, t0, t1))),
  clap: () => made((ch, t, t0, t1, state) => {
    const nearest = Math.min(...clapTimes(t0, t1).map((p) => Math.abs(t - p)), 0.16), open = Math.sin((nearest / 0.16) * (Math.PI / 2));
    if (acting(state)) return G.clap(ch, t, open, state.yaw);
    return { hands: [[-10 - 30 * open, -132, 80], [10 + 30 * open, -132, 80]], sy: 1 + 0.03 * open };
  }, { events: (t0, t1) => clapTimes(t0, t1).map((p) => [p, "n_clap", { gain: 0.45 }]) }),
  peck: () => (ch, t) => ({ beak: 0.5 + 0.5 * Math.sin(t * 26), tilt: 0.3 + 0.2 * Math.sin(t * 13), lean: 0.25 }),
  chirp: () => (ch, t) => ({ beak: Math.max(0, Math.sin(t * 24)), crest: 1 }),
  mimic: () => (ch, t) => ({ beak: Math.max(0, Math.sin(t * 16)), hands: [[-58, -82, 0], [58, -82, 0]], tilt: 0.25 * Math.sin(t * 8), lift: 10 * Math.abs(Math.sin(t * 8)) }),
  screen: (icon) => () => ({ icon }),
  scan: () => () => ({ scan: true, tilt: 0.08 }),
  // ZIPP's telescopic arm toward the facing side; reach grows with the beat.
  extend: (length = 250) => made((ch, t, t0, t1, { yaw }) => ({ hands: [[-92, -90, 30], reach(yaw, 900, -100, 20)], stretch: [0, length * ease.inOutSine(clamp((t - t0) / 0.9))], antenna: -0.3 }), { timing: { rise: 0.45, fall: 0.4, overshoot: 0 }, events: (t0) => [[t0 + 0.1, "n_servo", { gain: 0.6 }]] }),
  headSpin: (turns = 1) => (ch, t, t0, t1) => ({ headYaw: Math.PI * 2 * turns * ease.inOutSine(progress(t, t0, t1)) }),
  wheel: (rate = 30) => (ch, t) => ({ spin: t * rate, antenna: 0.3 * Math.sin(t * 25) }),
  nibble: () => (ch, t, t0, t1, state) => (acting(state) ? G.nibble(ch, t) : { hands: [[-26, -138, 96], [26, -136, 96]], tilt: 0.08 * Math.sin(t * 8), sy: 1 + 0.03 * Math.sin(t * 16) }),
  hug: () => (ch, t, t0, t1, state) => (acting(state) ? G.hug(ch, t) : { hands: [[30, -130, 112], [-30, -112, 114]], lean: -0.05, tilt: -0.1 + 0.03 * Math.sin(t * 20), puff: false }),
  // The weight comes off: a long breath out, shoulders down, a small smile.
  relief: () => made((ch, t, t0, t1) => G.relief(ch, clamp((t - t0) / Math.min(1.1, t1 - t0))), { events: (t0) => [[t0 + 0.35, "n_cloth", { gain: 0.25 }]] }),
  // Caught out: looks away, one toe draws on the ground.
  shy: () => (ch, t, t0) => G.shy(ch, t - t0),
  // Everything hangs. `depth` 0..1: a small letdown or the end of the world.
  droop: (depth = 1) => (ch) => G.droop(ch, depth),
  // Out of breath, hands on the knees; calms down over the act.
  pant: () => (ch, t, t0, t1) => G.pant(ch, t, progress(t, t0, t1)),
  // Lean into something `side` 1 screen-right, -1 left and shove, or with `pull` heave it back.
  push: (side = 1, { pull = false, rate = 1.1 } = {}) => made((ch, t, t0, t1, state) => G.push(ch, t - t0, side, pull, rate, state.yaw), { events: (t0, t1) => Array.from({ length: Math.floor((t1 - t0) * rate) }, (_, i) => [t0 + (i + 0.5) / rate, "n_step_soft", { gain: 0.25 }]) }),
  // Down on the ground, legs out in front.
  sit: () => made((ch, t) => G.sit(ch, t), { timing: { rise: 0.38, fall: 0.42, overshoot: 0.3 }, events: (t0) => [[t0 + 0.3, "n_thud", { gain: 0.3 }]] }),
  // On the tips of the toes: low, wide-armed, bobbing with care. Lay it over a slow walk.
  sneak: () => (ch, t, t0, t1) => {
    const bob = Math.abs(Math.sin((t - t0) * 5.2)), [a, b] = ch.pose.hands, up = ch.height * 0.5;
    return { hands: [[a[0] * 0.8, a[1] - up - 10 * bob, 46], [b[0] * 0.8, b[1] - up - 10 * (1 - bob), 46]], sy: 0.93 + 0.05 * bob, sx: 1.03 - 0.02 * bob, lean: 0.1, tilt: 0.05 * Math.sin((t - t0) * 2.6) };
  },
  // Down low, weight on both feet, ready for anything.
  crouch: (depth = 1) => () => ({ sy: 1 - 0.16 * depth, sx: 1 + 0.08 * depth, lean: 0.1 * depth, crouch: depth }),
  // Swing back, throw: the hands pass the shoulder `at` (0..1 of the act), where a prop lets go.
  toss: (side = 1, at = 0.45) => made((ch, t, t0, t1) => {
    const p = progress(t, t0, t1), back = kf(p, [[0, 0], [at * 0.7, 1, "outQuad"], [at, -0.6, "inQuad"], [Math.min(1, at + 0.2), -1, "outQuad"], [1, 0]]), [, y] = ch.pose.hands[0], reach = ch.height * 0.9;
    return { hands: [-1, 1].map((i) => [i * 26 - side * reach * 0.7 * back, y - ch.height * (0.55 + 0.35 * Math.max(0, back)), 70 - 30 * Math.max(0, back)]), lean: -0.12 * back, sy: 1 - 0.07 * Math.max(0, back), headYaw: 0 };
  }, { timing: { rise: 0.12, fall: 0.25, overshoot: 0 }, events: (t0, t1) => [[t0 + (t1 - t0) * at, "n_whoosh", { gain: 0.45 }]] }),
  // Both hands up to meet something, then the weight of it sinks the body at `at` (0..1).
  catch: (at = 0.5) => made((ch, t, t0, t1) => {
    const since = t - (t0 + (t1 - t0) * at), give = since > 0 ? Math.exp(-5 * since) * Math.cos(since * 13) : 0, y = ch.pose.hands[0][1] - ch.height * (since > 0 ? 0.35 : 0.8);
    return { hands: [[-34, y + 26 * give, 84], [34, y + 26 * give, 84]], sy: 1 - 0.13 * give, sx: 1 + 0.07 * give, look: [0, since > 0 ? 0.4 : -0.6] };
  }, { timing: { rise: 0.2, fall: 0.3, overshoot: 0 }, events: (t0, t1) => [[t0 + (t1 - t0) * at, "n_cloth", { gain: 0.45 }]] }),
  // The feet go, the arms wheel, and it holds: a slip that ends well.
  slip: () => made((ch, t, t0, t1) => {
    const p = progress(t, t0, t1), k = Math.sin(Math.PI * Math.min(1, p * 1.15)) * (1 - 0.3 * p), a = (t - t0) * 15, [x, y] = [ch.pose.hands[1][0], ch.pose.hands[1][1] - ch.height * 0.6];
    return { roll: -0.2 * k * Math.cos(a * 0.45), lean: -0.1 * k, hands: [[-x - 14, y + 34 * Math.sin(a), 24], [x + 14, y - 34 * Math.sin(a), 24]], sy: 1 - 0.05 * k, tilt: 0.12 * k * Math.sin(a * 0.5) };
  }, { timing: { rise: 0.12, fall: 0.3, overshoot: 0 }, events: (t0) => [[t0, "n_skid", { gain: 0.35 }]] }),
  tail: (swing, curl = 0) => (ch, t, t0, t1) => ({ tail: swing * env(t, t0, t1), tailCurl: curl * env(t, t0, t1) }),
};
