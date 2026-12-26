// PIPO loves shiny things, is talked out of it... and pops the bubble with his tail.
import { scene } from "../../../src/story/director.js";
import { C } from "../../../src/story/comedy.js";
import { living } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { shine: 0.5, near: 3.0, close: 5.1, stop: 5.3, turn: 6.0, wag: 6.9, pop: 7.75, cut: 8.4, drop: 8.85, hit: 9.2, second: 9.75, third: 10.1, bubble: 10.5 };
const Y = [[0, K.FLOAT], [AT.drop, K.FLOAT], [AT.hit, K.SEAT, "inQuad"], [9.48, K.SEAT - 64, "outQuad"], [AT.second, K.SEAT, "inQuad"], [9.93, K.SEAT - 20, "outQuad"], [AT.third, K.SEAT, "inQuad"]];
const R = 194;
const foot = (t) => [K.SOFA + 44, K.FLOAT + 48 - 9 * Math.sin(t * 2.3)];

export default K.recorded(scene({
  id: "s04-dung-mo",
  duration: K.durationOf("s04"),
  set: living,
  motion: 3,
  ambience: "living",
  music: [[AT.near, "suspense", 108, { to: AT.stop, fadeIn: 0.2, fadeOut: 0.05 }]],
  cast: [
    K.sleeper({
      // The sofa stays below him the whole time.
      y: Y, ground: K.SEAT, support: [[0, "dangling"], [AT.drop, "falling"], [AT.third, "sleeping"]],
      acts: [[-1, AT.drop, K.dangling], [-1, AT.drop - 0.1, K.pose((t) => ({ lift: -58 + 9 * Math.sin(t * 2.3) }))], [AT.hit, AT.hit + 0.55, C.squash(0.24, null)], [AT.second, AT.second + 0.5, C.squash(0.12, null)]],
    }),
    {
      who: "zipp", y: 905, z: 918,
      x: [[0, 752], [AT.pop, 752], [8.4, 1160, "outQuad"]],
      yaw: [[0, -0.75], [AT.shine + 0.8, -0.75], [AT.shine + 1.2, 0.6], [AT.pop, 0.6], [8.2, -0.75]],
      watch: [[0, "bubble"], [1.4, "pipo"], [AT.pop + 0.2, "bruno"]],
      face: [[0, "happy"], [1.5, "panic"], [AT.turn + 0.1, "happy"], [AT.pop, "panic"], [11, "surprised"]],
      acts: [[-1, 1.4, K.holdAt((t) => { const [x, y] = foot(t); return [[x - 12, y + 8], [x + 16, y + 10]]; }, 212)], [2.6, AT.stop, K.no], [AT.turn + 0.1, 6.6, K.phew], [AT.pop + 0.8, 11, K.cringe]],
    },
    {
      who: "mimi", y: K.FLOOR, z: 902,
      x: [[0, 905], [1.2, 905], [2.6, 985]],
      yaw: [[0, -0.75], [1.2, -0.75], [1.5, 0.6], [7.9, 0.6], [8.3, -0.75]],
      watch: [[0, "bubble"], [1.3, "pipo"], [AT.pop + 0.2, "bruno"]],
      face: [[0, "happy"], [1.4, "panic"], [AT.turn + 0.1, "happy"], [AT.pop, "panic"], [11, "surprised"]],
      acts: [[2.7, AT.stop, K.no], [AT.turn, 6.6, K.phew], [AT.pop + 0.6, 10.9, K.cringe]],
    },
    {
      // From the far corner, small, straight for the shine.
      who: "pipo", y: K.FLOOR, z: 930,
      depth: [[0, 480], [AT.shine + 0.5, 450], [AT.near, 0, "inOutSine"]],
      x: [[0, 1560], [AT.shine + 0.5, 1540], [AT.near, 1190], [AT.close, 1116, "linear"], [AT.stop + 0.6, 1140], [AT.turn + 0.4, 1150], [AT.wag, 1128], [AT.pop, 1096, "inOutSine"], [AT.pop + 0.4, 1215, "outQuad"], [8.9, 1330]],
      air: [[0, 560], [AT.shine + 0.5, 560], [AT.near, 610, "inOutSine"], [AT.close, 600], [AT.pop, 595], [8.4, 470], [12, 460]],
      yaw: [[0, -0.75], [AT.turn, -0.75], [AT.turn + 0.45, 0.85], [AT.pop, 0.85], [AT.pop + 0.3, -0.75]],
      watch: [[0, "bubble"], [AT.close, "mimi"], [AT.turn, "far"], [AT.pop + 0.1, "bruno"]],
      face: [[0, "normal"], [AT.shine, "happy"], [AT.near, "normal"], [AT.stop, "surprised"], [AT.turn, "happy"], [AT.pop, "panic"], [11, "surprised"]],
      acts: [[AT.shine, 1.3, C.eyePop()], [AT.near + 0.4, AT.close, K.pose((t) => ({ lean: 0.3, beak: 0.25, tilt: 0.1 }))], [AT.stop + 0.15, AT.turn, K.pose((t) => ({ tilt: 0.3 * Math.sin((t - AT.stop) * 15) }))], [AT.wag, AT.pop, K.pose((t) => ({ roll: 0.16 * Math.sin(t * 16) }))]],
    },
  ],
  things: { bubble: () => [860, 270, 300, 300], far: () => [1700, 400] },
  holds: [[AT.pop, 0.12]],
  fx: [[AT.hit, "bump", "bruno"]],
  props: {
    ...K.books(() => 0.5, -9),
    ...K.bubble((t) => (t < AT.pop ? R + 3 * Math.sin(t * 2) : t < AT.bubble ? 0 : 50 * K.clamp((t - AT.bubble) / 1.3)), { allow: [[AT.pop - 0.05, AT.pop + 0.05, "bong bóng nổ"]] }),
    ...K.leg(foot, [{ by: "zipp", on: -1, off: 1.1, fade: 0.4, grips: [[-12, 8], [16, 10]] }]),
  },
  // The cushion takes the landing: deep, up past flat, and to rest.
  deep: K.seat((t) => (t < AT.hit ? 0 : 13 + 34 * Math.exp(-3.4 * (t - AT.hit)) * Math.cos((t - AT.hit) * 11))),
  over: ({ c, t, actor }) => {
    if (t < 1.5) K.armsOver(c, actor("zipp"), ["armL", "handL", "armR", "handR"], t);
    if (t >= AT.pop) K.popped(c, ...K.bubbleAt(actor("bruno"), R), R, t, AT.pop);
  },
  sfx: [...K.snores(0, 7, 0.3), [10.4, "bruno_snore", { gain: 0.6 }], [AT.shine, "n_sparkle", { on: "bubble" }], [AT.shine + 0.5, "pipo_tweet", { gain: 0.6 }], [2.7, "n_alert", { gain: 0.7, on: "zipp" }], [AT.turn + 0.2, "mimi_ooh", { gain: 0.4, rate: 0.85 }], [6.7, "pipo_sing", { gain: 0.5 }], [AT.pop, "n_pop", { gain: 1, x: 850 }], [AT.drop, "n_fall", { on: "bruno" }], [AT.hit, "n_spring", { on: "bruno" }], [AT.second, "n_spring", { gain: 0.5, on: "bruno" }]],
  shots: K.shotsOf("s04"),
}), [[1.0, "wings", 0.4, undefined, { on: "pipo" }], [AT.near, "wings", 0.3, undefined, { on: "pipo" }], [AT.pop, "pop", 1, undefined, { x: 850 }], [AT.hit, "fall", 0.9, undefined, { on: "bruno" }], [AT.second, "fall", 0.4, undefined, { on: "bruno" }], [AT.pop + 0.2, "wings", 0.4, undefined, { on: "pipo" }]]);
