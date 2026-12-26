// Try 3: KOKO sweeps in a fury, BIBI copies with the tail, everything flies; KOKO ends seated in the bucket.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { stomp: 0.2, go: 0.95, grab: 1.85, sweep: 2.6, copy: 3.8, gust: 6.2, fly: 6.6, sit: 7.9 };
const SEAT = 700;
const LEAF = [[0, 930, 915, 0.2], [AT.sweep + 0.2, 930, 915, 0.2], [3.4, 1010, 900, 2], [4.0, 920, 880, 5], [5.0, 1030, 850, 9], [AT.gust, 960, 790, 13], [7.2, 1180, 330, 20, "outQuad"], [8.4, 1150, 372, 23, "inQuad"]];
const at = (t) => K.leafAt(t, LEAF);
// How high the wind has KOKO.
const flown = (t) => K.kf(t, [[AT.fly, 0], [7.2, 180, "outQuad"], [AT.sit, 0, "inQuad"]]);
const power = (t) => K.clamp((t - AT.sweep - 0.6) / 2.6) - K.clamp((t - 7.0) / 0.8);

export default K.recorded(scene({
  id: "s03-gio-xoay",
  duration: K.durationOf("s03"),
  set: house,
  look: "summerMorning",
  wind: 1.3,
  motion: 3,
  intended: [[AT.fly - 0.05, AT.fly + 0.15, "gió giật Koko khỏi mặt đất"], [8.0, 8.2, "Bibi giật mình (take)"]],
  music: [[AT.grab, "chase", 152, { to: 7.6, fadeOut: 0.15 }]],
  cast: [
    {
      // Behind the pail on the way to the broom, round in front of it on the way back.
      who: "koko", y: K.FLOOR,
      depth: [[0, 0], [AT.go - 0.1, 0], [1.38, 100], [AT.grab - 0.1, 0], [AT.grab + 0.1, 0], [2.3, -85], [AT.sweep + 0.1, 0]],
      x: [[0, 850], [AT.go - 0.1, 850], [AT.grab - 0.1, 546], [AT.grab + 0.1, 546], [AT.sweep, 800], [3.1, 862], [3.8, 760], [4.4, 870], [5.2, 770], [AT.gust, 840], [AT.fly, 840], [AT.sit, SEAT, "outQuad"]],
      yaw: [[0, 0.75], [AT.go - 0.1, 0.75], [AT.go + 0.2, -0.95], [AT.grab + 0.05, -0.85], [AT.grab + 0.4, 0.75]],
      watch: [[0, "leaf"], [AT.go - 0.25, "broom"], [AT.grab + 0.2, "leaf"], [AT.copy + 0.8, "bibi"], [AT.gust, "leaf"], [9.2, "bibi"]],
      face: [[0, "angry"], [AT.gust, "panic"], [AT.sit, "surprised"], [9.0, "confused"], [10.6, "tired"]],
      acts: [[AT.stomp, AT.go - 0.1, A.angry()], [AT.grab, AT.sweep, K.inFront], [AT.sweep, AT.gust, A.sweep()], [AT.fly, AT.sit, A.flap()], [AT.fly, AT.sit, K.exact((t) => ({ lift: flown(t) }))],
        [AT.sit, AT.sit + 0.7, C.squash(0.2, null)], [AT.sit - 0.25, 12.6, K.pose(K.stuck)], [8.6, 10.0, A.dizzy()]],
    },
    {
      who: "bibi", y: K.FLOOR, z: 900,
      x: [[0, 1180]],
      yaw: -0.75,
      watch: [[0, "koko"], [AT.gust, "leaf"], [8.0, "koko"]],
      face: [[0, "confused"], [2.6, "happy"], [AT.gust + 0.3, "surprised"], [8.2, "scared"], [10.4, "sad"]],
      acts: [[2.4, 3.6, A.clap()], [AT.copy - 0.4, AT.copy, A.windup()], [AT.copy, 6.8, K.fan(0.9, 14)], [8.0, 9.3, C.take()], [10.4, 12, K.droop]],
    },
  ],
  props: {
    ...K.potProp(() => 1),
    // The gust lifts the pail over to where KOKO comes down.
    pail: K.pailProp([{ t: 0, at: K.stood(738) }, { t: AT.fly, fall: K.stood(SEAT - 30), arc: 190, over: 0.95, bounce: 10, sound: "pail", opts: { gain: 0.4 } }], undefined, (t) => (t > AT.grab && t < 3 ? 880 : 950)),
    broom: K.broomProp([
      { t: 0, at: [440, K.FLOOR, -0.14] },
      { t: AT.grab, by: "koko", hold: K.inWings(60, () => 30), over: 0.4, sound: "cloth", opts: { gain: 0.35 } },
      { t: AT.sweep, by: "koko", hold: K.inWings(90), over: 0.3 },
      // Up over his head, twice round, and down on the lawn behind him, in both pictures.
      { t: AT.gust, fall: K.FALLEN, arc: 480, over: 1.4, sound: "drop", opts: { gain: 0.5 } },
    ], (t) => (t < AT.gust + 0.7 ? 951 : 868)),
  },
  things: { leaf: (t) => { const p = at(t); return [p.x, p.y, 80, 50]; } },
  under: ({ c, t }) => {
    K.scatter(c, t, AT.gust, true);
    K.soil(c, 1 - K.clamp((t - AT.gust) / 0.4));
  },
  over: ({ c, t }) => {
    const p = at(t);
    K.leaf(c, p.x, p.y, p.rot);
    K.scatter(c, t, AT.gust);
    K.swirl(c, 990, 890, t, power(t), 210);
  },
  fx: [[AT.sit, "land", "koko"]],
  sfx: [[0.3, "koko_angry"], [4.9, "n_leaves", { on: "leaf" }], [AT.gust, "n_whoosh", { gain: 1, rate: 0.75, on: "koko" }],
    [AT.gust + 0.2, "n_leaves", { gain: 0.9, on: "leaf" }], [AT.fly, "n_fall", { on: "koko" }], [8.6, "stars", { gain: 0.6, on: "koko" }], [10.6, "koko_grumble", { gain: 0.6 }]],
  shots: K.shotsOf("s03"),
}), [...K.strokes(AT.sweep, AT.gust, 5, "broom", 0.6, "broom"), ...K.strokes(AT.copy, 6.8, 14, "swish", 0.35, "bibi"), [4.2, "gust", 0.45, undefined, { on: "leaf" }], [5.6, "gust", 0.8, undefined, { on: "leaf" }], [AT.gust, "whirl", 0.5, undefined, { on: "broom" }], [AT.fly, "wings", 0.55, undefined, { on: "koko" }], [7.2, "soil", 0.5, undefined, { on: "leaf" }], [AT.sit, "pail", 0.7, undefined, { on: "koko" }]], { quiet: [[AT.fly, 12]] });
