// Props, poses and the shared layout of TAP-03. Everything is a pure function of t.
import { clamp, kf, lerp, rand, TAU } from "../../src/engine/math.js";
import { box } from "../../src/assets/environments/kit.js";
import { sleepBubble } from "../../src/assets/props/effects.js";
import { project } from "../../src/engine/projection.js";
import { recorder } from "../tap-02/recorded.js";
import { armsOver, shotsFrom } from "../tap-02/stage.js";
import { FLOOR, SCENES, SEAT, SOFA, timeline } from "./storyboard.js";

export { armsOver, clamp, FLOOR, kf, lerp, SEAT, SOFA };
export const FLOAT = 532; // BRUNO's height while the bubble carries him: low above the sofa
export const STACK = 1440, BOOK = 24, BOOKS = 9;

export const shotsOf = (id) => shotsFrom(timeline, id);
export const durationOf = (id) => Math.round(SCENES.find((s) => s.id === id).shots.reduce((sum, s) => sum + s.dur, 0) * 1000) / 1000;

// Acts. A constant or time-driven pose fragment; the director eases it in and out.
export const pose = (make) => (ch, t, t0, t1, state) => make(t, state);

// --- The sleeper and his bubble --------------------------------------------------------
export const SNORE = 2.6; // seconds per breath: in for 1.1, out for the rest
/** 0 right after breathing in, 1 at the end of the breath out. */
export const breath = (t) => {
  const p = (((t % SNORE) + SNORE) % SNORE) / SNORE;
  return p < 0.42 ? 0.5 + 0.5 * Math.cos((p / 0.42) * Math.PI) : 0.5 - 0.5 * Math.cos(((p - 0.42) / 0.58) * Math.PI);
};
/** Snore cues for every breath in [from, to). */
export const snores = (from, to, gain = 0.5, breathe = 0) => {
  const out = [];
  for (let k = Math.ceil((from + breathe) / SNORE); k * SNORE - breathe < to; k++) out.push([k * SNORE - breathe, "bruno_snore", { gain }]);
  return out;
};
const SEATED = { feet: [[-60, -20, 72], [60, -20, 72]], lift: -58 };
export const seated = pose(() => SEATED);
/** Asleep on the seat; `breathe` shifts the breath, to go on from the scene before. */
export const asleep = (breathe = 0) => pose((time, state, t = time + breathe) => ({ ...SEATED, blink: 1, tilt: 0.17 - 0.05 * breath(t), hands: [[-104, -66, 40], [104, -66, 40]], sy: 1.03 - 0.05 * breath(t), sx: 0.985 + 0.025 * breath(t) }));
// Hanging under the bubble: arms and legs dangle and sway.
export const dangling = pose((t) => ({ ...SEATED, feet: [[-54, -14 + 5 * Math.sin(t * 2.1), 34], [54, -14 + 5 * Math.sin(t * 2.1 + 1.4), 34]], blink: 1, tilt: 0.1 + 0.05 * Math.sin(t * 1.7), roll: 0.05 * Math.sin(t * 1.9), hands: [[-112, -78 + 6 * Math.sin(t * 2), 20], [112, -78 + 6 * Math.sin(t * 2 + 1), 20]] }));
/** BRUNO as he sleeps on the sofa. `gait: "none"`: he is carried, he never walks here. */
export const sleeper = ({ breathe, ...o } = {}) => ({ who: "bruno", gait: "none", support: "sleeping", x: SOFA, y: SEAT, z: 860, yaw: 0.45, face: "normal", ...o, acts: [[-1, 99, asleep(breathe)], ...(o.acts ?? [])] });

/** Screen point at the tip of BRUNO's nose, whatever his head does. */
export function nose(s) {
  const { lift = 0, tilt = 0, sy = 1, headYaw = 0, roll = 0 } = s.pose, dx = Math.sin(s.yaw + headYaw) * 112, dy = -59;
  const x = dx * Math.cos(tilt) - dy * Math.sin(tilt), y = -188 + dx * Math.sin(tilt) + dy * Math.cos(tilt);
  return [s.x + (x - y * Math.sin(roll) * 0.6) * s.scale, s.y + (y * sy - lift) * s.scale];
}
/** Where a bubble of radius r hangs on that nose: small ones ahead of it, huge ones above. */
export const bubbleAt = (s, r) => {
  const [x, y] = nose(s), up = 0.15 + 0.4 * clamp((r - 60) / 120), far = r * s.scale;
  return [x + far * Math.cos(up), y - far * Math.sin(up)];
};
/** A place in the air over the floor, X across and `y` high at the front, `Z` px farther back. */
export const over = ([x, y], Z = 0) => { const s = project(x, Z, 0, y); return [s.x, s.y]; };
export const drawTiny = sleepBubble;
export const drawBubble = (c, s, r, t) => sleepBubble(c, ...bubbleAt(s, r), r, t);
/** Radius of a bubble whose full size is `size`, breathing in and out. */
export const swell = (size, t, depth = 0.45) => size * (1 - depth + depth * breath(t));

