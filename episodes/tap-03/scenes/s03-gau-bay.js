// The bubble lifts BRUNO off the sofa; ZIPP and MIMI walk him home like a balloon on a string.
import { scene } from "../../../src/story/director.js";
import { C } from "../../../src/story/comedy.js";
import { living } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { lift: 0.5, up: 2.6, see: 3.1, pop: 4.0, grab: 6.3, tug: 7.3, push: 8.0, home: 11.5 };
const X = [[0, K.SOFA], [AT.up, K.SOFA + 20], [5, 1000, "inOutSine"], [AT.grab, 1110, "linear"], [AT.tug, 1200, "outQuad"], [AT.push, 1190], [AT.home, K.SOFA, "inOutSine"]];
const Y = [[0, K.SEAT], [AT.lift, K.SEAT], [1.1, K.SEAT - 26, "outQuad"], [1.45, K.SEAT - 14], [AT.up, K.FLOAT, "inOutSine"]];
// Up is one thing, away another: he drifts to the back of the room, and his friends bring him
// round behind the fallen books and forward to the sofa.
const BACK = 210, Z = [[0, 0], [AT.up, 0], [5, 130, "inOutSine"], [AT.grab, BACK, "linear"], [AT.push, BACK], [AT.home - 0.2, 0, "inOutSine"]];
const deep = (t) => K.kf(t, Z);
// He bobs once he is up, so the height is an act on top of the keys.
const bob = K.pose((t) => ({ lift: -58 + 9 * Math.sin(t * 2.3) }));
const foot = (t) => K.over([K.kf(t, X) + 44, K.kf(t, Y) + 48 - 9 * Math.sin(t * 2.3)], deep(t));

export default K.recorded(scene({
  id: "s03-gau-bay",
  duration: K.durationOf("s03"),
  set: living,
  motion: 3,
  ambience: "living",
  music: [[AT.lift, "sneaky", 88, { to: AT.see, fadeIn: 0.3, fadeOut: 0.1 }], [5.0, "chase", 138, { to: AT.home, fadeIn: 0.2, fadeOut: 0.2 }]],
  cast: [
    // Off the sofa and over the floor, then home: the shadow goes with the surface below him.
    K.sleeper({ x: X, y: Y, depth: Z, ground: [[0, K.SEAT], [4.3, K.SEAT], [4.9, 880], [AT.grab, 872], [AT.push, 872], [10.3, 896], [11.2, K.SEAT]], support: [[0, "sleeping"], [AT.lift, "dangling"]], acts: [[AT.lift + 0.4, 99, K.dangling], [AT.up, 99, bob]] }),
    {
      who: "zipp", y: 905, depth: [[0, 0], [5.2, 0], [AT.grab - 0.1, BACK], [AT.push, BACK], [AT.home - 0.2, 0, "inOutSine"]],
      x: [[0, 1575], [3, 1400], [5.2, 1400], [AT.grab - 0.1, 1220], [AT.grab + 0.2, 1220], [AT.tug, 1320, "outQuad"], [AT.push, 1310], [AT.home, 752, "inOutSine"]],
      yaw: -0.75,
      watch: [[0, "bubble"]],
      face: [[0, "panic"], [AT.see, "surprised"], [5.1, "panic"], [AT.push, "angry"], [11, "happy"]],
      acts: [[AT.see + 0.2, 4.9, K.pose(() => ({ tilt: 0.2 }))], [AT.pop, 4.9, C.eyePop()], [AT.grab - 0.4, 13, K.holdAt((t) => { const [x, y] = foot(t); return [[x - 12, y + 8], [x + 16, y + 10]]; }, 212)], [AT.push, AT.home, K.heave]],
    },
    {
      who: "mimi", y: K.FLOOR, depth: [[0, 0], [5.3, 0], [6.5, BACK], [AT.push, BACK], [AT.home - 0.2, 0, "inOutSine"]],
      x: [[0, 1290], [3, 1225], [5.4, 1225], [6.5, 1470], [7.7, 1490], [AT.push, 1465], [AT.home, 905, "inOutSine"]],
      yaw: [[0, -0.7], [5.2, -0.7], [5.5, 0.8], [6.4, 0.8], [6.8, -0.75]],
      watch: [[0, "bubble"]],
      face: [[0, "scared"], [AT.see, "surprised"], [5.1, "panic"], [AT.push, "angry"], [11, "happy"]],
      acts: [[AT.see + 0.1, 4.9, K.pose(() => ({ tilt: -0.14, ears: -0.3 }))], [AT.pop - 0.15, 4.75, C.eyePop()], [AT.push - 0.2, AT.home + 0.1, K.shove]],
    },
  ],
  things: { bubble: (t) => [...K.over([K.kf(t, X) + 210, 270], deep(t)), 200, 200] },
  fx: [[AT.grab + 0.3, "skid", "zipp"], [AT.push + 0.6, "skid", "mimi"]],
  props: {
    ...K.books(() => 0.5, -9),
    ...K.bubble((t) => 190 + 8 * K.breath(t)),
    ...K.leg(foot, [{ by: "zipp", on: AT.grab, off: 99, grips: [[-12, 8], [16, 10]] }]),
  },
  deep: K.seat((t) => 13 * (1 - K.clamp((t - AT.lift) / 0.9))),
  over: ({ c, t, actor }) => {
    if (t > AT.grab - 0.3) K.armsOver(c, actor("zipp"), ["armL", "handL", "armR", "handR"], t);
  },
  sfx: [...K.snores(0, 12, 0.3), [AT.lift, "whistle", { gain: 0.7, rate: 0.8, on: "bruno" }], [AT.pop - 0.2, "mimi_ooh"], [AT.pop + 0.3, "zipp_beep", { gain: 0.5, rate: 0.8 }], [AT.grab - 0.4, "n_servo", { on: "zipp" }], [AT.grab, "n_squeak", { on: "zipp" }], [AT.tug, "stretch", { on: "zipp" }], [AT.push, "n_motor", { dur: 3, gain: 0.35, rate: 0.8, on: "zipp" }], [9.3, "stretch", { gain: 0.4, on: "bruno" }]],
  shots: K.shotsOf("s03"),
}), []);
