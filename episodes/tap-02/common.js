// Props, poses and the shared layout of TAP-02. Everything is a pure function of t.
import { clamp, kf, lerp } from "../../src/engine/math.js";
import { box, disc, line, shape, EDGE, WOOD } from "../../src/assets/environments/kit.js";
import { fork, plate } from "../../src/assets/props/story.js";
import { liquid, pool, streamSpan } from "../../src/story/liquid.js";
import { recorder } from "../../src/story/recorded.js";
import { armsOver, shotsFrom } from "./stage.js";
import { SCENES, timeline } from "./storyboard.js";

export { armsOver, clamp, fork, kf, lerp, liquid };
export const TOP = 844; // table top: low enough for TORO to reach the lid
export const JUG = 950; // where the jug stands
export const FRONT = 902, BACK = 868; // TORO and PIPO in front of the table, BRUNO behind it
export const CUPS = [1018, 1080], PLATE = 1140;
export const CUP_SCALE = 1.2; // large enough to read on a phone
export const CUP_TORO = 880; // where TORO puts his cup down

export const shotsOf = (id) => shotsFrom(timeline, id);
export const durationOf = (id) => Math.round(SCENES.find((s) => s.id === id).shots.reduce((sum, s) => sum + s.dur, 0) * 1000) / 1000;

export function table(c) {
  for (const x of [842, 1170]) box(c, x, TOP + 14, 22, 44, WOOD, { r: 5 });
  box(c, 824, TOP, 386, 20, WOOD, { r: 9 });
}

// The screw lid, centred on its bottom edge. `turn` (radians) moves the grip marks round it.
export function lid(c, x, y, { turn = 0, rot = 0 } = {}) {
  c.save(); c.translate(x, y); c.rotate(rot);
  box(c, -38, -24, 76, 24, "#5aa99b", { r: 8 });
  for (let i = 0; i < 9; i++) {
    const a = turn + (i / 9) * Math.PI * 2;
    if (Math.cos(a) > 0.1) line(c, [[Math.sin(a) * 34, -18], [Math.sin(a) * 34, -6]], "#357a70", 4);
  }
  c.restore();
}

const JUICE = "#ff9d2e", JUICE_LIGHT = "#ffc56b";

// Wide-mouthed plastic juice jug, standing on (x, y). `spin` turns the label round the body.
export function jug(c, x, y, { spin = 0, tilt = 0, fill = 1, slosh = 0, closed = true, turn = 0 } = {}) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  box(c, -44, -96, 88, 96, "#fff8e6", { r: 22 });
  if (fill > 0) pool(c, (g) => g.roundRect(-38, -90, 76, 84, 16), -8 - 80 * fill, { rot: tilt, slosh, color: JUICE, light: JUICE_LIGHT });
  box(c, -32, -104, 64, 14, "#fff8e6", { r: 5 });
  const side = Math.cos(spin);
  if (side > 0.05) {
    c.save(); c.translate(Math.sin(spin) * 34, -46); c.scale(side, 1);
    disc(c, 0, 0, 20, 20, "#f7e3b0"); disc(c, 0, 1, 14, 14, "#e5675c", { line: 3 }); line(c, [[0, -14], [6, -25]], "#5f8f4e", 6);
    c.restore();
  }
  line(c, [[-34, -78], [-34, -30]], "rgba(255,255,255,0.75)", 7);
  if (closed) lid(c, 0, -94, { turn: turn + spin });
  c.restore();
}

// A clear cup: the juice in it stays level while the cup tilts.
const CUP = (g) => { g.moveTo(-24, -50); g.lineTo(24, -50); g.lineTo(19, 0); g.lineTo(-19, 0); g.closePath(); };
export function cup(c, x, y, fill = 0, tilt = 0, slosh = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(CUP_SCALE, CUP_SCALE);
  shape(c, CUP, "#d6f0fb", { size: 40, line: 0 });
  if (fill > 0) pool(c, CUP, -4 - 38 * fill, { rot: tilt, slosh, color: JUICE, light: JUICE_LIGHT });
  line(c, [[-15, -42], [-13, -12]], "rgba(255,255,255,0.8)", 5);
  c.beginPath(); CUP(c); c.lineWidth = 4.5; c.strokeStyle = "#4a5f86"; c.lineJoin = "round"; c.stroke();
  c.restore();
}

// The plate and the drop of juice on it. `hop` makes the table rattle.
const up = (t, i, hop) => -Math.abs(Math.sin(t * 21 + i * 1.3)) * 26 * hop;
export function ware(c, { t = 0, hop = 0, drop = 0 } = {}) {
  plate(c, PLATE, TOP - 4 + up(t, 2, hop), 62);
  if (drop > 0) disc(c, PLATE, TOP - 8 + up(t, 2, hop), 20 * drop, 6 * drop, JUICE, { line: 2.5 });
}

