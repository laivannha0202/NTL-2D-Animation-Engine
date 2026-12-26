// Try 2: KOKO claps the bucket over the leaf, BIBI dives in to help and hits the flower pot.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { stomp: 0.2, step: 1.1, grab: 1.7, run: 2.2, leap: 2.9, bump: 4.0, miss: 4.4, lift: 5.0, down: 5.65, take: 6.5, shrug: 9.6, fume: 10.7 };
// Upside down over the path, and the right way up again before it is put back.
const flip = (t) => Math.PI * (K.kf(t, [[AT.run, 0], [AT.run + 0.7, 1]]) + K.kf(t, [[AT.lift + 0.12, 0], [AT.down + 0.1, 1]]));
// Up high first, held there for a beat, and only then down.
const high = (t) => K.kf(t, [[3.3, 0], [3.8, 1, "inOutSine"], [AT.miss - 0.24, 1], [AT.miss, 0, "inQuad"]]);
const LEAF = [[0, K.SPOT, 908, 0.1], [AT.bump, K.SPOT, 908, 0.1], [4.5, 960, 640, -3, "outQuad"], [5.3, 930, 915, -6.1, "inQuad"]];
const at = (t) => K.leafAt(t, LEAF);

export default K.recorded(scene({
  id: "s02-up-xo",
  duration: K.durationOf("s02"),
  set: house,
  look: "summerMorning",
  wind: 0.8,
  motion: 3,
  intended: [[AT.take, AT.take + 1.1, "Koko nhìn lại lần hai (double take)"]],
  music: [[0, "sneaky", 100, { to: 4.0 }], [7.6, "sneaky", 100, { fadeIn: 0.4 }]],
  cast: [
    {
      who: "koko", y: K.FLOOR, z: 903,
      x: [[0, 540], [AT.step, 540], [AT.grab - 0.2, 596], [AT.run, 596], [AT.miss, 850, "inQuad"]],
      yaw: [[0, 0.75], [AT.lift + 0.05, 0.75], [AT.down - 0.05, -0.75], [AT.down + 0.55, -0.75], [AT.take, 0.75]],
      watch: [[0, "leaf"], [AT.step - 0.2, "pail"], [AT.run, "leaf"], [AT.bump + 0.5, "pail"], [AT.take - 0.2, "soil"], [AT.shrug, "bibi"]],
      face: [[0, "angry"], [AT.bump, "surprised"], [AT.down, "confused"], [AT.take, "surprised"], [AT.shrug, "angry"]],
      acts: [[AT.stomp, AT.step, A.angry()], [AT.step, 3.4, K.holdOut], [AT.grab + 0.1, AT.run + 0.05, A.crouch(0.8)], [3.2, AT.miss, K.raise(high)], [AT.miss, AT.miss + 0.55, C.squash(0.16, null)], [AT.lift, AT.down + 0.3, K.holdOut], [AT.take, AT.take + 1.6, C.doubleTake()], [AT.fume, 11.9, A.angry()]],
    },
    {
      who: "bibi", y: K.FLOOR, z: 900,
      x: [[0, 850], [AT.leap, 850], [AT.bump, 1170, "inQuad"], [7.4, 1170], [8.2, 1180]],
      yaw: [[0, -0.75], [2.4, -0.75], [AT.leap, 0.75], [6.4, 0.75], [7.0, -0.75]],
      watch: [[0, "koko"], [AT.leap, "leaf"], [6.6, "soil"], [AT.shrug - 0.5, "koko"]],
      face: [[0, "confused"], [2.0, "happy"], [AT.bump, "surprised"], [6.0, "confused"], [AT.shrug, "smug"]],
      acts: [[2.3, AT.leap, A.windup()], [AT.leap, 3.9, A.jump(70, 0.55)], [AT.bump, AT.bump + 0.9, C.squash(0.26, null)], [4.85, 6.2, C.stagger()], [6.2, 6.7, A.shake()], [AT.shrug, AT.shrug + 1.3, K.pose(() => ({ hands: [[-88, -132, 30], [88, -132, 30]], tilt: 0.22, ears: 0.4 }))]],
    },
  ],
  props: {
    ...K.potProp((t) => K.clamp((t - AT.bump) / 0.35)),
    broom: K.broomProp([{ t: 0, at: [440, K.FLOOR, -0.14] }]),
    pail: K.pailProp([
      { t: 0, at: K.stood(K.BUCKET) },
      { t: AT.grab, reach: 0.5, by: "koko", steady: true, rot: flip, over: 0.42, sound: "pail", opts: { gain: 0.4 } },
      // Clapped down over nothing: the leaf has already gone.
      { t: AT.miss - 0.2, at: K.stood(952, Math.PI), over: 0.2, ease: "inQuad", sound: "pail", opts: { gain: 0.75 } },
      { t: AT.lift, by: "koko", steady: true, rot: flip, over: 0.4 },
      { t: AT.down, at: K.stood(738, 2 * Math.PI), over: 0.42, sound: "pail", opts: { gain: 0.35 } },
    ]),
  },
  things: {
    leaf: (t) => { const p = at(t); return [p.x, p.y, 80, 50]; },
    soil: () => [990, 920, 300, 60],
  },
  fx: [[AT.leap, "takeoff", "bibi"], [3.6, "skid", "bibi"], [AT.bump, "bump", "bibi"]],
  middle: ({ c, t }) => K.soil(c, K.clamp((t - AT.bump - 0.1) / 0.5)),
  over: ({ c, t }) => {
    const p = at(t);
    K.leaf(c, p.x, p.y, p.rot);
  },
  sfx: [[0.3, "koko_grumble"], [AT.run + 0.2, "n_whoosh", { on: "koko" }], [AT.bump + 0.2, "n_leaves", { on: "pot" }], [4.6, "bibi_gasp"], [AT.shrug + 0.2, "bibi_giggle"], [AT.fume, "koko_angry"]],
  shots: K.shotsOf("s02"),
}), [[3.45, "swish", 0.3, undefined, { on: "pail" }], [AT.bump, "pot", 0.7, undefined, { on: "pot" }], [AT.bump + 0.12, "soil", 0.6, undefined, { on: "pot" }], [AT.bump + 0.5, "soil", 0.4, undefined, { on: "soil" }]]);