// The film flying apart: droplets and a few arcs, for half a second from t0.
export function popped(c, x, y, r, t, t0) {
  const p = (t - t0) / 0.5;
  if (p < 0 || p > 1) return;
  c.save(); c.globalAlpha = 1 - p * p; c.strokeStyle = "#6fa8d0"; c.fillStyle = "#8fd3f4"; c.lineCap = "round"; c.lineWidth = Math.max(2, r * 0.05);
  const n = r > 60 ? 18 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(i) * 0.3, d = r * (0.95 + (0.35 + 0.5 * rand(i + 4)) * Math.sqrt(p)), l = r * 0.14 * (1 - p);
    if (i % 2) { c.beginPath(); c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); c.lineTo(x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l)); c.stroke(); }
    else { c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d + 90 * p * p * (r / 190), Math.max(2, r * 0.045), 0, TAU); c.fill(); }
  }
  c.restore();
}

// --- The stack of books ----------------------------------------------------------------
const COLORS = ["#9b83c9", "#5aa99b", "#e58a6d", "#f3c969", "#8dbb6c"];
/** Sideways shift of book i when the stack leans by `lean` (-1..1). */
const shift = (i, lean) => lean * i * i * 1.15;
/** Top of the leaning stack: where PIPO stands. */
export const stackTop = (lean = 0) => [STACK + shift(BOOKS - 1, lean), BOOK * BOOKS];
/** Where each book lies after the fall. */
const RESTING = [[1440, 902, 0], [1395, 906, 0.05], [1500, 912, -0.06], [1345, 930, 0.12], [1560, 938, -0.1], [1450, 944, 0.04], [1300, 952, -0.08], [1610, 916, 0.09], [1520, 960, 0.02]];
export const landing = (i) => 0.22 + i * 0.045; // seconds book i needs to reach the floor
/** Place of book i, `fall` seconds after the stack gave way (negative: still standing). */
function bookAt(i, lean, fall) {
  const x0 = STACK + shift(i, lean) + ((i * 5) % 3) * 5 - 5, y0 = FLOOR - BOOK * i, time = landing(i), p = clamp(fall / time), [rx, ry, rot] = RESTING[i];
  // One small bounce after landing.
  const b = clamp((fall - time) / 0.22), hop = b > 0 && b < 1 ? Math.sin(b * Math.PI) * (6 + i * 2) : 0;
  return [lerp(x0, rx, p), lerp(y0, ry, p * p) - Math.sin(p * Math.PI) * 10 * i - hop, lerp(lean * i * 0.03, rot + (p < 1 ? (rand(i) - 0.5) * 3 * Math.sin(p * Math.PI) : 0), Math.min(1, p * 3))];
}
/**
 * The nine books as tracked props: `lean(t)` of the stack, and the moment `crash` it gives way
 * (none: it stands; -9: it fell long ago).
 */
export const books = (lean = () => 0, crash = Infinity) => Object.fromEntries(Array.from({ length: BOOKS }, (_, i) => {
  const w = 112 - (i % 3) * 8;
  return [`book${i + 1}`, {
    draw(c, s) {
      c.save(); c.translate(s.x, s.y); c.rotate(s.rot);
      box(c, -w / 2, -BOOK, w, BOOK, COLORS[i % COLORS.length], { r: 5 });
      box(c, w / 2 - 14, -BOOK + 5, 10, BOOK - 10, "#fff3dc", { r: 2, line: 2, shade: false });
      c.restore();
    },
    z: 870 + i * 0.1, box: [w, BOOK], hull: [[-w / 2, 0], [w / 2, 0], [w / 2, -BOOK], [-w / 2, -BOOK]], weight: 0.3, material: "paper", floor: FLOOR,
    path: [{ t: 0, at: (t) => bookAt(i, t < crash ? lean(t) : lean(crash - 1e-6), t - crash) }],
    // Nine books, one crash: `tumble` below makes its sounds.
    ...(crash > 0 && crash < Infinity && { hits: [{ t: crash + landing(i), group: "crash" }] }),
  }];
}));
/**
 * The crash of the books: one sound for every two landings, falls and knocks in turn and softer
 * as they go, midway between the two so that neither is a frame away from what is heard.
 */
export const tumble = (crash) => [["fall", 1.1], ["tap", 0.85], ["fall", 0.8], ["tap", 0.7], ["fall", 0.6]].map(([sound, gain], n) => [crash + (landing(n * 2) + landing(Math.min(n * 2 + 1, BOOKS - 1))) / 2, sound, gain, undefined, { on: `book${n * 2 + 1}`, contact: "crash", layered: true }]);
/** The leaning stack as something to hold on to: hands on its two edges, `h` px up. */
export const stackEdges = (lean, helpers) => ({
  edges: { guide: true, z: 0, box: [112, BOOK * BOOKS], path: [{ t: 0, at: (t) => [STACK + lean(t) * 30, FLOOR, 0] }], helpers },
});