// Juice from the lip (x, y) down to `bottom`: it falls, runs, and its tail falls after it.
export function stream(c, x, y, bottom, t, t0, t1) {
  const run = streamSpan(t, t0, t1);
  if (!run || run.bottom <= run.top) return;
  const a = lerp(y, bottom, run.top), b = lerp(y, bottom, run.bottom), sway = 2 * Math.sin(t * 30);
  line(c, [[x, a], [x + sway, (a + b) / 2], [x, b]], EDGE, 15);
  line(c, [[x, a], [x + sway, (a + b) / 2], [x, b]], JUICE, 9);
}

// --- Props with a life of their own (src/story/props.js) -------------------------------
export const FORK = [1180, TOP - 6, Math.PI / 2]; // lying beside the plate
export const JUG_CUPS = 1 / 0.305; // full cups in a full jug
export const LID = 94; // from the jug's base to the underside of its lid
/** The jug. `arms(t)`: actors whose arms lie over it; other options as `jug()`, functions of t. */
export const jugProp = (path, { arms = () => [], z = 887, level = () => 1, slosh = () => 0, closed = () => true, turn = () => 0, spin = () => 0, ...more } = {}) => ({
  draw(c, s, api) {
    jug(c, s.x, s.y, { tilt: s.rot, spin: spin(s.t, api), fill: s.level, slosh: slosh(s.t), closed: closed(s.t), turn: turn(s.t) });
    for (const who of arms(s.t, api)) armsOver(c, api.actor(who), ["armL", "handL", "armR", "handR"], s.t);
  },
  z, grips: [[-38, -34], [44, -40]], box: [92, 120], capacity: JUG_CUPS, weight: 1, material: "plastic", surface: TOP, hull: [[-40, 0], [40, 0]], level, points: { lip: [26, -100] }, path, ...more,
});
/** A cup; `juice` is a liquid(). */
export const cupProp = (path, juice = liquid(0), more = {}) => ({
  draw: (c, s, api) => cup(c, s.x, s.y, s.level, s.rot, juice.slosh(s.t) + api.sway(s.id)),
  // The paw holds it from behind, so the juice stays in view.
  z: 886, arms: false, grips: [[0, -26], [0, -26]], box: [60, 62], capacity: 1, weight: 0.25, material: "glass", surface: TOP, hull: [[-19, 0], [19, 0]], level: juice.at, juice: juice.changes, points: { rim: [24 * CUP_SCALE, -50 * CUP_SCALE], otherRim: [-24 * CUP_SCALE, -50 * CUP_SCALE] }, path, ...more,
});
export const forkProp = (path) => ({ draw: (c, s) => fork(c, s.x, s.y, { rot: s.rot, scale: 0.62 }), z: 907, grips: [[2, 6], [2, 6]], box: [24, 70], weight: 0.15, material: "metal", surface: TOP + 6, path });
// Two empty cups that rattle with the table.
export const cups = (hop = () => 0) => Object.fromEntries(CUPS.map((x, i) => [i ? "cupB" : "cupA", cupProp([{ t: 0, at: (t) => [x, TOP + up(t, i, hop(t)), 0.12 * hop(t) * Math.sin(t * 27 + i)] }])]));

// Small star glints that wink on the lid.
export function glint(c, x, y, t, k) {
  if (k <= 0) return;
  for (let i = 0; i < 3; i++) {
    const r = 15 * k * Math.max(0, Math.sin(t * 5 + i * 2.1)), px = x - 26 + i * 27, py = y - 6 - (i % 2) * 22;
    if (r < 1) continue;
    shape(c, (g) => { g.moveTo(px, py - r); g.quadraticCurveTo(px, py, px + r, py); g.quadraticCurveTo(px, py, px, py + r); g.quadraticCurveTo(px, py, px - r, py); g.quadraticCurveTo(px, py, px, py - r); g.closePath(); }, "#fffbe0", { line: 2.5, shade: false });
  }
}

// Short lines flying off a clink, `age` seconds after it.
export function spark(c, x, y, age) {
  const p = age / 0.3;
  if (p < 0 || p >= 1) return;
  c.save(); c.globalAlpha = 1 - p * p;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.08 + 0.14 * i), from = 14 + 30 * p, to = from + 20 * (1 - p); line(c, [[x + Math.cos(a) * from, y + Math.sin(a) * from], [x + Math.cos(a) * to, y + Math.sin(a) * to]], "#ffffff", 9 * (1 - p) + 3); line(c, [[x + Math.cos(a) * from, y + Math.sin(a) * from], [x + Math.cos(a) * to, y + Math.sin(a) * to]], "#f3a72e", 5 * (1 - p) + 1); }
  c.restore();
}

// Where BRUNO's jug is while he hugs it: in front of the belly, whichever way he faces.
// `out` 0..1 holds it away from him to have a look at the lid.
export const hugged = (s, out = 0) => ({ x: s.x + Math.sin(s.yaw) * (96 + 70 * out) * s.scale, y: s.y - ((s.pose.lift ?? 0) + 74 + 46 * out) * s.scale, front: Math.cos(s.yaw) > -0.15 });

