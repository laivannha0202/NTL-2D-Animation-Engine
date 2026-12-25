// Try 3: KOKO sweeps in a fury, BIBI copies with the tail, everything flies; KOKO ends seated in the bucket.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { stomp: 0.2, grab: 1.6, sweep: 2.0, copy: 3.8, gust: 6.2, fly: 6.6, sit: 7.9 };
const SEAT = 700;
const LEAF = [[0, 930, 915, 0.2], [AT.sweep, 930, 915, 0.2], [3.0, 1010, 900, 2], [4.0, 920, 880, 5], [5.0, 1030, 850, 9], [AT.gust, 960, 790, 13], [7.2, 1180, 330, 20, "outQuad"], [8.4, 1150, 372, 23, "inQuad"]];
const at = (t) => K.leafAt(t, LEAF);
const power = (t) => K.clamp((t - AT.sweep - 0.6) / 3) - K.clamp((t - 7.0) / 0.8);

export default K.recorded(scene({
  id: "s03-gio-xoay",
  duration: K.durationOf("s03"),
  set: house,
  motion: 3,
  music: [[AT.grab, "chase", 152, { to: 7.6, fadeOut: 0.15 }]],
  cast: [
    {
      who: "koko", z: 903,
      x: [[0, 790], [AT.sweep, 790], [2.8, 860], [3.6, 760], [4.4, 870], [5.2, 770], [AT.gust, 840], [AT.fly, 840], [AT.sit, SEAT, "outQuad"]],
      y: [[0, K.FLOOR], [AT.fly, K.FLOOR], [7.2, 720, "outQuad"], [AT.sit, K.FLOOR, "inQuad"]],
      yaw: [[0, 0.75], [AT.fly, 0.75], [AT.sit, 0.75]],
      watch: [[0, "leaf"], [AT.copy + 0.8, "bibi"], [AT.gust, "leaf"], [9.2, "bibi"]],
      face: [[0, "angry"], [AT.gust, "panic"], [AT.sit, "surprised"], [9.0, "confused"], [10.6, "tired"]],
      acts: [[AT.stomp, AT.grab, A.angry()], [AT.sweep, AT.gust, A.sweep()], [AT.fly, AT.sit, A.flap()],
        [AT.sit, AT.sit + 0.7, C.squash(0.2, "n_thud")], [AT.sit - 0.25, 12.6, K.pose(K.stuck)], [8.6, 10.0, A.dizzy()]],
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
  things: { leaf: (t) => { const p = at(t); return [p.x, p.y, 80, 50]; } },
  under: ({ c, t }) => {
    K.pot(c, 1, t);
    K.scatter(c, t, AT.gust, true);
    K.soil(c, 1 - K.clamp((t - AT.gust) / 0.4));
  },
  over: (api) => {
    const { c, t } = api;
    // The bucket waits on the left, then slides under KOKO just before the landing.
    const slide = K.clamp((t - AT.fly) / 1);
    K.pail(c, K.lerp(560, SEAT - 30, slide), K.FLOOR - Math.sin(slide * Math.PI) * 190);
    if (t < AT.grab) K.broom(c, 940, K.FLOOR, 0.16);
    else if (t < AT.gust) K.heldBroom(c, api, 90);
    else {
      const p = K.clamp((t - AT.gust) / 1.4);
      K.broom(c, K.lerp(960, 1560, p), K.lerp(K.FLOOR, K.FLOOR - 6, p) - Math.sin(p * Math.PI) * 480, p * (Math.PI * 4 + 1.5));
    }
    const p = at(t);
    K.leaf(c, p.x, p.y, p.rot);
    K.scatter(c, t, AT.gust);
    K.swirl(c, 990, 890, t, power(t), 210);
  },
  fx: [[AT.sit, "land", "koko"]],
  sfx: [[0.3, "koko_angry"], [4.9, "n_leaves"], [AT.gust, "n_whoosh", { gain: 1, rate: 0.75 }],
    [AT.gust + 0.2, "n_leaves", { gain: 0.9 }], [AT.fly, "n_fall"], [8.6, "stars", { gain: 0.6 }], [10.6, "koko_grumble", { gain: 0.6 }]],
  shots: K.shotsOf("s03"),
}), [...K.strokes(AT.sweep, AT.gust, 5, "broom", 0.6), ...K.strokes(AT.copy, 6.8, 14, "swish", 0.35), [4.2, "gust", 0.45], [5.6, "gust", 0.8], [AT.gust, "whirl", 0.5], [AT.fly, "wings", 0.55], [7.2, "soil", 0.5], [AT.gust + 1.4, "drop", 0.5], [AT.sit, "pail", 0.7]], { quiet: [[AT.fly, 12]] });