/** BRUNO's bubble: on his nose, `radius(t)` large (0: none). It shows over everybody. */
export const bubble = (radius, { allow = [], who = "bruno" } = {}) => ({
  bubble: {
    draw: (c, s) => { const r = radius(s.t); if (r > 0) sleepBubble(c, s.x, s.y, r, s.t); },
    z: 960, box: [120, 120], weight: 0, material: "film", allow, important: true,
    path: [{ t: 0, by: who, hands: [], hold: (s, t) => [...bubbleAt(s, Math.max(radius(t), 1)), 0] }],
  },
});
/** BRUNO's dangling foot, for whoever pulls him along by it. */
export const leg = (at, helpers) => ({ leg: { guide: true, z: 0, box: [40, 40], path: [{ t: 0, at: (t) => [...at(t), 0] }], helpers } });
/** How far the seat of the sofa gives under him: `sag(t)` px, a little with each breath. */
export const seat = (depth = () => 13) => ({ look: "indoorDaylight", state: (t) => ({ sag: [SOFA - 660, depth(t) + 2 * breath(t)] }) });

// --- Friends ---------------------------------------------------------------------------
/** Paw to the lips. `side` 1 is the screen-right paw in front view. */
export const shh = (side = 1) => pose(() => ({ contacts: side > 0 ? [null, { mark: "mouth", off: [2, 4, 8] }] : [{ mark: "mouth", off: [2, 4, 8] }, null], tilt: 0.08 }));
/**
 * Both hands toward screen points [[x, y], [x, y]] given by `at(t)`; ZIPP's arms telescope there.
 * Where they must really touch, a prop's `helpers` finish the reach.
 */
export const holdAt = (at, stretch = 0) => pose((t, { x, y, yaw, scale }) => ({
  hands: at(t).map(([px, py]) => [(px - x) / scale / Math.max(0.4, Math.cos(yaw)) - 60 * Math.tan(yaw) * 0.6, (py - y) / scale, 60 * 0.6]),
  ...(stretch && { stretch: [stretch, stretch] }),
}));
export const stop = pose((t) => ({ hands: [[-60, -170, 90], [60, -176 + 5 * Math.sin(t * 18), 90]], lean: 0.06 }));
export const no = pose((t) => ({ headYaw: 0.42 * Math.sin(t * 15), hands: [[-76, -190 + 8 * Math.sin(t * 15), 60], [76, -190 - 8 * Math.sin(t * 15), 60]] }));
// Every muscle tight, waiting for the worst.
export const cringe = pose((t) => ({ blink: 1, sy: 0.94, sx: 1.035, tilt: 0.02 * Math.sin(t * 38), ears: 0.9, hands: [[-54, -150, 60], [54, -150, 60]] }));
export const phew = pose(() => ({ sy: 0.94, sx: 1.03, tilt: 0.12, ears: 0.5 }));
export const heave = pose((t) => ({ lean: -0.13 - 0.03 * Math.sin(t * 9), tilt: 0.03 * Math.sin(t * 27) }));
export const shove = pose((t) => ({ lean: 0.24, hands: [[-24, -128, 74], [34, -128, 74]], tilt: 0.02 * Math.sin(t * 21) }));
// On tiptoe past somebody asleep.
export const tiptoe = pose((t) => ({ hands: [[-46, -168 - 8 * Math.sin(t * 5), 46], [46, -168 + 8 * Math.sin(t * 5), 46]], sy: 0.95 + 0.03 * Math.abs(Math.sin(t * 5)), lean: 0.08, ears: 0.35 }));
export const nap = (tilt, lift = 0) => pose((t) => ({ blink: 1, tilt: tilt + 0.02 * Math.sin(t * 2.2), lift, sy: 0.97 + 0.02 * Math.sin(t * 2.2), ears: 0.7, ...(lift && { feet: [[-34, -18, 60], [34, -18, 60]], hands: [[-30, -70, 60], [30, -70, 60]] }) }));

// --- Sound -----------------------------------------------------------------------------
// The CC0 recordings of TAP-02 (src/assets/audio/licenses.json); the room itself is `ambience`.
const foley = recorder({
  folder: "tap-02",
  single: ["wings"],
  takes: { step: 6, pop: 1, wings: 2, fall: 2, cloth: 2, swish: 3, tap: 3 },
  trim: { wings: 2.5, cloth: 0.75, fall: 1.4, tap: 1.25 },
  real: { n_step: ["step", 0.6], n_step_soft: ["step", 0.3], n_thud: ["fall", 0.7], n_cloth: ["cloth", 0.35], n_whoosh: ["swish", 0.6], n_takeoff: ["wings", 0.3] },
  beds: Object.fromEntries(SCENES.map((s) => [s.id, ["none", 0]])),
  seconds: { step1: 0.314, step2: 0.259, step3: 0.278, step4: 0.266, step5: 0.277, step6: 0.289, pop1: 0.254, wings1: 1.053, wings2: 0.982, fall1: 0.773, fall2: 0.574, cloth1: 0.558, cloth2: 0.448, swish1: 0.47, swish2: 0.44, swish3: 0.44, tap1: 0.172, tap2: 0.222, tap3: 0.155 },
});
export function recorded(built, extra) {
  const out = foley(built, extra);
  return { ...out, music: out.music.filter(([, name]) => name !== "tap-02/none.flac") };
}