// Acts. A constant or time-driven pose fragment; the director eases it in and out.
export const pose = (make) => (ch, t) => make(t);
/** The same, to the letter from the first frame to the last: for heights that keys already ease. */
export const exact = (make) => Object.assign(pose(make), { timing: { rise: 0.01, fall: 0.01, overshoot: 0 } });
const strain = (t, rate = 31) => Math.sin(t * rate);
// TORO: both hands on the lid, with the wrench, and holding the jug by its sides.
export const gripLid = pose((t) => ({ hands: [[-14 + 5 * strain(t, 9), -150, 88], [34 + 5 * strain(t, 9), -146, 84]], lean: 0.04, tilt: 0.03 * strain(t) }));
export const wrenchLid = (pull) => pose((t) => ({ hold: "wrench", hands: [[-10, -118, 84], [22, -132 + 12 * pull(t), 82]], lean: 0.04 - 0.09 * pull(t), tilt: 0.03 * strain(t) * pull(t) }));
// Paws together, up and down on the toes, while somebody else pours.
export const eager = pose((t) => ({ hands: [[-10, -92, 74], [12, -92, 74]], lean: 0.05, sy: 1 + 0.025 * Math.sin(t * 9), tilt: 0.05 * Math.sin(t * 4.5) }));
export const shell = (depth = 0.95) => pose(() => ({ retract: depth, hands: [[-56, -58, 10], [56, -58, 10]] }));
// BRUNO: arms round the jug, straining; and sitting on the floor, legs out.
export const bearHug = (power = () => 1) => pose((t) => ({ hands: [[-46, -118, 112], [46, -158 + 4 * strain(t) * power(t), 112]], puff: power(t) > 0.4, lean: 0.12 - 0.12 * power(t), tilt: 0.03 * strain(t) * power(t), sy: 1 - 0.04 * power(t) }));
export const inspect = pose((t) => ({ hands: [[-62, -138, 132], [6, -138, 140]], tilt: 0.05 * Math.sin(t * 3) }));
export const sit = pose((t) => ({ feet: [[-52, -20, 90], [52, -20, 90]], lift: -58, lean: -0.1, hands: [[-104, -64, 40], [104, -64, 40]], sy: 1 + 0.015 * Math.sin(t * 2.2) }));
// TORO thrown back on his heels, inside his small range.
export const recoil = pose(() => ({ lean: -0.03, tilt: -0.06, hands: [[-84, -92, 40], [84, -92, 40]] }));
// Whole body into it: weight on the back foot, then hips and shoulders go round after the paws.
export const drive = (power) => pose((t) => ({ roll: 0.035 * power(t) * Math.sin(t * 6.5), headYaw: 0.12 * power(t) * Math.sin(t * 6.5 - 0.6), crouch: 0.45 * power(t) }));
export const slump = pose((t) => ({ tilt: 0.12, sy: 0.96 + 0.015 * Math.sin(t * 2.4) }));

// Three pulls and the last, longest one: 0..1 effort at t.
export const pulls = (times, length = 0.6) => (t) => times.reduce((most, at) => Math.max(most, Math.sin(Math.PI * clamp((t - at) / length))), 0);

// --- Recorded sound -------------------------------------------------------------------
export const recorded = recorder({
  folder: "tap-02",
  single: ["wings", "strain"],
  takes: {step: 6, strain: 4, crack: 3, click: 3, snap: 1, tap: 3, jug: 3, fridge: 1, rattle: 2, pop: 1, pour: 2, clink: 2, cup: 2, wings: 2, fall: 2, cloth: 2, swish: 3, whirl: 1},
  trim: { rattle: 0.8, wings: 2.5, cup: 1.4, cloth: 0.75, fall: 1.4, crack: 1, click: 1.8, strain: 0.7, tap: 1.25, snap: 1.4, clink: 1.2, jug: 1.2 },
  real: {
    n_step: ["step", 0.75], n_step_soft: ["step", 0.4], n_thud: ["fall", 0.7], n_cloth: ["cloth", 0.35], n_whoosh: ["swish", 0.6], n_takeoff: ["wings", 0.3],
  },
  beds: { s01: ["kitchen1", 0.26], s02: ["kitchen2", 0.26], s03: ["kitchen3", 0.403], s04: ["kitchen4", 0.268], s05: ["kitchen5", 0.348] },
  skip: { whirl1: 0.15 },
  // Length of every clip in seconds.
  seconds: {step1: 0.314, step2: 0.259, step3: 0.278, step4: 0.266, step5: 0.277, step6: 0.289, strain1: 0.744, strain2: 0.674, strain3: 0.631, strain4: 0.896, crack1: 0.526, crack2: 0.675, crack3: 0.515, click1: 0.363, click2: 0.351, click3: 0.361, snap1: 0.345, tap1: 0.172, tap2: 0.222, tap3: 0.155, jug1: 0.287, jug2: 0.418, jug3: 0.298, fridge1: 0.552, rattle1: 0.733, rattle2: 0.605, pop1: 0.254, pour1: 1.4, pour2: 1.399, clink1: 0.474, clink2: 0.459, cup1: 0.306, cup2: 0.341, wings1: 1.053, wings2: 0.982, fall1: 0.773, fall2: 0.574, cloth1: 0.558, cloth2: 0.448, swish1: 0.47, swish2: 0.44, swish3: 0.44, whirl1: 2.1},
});
