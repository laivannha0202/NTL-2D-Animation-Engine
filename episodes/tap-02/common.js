// Props, poses and the shared layout of TAP-02. Everything is a pure function of t.
import { clamp, kf, lerp } from "../../src/engine/math.js";
import { box, disc, line, shape, EDGE, WOOD } from "../../src/assets/environments/kit.js";
import { fork, plate } from "../../src/assets/props/story.js";
import { recorder } from "./recorded.js";
import { armsOver, shotsFrom } from "./stage.js";
import { SCENES, timeline } from "./storyboard.js";

export { armsOver, clamp, fork, kf, lerp };
export const TOP = 844; // table top: low enough for TORO to reach the lid
export const JUG = 950, LID = 118; // where the jug stands; height of the lid above its base
export const FRONT = 902, BACK = 868; // TORO and PIPO in front of the table, BRUNO behind it
export const CUPS = [1026, 1078], PLATE = 1140;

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

// Wide-mouthed plastic juice jug, standing on (x, y). `spin` turns the label round the body.
export function jug(c, x, y, { spin = 0, tilt = 0, fill = 1, closed = true, turn = 0 } = {}) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  box(c, -44, -96, 88, 96, "#fff3d6", { r: 22 });
  if (fill > 0) box(c, -38, -8 - 80 * fill, 76, 80 * fill + 2, "#ffbe55", { r: 16, line: 0 });
  box(c, -32, -104, 64, 14, "#fff3d6", { r: 5 });
  const side = Math.cos(spin);
  if (side > 0.05) {
    c.save(); c.translate(Math.sin(spin) * 34, -46); c.scale(side, 1);
    disc(c, 0, 0, 20, 20, "#e58a6d"); line(c, [[0, -20], [6, -30]], "#5f8f4e", 6);
    c.restore();
  }
  line(c, [[-34, -78], [-34, -30]], "rgba(255,255,255,0.75)", 7);
  if (closed) lid(c, 0, -94, { turn: turn + spin });
  c.restore();
}

export function cup(c, x, y, fill = 0, tilt = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  shape(c, (g) => { g.moveTo(-24, -50); g.lineTo(24, -50); g.lineTo(19, 0); g.lineTo(-19, 0); g.closePath(); }, "#e3f1f4", { size: 40 });
  if (fill > 0) shape(c, (g) => { const w = 18 + 4 * fill; g.moveTo(-w, -4 - 38 * fill); g.lineTo(w, -4 - 38 * fill); g.lineTo(17, -4); g.lineTo(-17, -4); g.closePath(); }, "#ffbe55", { line: 0, shade: false });
  c.restore();
}

// Everything on the table except the jug. `hop` makes it rattle, `fill` is juice in each cup.
export function ware(c, { t = 0, hop = 0, fill = [0, 0], drop = 0, cups = [true, true], tool = true } = {}) {
  const up = (i) => -Math.abs(Math.sin(t * 21 + i * 1.3)) * 26 * hop;
  plate(c, PLATE, TOP - 4 + up(2), 62);
  if (drop > 0) disc(c, PLATE, TOP - 8 + up(2), 20 * drop, 6 * drop, "#ffbe55", { line: 2.5 });
  if (tool) fork(c, PLATE + 40, TOP - 6 + up(3), { rot: Math.PI / 2, scale: 0.55 });
  CUPS.forEach((x, i) => cups[i] && cup(c, x, TOP + up(i), fill[i], 0.12 * hop * Math.sin(t * 27 + i)));
}

// Stream of juice from (x, y) down to `bottom`.
export function stream(c, x, y, bottom, t) {
  line(c, [[x, y], [x + 2 * Math.sin(t * 30), (y + bottom) / 2], [x, bottom]], EDGE, 15);
  line(c, [[x, y], [x + 2 * Math.sin(t * 30), (y + bottom) / 2], [x, bottom]], "#ffbe55", 9);
}

// Small star glints that wink on the lid.
export function glint(c, x, y, t, k) {
  if (k <= 0) return;
  for (let i = 0; i < 3; i++) {
    const r = 15 * k * Math.max(0, Math.sin(t * 5 + i * 2.1)), px = x - 26 + i * 27, py = y - 6 - (i % 2) * 22;
    if (r < 1) continue;
    shape(c, (g) => { g.moveTo(px, py - r); g.quadraticCurveTo(px, py, px + r, py); g.quadraticCurveTo(px, py, px, py + r); g.quadraticCurveTo(px, py, px - r, py); g.quadraticCurveTo(px, py, px, py - r); g.closePath(); }, "#fffbe0", { line: 2.5, shade: false });
  }
}

// Where BRUNO's jug is while he hugs it: in front of the belly, whichever way he faces.
// `out` 0..1 holds it away from him to have a look at the lid.
export const hugged = (s, out = 0) => ({ x: s.x + Math.sin(s.yaw) * (96 + 70 * out), y: s.y - (s.pose.lift ?? 0) - 74 - 46 * out, front: Math.cos(s.yaw) > -0.15 });

