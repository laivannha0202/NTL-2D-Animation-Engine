// Ending gag: BRUNO kindly closes the jug again, as tight as before. TORO has no words.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { nod: 0.1, take: 0.95, swap: 1.25, cap: 1.6, screw: [1.95, 2.65, 3.35], proud: 4.2, stare: 4.4, blinks: [5.0, 5.4], sink: 5.8 };
const heave = K.pulls(AT.screw, 0.5);
const turned = (t) => AT.screw.reduce((a, at) => a + 1.3 * K.clamp((t - at) / 0.35), 0);

export default K.recorded(scene({
  id: "s05-van-lai",
  duration: K.durationOf("s05"),
  set: kitchen,
  look: "indoorDaylight",
  motion: 3,
  transitionOut: "iris",
  irisAt: [0.47, 0.56],
  music: [[0, "morning", 112, { to: 3.3, fadeOut: 0.05 }]],
  split: 885,
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902, x: [[0, 800]],
      yaw: 0.75,
      watch: [[0, "bruno"], [AT.cap, "jug"]],
      face: [[0, "happy"], [AT.screw[0] + 0.3, "confused"], [AT.screw[2], "surprised"], [AT.sink - 0.1, "tired"]],
      acts: [[AT.screw[2] + 0.3, AT.sink, C.eyePop()], [4.9, 5.7, A.blinks(...AT.blinks)], [AT.sink, 9.6, K.pose((t) => ({ retract: 0.98 * K.kf(t, [[AT.sink, 0], [6.9, 1]]), hands: [[-56, -58, 10], [56, -58, 10]] }))]],
    },
    {
      who: "bruno", y: K.BACK, z: 868, x: [[0, 1015], [0.2, 1015], [0.8, 1106], [1.05, 1106], [AT.cap - 0.05, 1075]],
      yaw: -0.75,
      watch: [[0, "toro"], [0.35, "lid"], [AT.cap, "jug"], [AT.proud, "toro"]],
      face: [[0, "happy"], [AT.screw[0], "normal"], [AT.proud, "happy"]],
      acts: [[AT.nod, 0.8, A.pose({ tilt: 0.12 })], [AT.cap + 0.05, 4.0, K.bearHug(heave)], [AT.cap + 0.3, 4.0, K.drive(heave)], [AT.proud, 5.4, A.clap()], [5.6, 8.4, A.pose({ tilt: -0.14, sy: 1.02 })]],
    },
    {
      who: "pipo", z: 906, y: 900, x: [[0, 1150]], air: [[0, 62]], perch: [[-1, 14]],
      yaw: -0.75,
      watch: [[0, "bruno"], [AT.stare, "toro"]],
      face: [[0, "happy"], [AT.screw[1], "surprised"], [AT.stare, "confused"]],
      acts: [[4.6, 6.4, A.pose({ tilt: 0.35 })]],
    },
  ],
  props: {
    ...Object.fromEntries([["cupA", K.CUP_TORO], ["cupB", K.CUPS[0]]].map(([id, x], i) => [id, K.cupProp([{ t: 0, at: (t) => [x, K.TOP - Math.abs(Math.sin(t * 21 + i)) * 5 * heave(t), 0] }], K.liquid(0.12))])),
    fork: K.forkProp([{ t: 0, at: K.FORK }]),
    lid: {
      draw: (c, s) => { if (s.t < AT.cap) K.lid(c, s.x, s.y, { rot: s.rot }); },
      z: 888, grips: [[0, -12], [0, -12]], box: [76, 24], weight: 0.2, material: "plastic", surface: K.TOP,
      path: [
        { t: 0, at: [1192, K.TOP, 0] },
        { t: AT.take, by: "bruno", hands: [1], over: 0.3, hold: () => [1064, 728, 0], sound: "cloth", opts: { gain: 0.35 } },
        { t: AT.swap, by: "bruno", hands: [0], over: 0.3, hold: () => [952, 722, 0] },
        { t: AT.cap - 0.14, at: [K.JUG, K.TOP - K.LID, 0], over: 0.14, sound: "tap", opts: { gain: 0.5 } },
      ],
    },
    jug: K.jugProp([{ t: 0, at: (t) => [K.JUG + 2 * heave(t) * Math.sin(t * 45), K.TOP, 0] }], { level: () => 0.451, closed: (t) => t >= AT.cap, turn: turned, arms: (t) => (t > AT.cap + 0.1 && t < 4.1 ? ["bruno"] : []) }),
  },
  things: {
    jug: () => [K.JUG, 785, 100, 120],
  },
  middle: ({ c, t }) => {
    K.table(c);
    K.ware(c, { t, hop: 0.18 * heave(t), drop: 1 });
  },
  sfx: [[0.3, "bruno_yum"], [AT.screw[0] + 0.1, "bruno_hmm", { gain: 0.5 }], [AT.proud, "bruno_cheer", { gain: 0.6 }], ...AT.blinks.map((at) => [at, "blink", { gain: 1, on: "toro" }]), [AT.sink + 0.2, "toro_hum", { gain: 0.8, rate: 0.75 }], [7.2, "pipo_tweet", { gain: 0.5 }]],
  shots: K.shotsOf("s05"),
}), [...AT.screw.flatMap((at) => [[at, "crack", 1, undefined, { on: "jug" }], [at + 0.05, "strain", 0.3, undefined, { on: "jug" }]]), [AT.sink + 0.1, "cloth", 0.4, undefined, { on: "toro" }], [6.9, "cup", 0.4, undefined, { on: "toro" }], [7.8, "pop", 0.5]]);
