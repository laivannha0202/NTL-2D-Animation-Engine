// Three noises, each worse: a mimicked snore, a wobbling stack, and ZIPP's own fanfare.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { living } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { fly: 0.2, land: 1.3, mimic: 1.7, tip: 3.3, catch: 4.2, still: 6.9, done: 8.45, crash: 8.85, thud: 9.1, inhale: 10.6, grow: 11.15 };
const lean = (t) => K.kf(t, [[AT.mimic, 0], [2.6, 0.12], [AT.tip, -0.1], [4.0, 0.62], [4.8, -0.6], [5.6, 0.42], [6.3, -0.2], [AT.still, 0], [AT.done, 0], [AT.crash, 0.5, "inQuad"]]);
// He breathes on where the last scene left off.
const BREATH = 1.1;
// Paws on both edges of the leaning stack, at height `h`.
const edge = (side, h) => (t) => { const x = K.STACK + side * 56 + lean(t) * 30; return [[x, K.FLOOR - h], [x, K.FLOOR - h - 34]]; };

export default K.recorded(scene({
  id: "s02-chong-sach",
  duration: K.durationOf("s02"),
  set: living,
  motion: 3,
  ambience: "living",
  music: [[AT.tip, "suspense", 120, { to: AT.still - 0.1, fadeOut: 0.1 }]],
  cast: [
    K.sleeper({ breathe: BREATH }),
    {
      who: "mimi", y: K.FLOOR, z: 902,
      x: [[0, 1090], [AT.tip, 1090], [AT.catch - 0.1, 1336], [AT.still + 0.5, 1336], [7.9, 1290]],
      yaw: 0.75,
      watch: [[0, "pipo"], [AT.still + 0.4, "zipp"], [9.9, "bubble"]],
      face: [[0, "surprised"], [AT.mimic + 0.3, "scared"], [AT.tip, "panic"], [AT.still + 0.3, "happy"], [AT.done + 0.1, "panic"]],
      acts: [[AT.mimic + 0.5, AT.tip - 0.1, K.no], [AT.catch - 0.2, AT.still + 0.4, K.holdAt(edge(-1, 88))], [7.3, 8.3, K.phew], [AT.crash - 0.05, 13, K.cringe]],
    },
    {
      who: "zipp", y: 916, z: 918,
      x: [[0, 1290], [AT.tip, 1290], [AT.catch, 1575]],
      yaw: [[0, 0.75], [AT.catch - 0.3, 0.75], [AT.catch + 0.05, -0.75]],
      watch: [[0, "pipo"], [AT.still + 0.4, "mimi"]],
      face: [[0, "surprised"], [AT.tip, "panic"], [AT.still + 0.3, "happy"], [AT.crash, "panic"]],
      acts: [[AT.catch - 0.38, AT.still + 0.4, K.holdAt(edge(1, 128), 105)], [AT.done, AT.done + 0.5, A.screen("done")], [AT.done - 0.1, AT.crash, K.pose(() => ({ hands: [[-120, -160, 0], [120, -160, 0]] }))], [AT.crash, 13, K.cringe]],
    },
    {
      // In from the back of the room to the top of the stack.
      who: "pipo", z: 910, y: K.FLOOR,
      depth: [[0, 480], [AT.land, 0, "inOutSine"]],
      x: [[0, 2050], [AT.land, K.STACK, "inOutSine"], [AT.mimic, K.STACK], [2.6, K.stackTop(0.12)[0]], [AT.tip, K.stackTop(-0.1)[0]], [4.0, K.stackTop(0.62)[0]], [4.8, K.stackTop(-0.6)[0]], [5.6, K.stackTop(0.42)[0]], [6.3, K.stackTop(-0.2)[0]], [AT.still, K.STACK], [AT.crash - 0.05, K.STACK], [9.5, 1480]],
      air: [[0, 500], [AT.land, 216, "inOutSine"], [AT.crash - 0.05, 216], [9.3, 400, "outQuad"], [12, 380]],
      perch: [[AT.land, AT.crash]],
      yaw: -0.7,
      watch: [[0, "bubble"], [AT.tip, "mimi"]],
      face: [[0, "happy"], [AT.tip, "surprised"], [4.4, "panic"], [AT.still + 0.3, "happy"], [AT.crash, "panic"]],
      acts: [[AT.mimic, AT.tip - 0.1, K.pose((t) => { const p = Math.sin((t - AT.mimic) * 4.2); return { sy: 1 + 0.16 * p, sx: 1 + 0.1 * p, beak: 0.5 + 0.5 * p, tilt: -0.2 * p, blink: 1 }; })], [AT.still + 0.3, 8.2, K.phew]],
    },
  ],
  things: { bubble: () => [760, 560, 120, 120] },
  props: {
    ...K.books(lean, AT.crash),
    ...K.stackEdges(lean, [
      { by: "mimi", on: AT.catch, off: AT.still + 0.4, grips: [[-56, -88], [-56, -122]] },
      { by: "zipp", on: AT.catch, off: AT.still + 0.4, grips: [[56, -128], [56, -162]] },
    ]),
    ...K.bubble((t) => (t < AT.inhale ? K.swell(86, t + BREATH, 0.4) : t < AT.grow ? K.lerp(K.swell(86, AT.inhale + BREATH, 0.4), 44, (t - AT.inhale) / (AT.grow - AT.inhale)) : K.lerp(44, 190, K.clamp((t - AT.grow) / 1.15) ** 0.8))),
  },
  deep: K.seat(),
  over: ({ c, t, actor }) => {
    if (t > AT.catch && t < AT.still + 0.4) for (const who of ["mimi", "zipp"]) K.armsOver(c, actor(who), ["armL", "handL", "armR", "handR"], t);
  },
  shake: [[AT.thud, 10, 0.4]],
  sfx: [...K.snores(-1, 9, 0.3, BREATH), [0.4, "pipo_tweet", { gain: 0.6 }], [AT.mimic, "pipo_mimic", { rate: 0.6 }], [2.45, "pipo_mimic", { rate: 0.7 }], [AT.catch, "n_servo", { gain: 0.6, on: "zipp" }], [AT.tip, "stretch", { gain: 0.5, on: "book5" }], [4.4, "n_squeak", { on: "book5" }], [5.2, "n_squeak", { on: "book5" }], [6.0, "n_squeak", { gain: 0.7, on: "book5" }], [7.3, "mimi_ooh", { gain: 0.4, rate: 0.85 }], [AT.done, "zipp_done"], [AT.inhale, "bruno_snore", { gain: 0.9, rate: 0.9 }], [AT.grow, "stretch", { gain: 0.8, rate: 0.7, on: "bubble" }]],
  shots: K.shotsOf("s02"),
}), [[0.3, "wings", 0.4, undefined, { on: "pipo" }], [AT.crash, "swish", 0.5, undefined, { on: "book9" }], ...K.tumble(AT.crash)]);