// Acts. A constant or time-driven pose fragment; the director eases it in and out.
export const pose = (make) => (ch, t) => make(t);
const strain = (t, rate = 31) => Math.sin(t * rate);
// TORO: both hands on the lid, with the wrench, and holding the jug by its sides.
export const gripLid = pose((t) => ({ hands: [[-14 + 5 * strain(t, 9), -150, 88], [34 + 5 * strain(t, 9), -146, 84]], lean: 0.04, tilt: 0.03 * strain(t) }));
export const wrenchLid = (pull) => pose((t) => ({ hold: "wrench", hands: [[-10, -118, 84], [22, -132 + 12 * pull(t), 82]], lean: 0.04 - 0.09 * pull(t), tilt: 0.03 * strain(t) * pull(t) }));
export const holdJug = pose(() => ({ hands: [[-6, -92, 88], [40, -128, 84]], lean: 0.1 }));
export const shell = (depth = 0.95) => pose(() => ({ retract: depth, hands: [[-56, -58, 10], [56, -58, 10]] }));
// BRUNO: arms round the jug, straining; and sitting on the floor, legs out.
export const bearHug = (power = () => 1) => pose((t) => ({ hands: [[-46, -118, 112], [46, -158 + 4 * strain(t) * power(t), 112]], puff: power(t) > 0.4, lean: 0.12 - 0.12 * power(t), tilt: 0.03 * strain(t) * power(t), sy: 1 - 0.04 * power(t) }));
export const inspect = pose((t) => ({ hands: [[-62, -138, 132], [6, -138, 140]], tilt: 0.05 * Math.sin(t * 3) }));
// BRUNO at yaw -0.75, standing at `x`: both paws under a jug that is at `at(t)` = [x, y].
export const carry = (x, at) => pose((t) => { const [jx, jy] = at(t), lat = (px) => (px - x + 68) / 0.73; return { hands: [[lat(jx - 6), jy - 34 - BACK, 100], [lat(jx + 44), jy - 48 - BACK, 100]] }; });
export const sit = pose((t) => ({ feet: [[-52, -20, 90], [52, -20, 90]], lift: -58, lean: -0.1, hands: [[-104, -64, 40], [104, -64, 40]], sy: 1 + 0.015 * Math.sin(t * 2.2) }));
// TORO thrown back on his heels, inside his small range.
export const recoil = pose(() => ({ lean: -0.03, tilt: -0.06, hands: [[-84, -92, 40], [84, -92, 40]] }));
export const slump = pose((t) => ({ tilt: 0.12, sy: 0.96 + 0.015 * Math.sin(t * 2.4) }));
export const raise = pose(() => ({ hands: [[-70, -80, 30], [92, -158, 50]], lean: 0.02 }));

// Three pulls and the last, longest one: 0..1 effort at t.
export const pulls = (times, length = 0.6) => (t) => times.reduce((most, at) => Math.max(most, Math.sin(Math.PI * clamp((t - at) / length))), 0);

// --- Recorded sound -------------------------------------------------------------------
export const recorded = recorder({
  folder: "tap-02",
  takes: {step: 6, strain: 4, crack: 3, click: 3, snap: 1, tap: 3, jug: 3, fridge: 1, rattle: 2, pop: 1, pour: 2, clink: 2, cup: 2, wings: 2, fall: 2, cloth: 2, swish: 3, whirl: 1},
  trim: { rattle: 0.8, wings: 2.5, cup: 1.4, cloth: 0.75, fall: 1.4, crack: 1, click: 1.8, strain: 0.7, tap: 1.25, snap: 1.4, clink: 1.2, jug: 1.2 },
  real: {
    n_step: ["step", 0.75], n_step_soft: ["step", 0.4], n_thud: ["fall", 0.7], n_cloth: ["cloth", 0.35], n_whoosh: ["swish", 0.6], n_takeoff: ["wings", 0.3],
  },
  beds: { s01: ["kitchen1", 0.26], s02: ["kitchen2", 0.26], s03: ["kitchen3", 0.403], s04: ["kitchen4", 0.268], s05: ["kitchen5", 0.348] },
  // Length of every clip in seconds.
  seconds: {step1: 0.314, step2: 0.259, step3: 0.278, step4: 0.266, step5: 0.277, step6: 0.289, strain1: 0.744, strain2: 0.674, strain3: 0.631, strain4: 0.896, crack1: 0.526, crack2: 0.675, crack3: 0.515, click1: 0.363, click2: 0.351, click3: 0.361, snap1: 0.345, tap1: 0.172, tap2: 0.222, tap3: 0.155, jug1: 0.287, jug2: 0.418, jug3: 0.298, fridge1: 0.552, rattle1: 0.733, rattle2: 0.605, pop1: 0.254, pour1: 1.4, pour2: 1.399, clink1: 0.474, clink2: 0.459, cup1: 0.306, cup2: 0.341, wings1: 1.053, wings2: 0.982, fall1: 0.773, fall2: 0.574, cloth1: 0.558, cloth2: 0.448, swish1: 0.47, swish2: 0.44, swish3: 0.44, whirl1: 2.1},
});
