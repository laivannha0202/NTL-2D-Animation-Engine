// Try 2: KOKO claps the bucket over the leaf, BIBI dives in to help and hits the flower pot.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { stomp: 0.2, grab: 1.7, run: 2.2, leap: 2.9, bump: 4.0, miss: 4.4, down: 5.6, take: 6.2, shrug: 9.6, fume: 10.7 };
const LEAF = [[0, K.SPOT, 908, 0.1], [AT.bump, K.SPOT, 908, 0.1], [4.5, 960, 640, -3, "outQuad"], [5.3, 930, 915, -6.1, "inQuad"]];
const at = (t) => K.leafAt(t, LEAF);
const carried = (t) => t >= AT.grab && t < AT.down;

export default K.recorded(scene({
  id: "s02-up-xo",
  duration: K.durationOf("s02"),
  set: house,
  motion: 3,
  music: [[0, "sneaky", 100, { to: 4.0 }], [7.6, "sneaky", 100, { fadeIn: 0.4 }]],
  cast: [
    {
      who: "koko", y: K.FLOOR, z: 903,
      x: [[0, 540], [AT.run, 540], [AT.miss, 850, "inQuad"], [7.4, 850], [8.4, 790]],
      yaw: 0.75,
      watch: [[0, "leaf"], [AT.bump, "bibi"], [AT.take, "soil"], [AT.shrug, "bibi"]],
      face: [[0, "angry"], [AT.bump, "surprised"], [AT.down, "confused"], [AT.take, "surprised"], [AT.shrug, "angry"]],
      acts: [[AT.stomp, AT.grab, A.angry()], [AT.grab, AT.miss, K.holdOut], [AT.miss, AT.miss + 0.9, C.squash(0.2, "n_thud")], [AT.take, AT.take + 1.6, C.doubleTake()], [AT.fume, 11.9, A.angry()]],
    },
    {
      who: "bibi", y: K.FLOOR, z: 900,
      x: [[0, 850], [AT.leap, 850], [AT.bump, 1170, "inQuad"], [7.4, 1170], [8.2, 1180]],
      yaw: [[0, -0.75], [2.4, -0.75], [AT.leap, 0.75], [6.4, 0.75], [7.0, -0.75]],
      watch: [[0, "koko"], [AT.leap, "leaf"], [6.6, "soil"], [AT.shrug - 0.5, "koko"]],
      face: [[0, "confused"], [2.0, "happy"], [AT.bump, "surprised"], [6.0, "confused"], [AT.shrug, "smug"]],
      acts: [[2.3, AT.leap, A.windup()], [AT.leap, 3.9, A.jump(70, 0.55)], [AT.bump, AT.bump + 0.9, C.squash(0.26, null)], [5.0, 6.0, A.shake()], [AT.shrug, AT.shrug + 1.3, K.pose(() => ({ hands: [[-88, -132, 30], [88, -132, 30]], tilt: 0.22, ears: 0.4 }))]],
    },
  ],
  things: {
    leaf: (t) => { const p = at(t); return [p.x, p.y, 80, 50]; },
    soil: () => [990, 920, 300, 60],
  },
  fx: [[AT.leap, "takeoff", "bibi"], [3.6, "skid", "bibi"], [AT.bump, "bump", "bibi"]],
  under: ({ c, t }) => K.pot(c, K.clamp((t - AT.bump) / 0.35), t),
  middle: ({ c, t }) => K.soil(c, K.clamp((t - AT.bump - 0.1) / 0.5)),
  over: (api) => {
    const { c, t } = api;
    if (carried(t)) {
      const [ax, ay] = api.hand("koko", 0), [bx, by] = api.hand("koko", 1);
      const lift = K.clamp((t - AT.grab) / 0.3);
      // Upside down once it is over the path.
      const flip = K.clamp((t - AT.run) / 0.6);
      c.save(); c.translate(K.lerp(K.BUCKET, (ax + bx) / 2 + 30, lift), K.lerp(K.FLOOR - 44 * K.PAIL_SCALE, (ay + by) / 2, lift)); c.rotate(Math.PI * flip); K.pail(c, 0, 44 * K.PAIL_SCALE); c.restore();
    } else K.pail(c, t < AT.grab ? K.BUCKET : 660, K.FLOOR);
    K.broom(c, 440, K.FLOOR, -0.14);
    const p = at(t);
    K.leaf(c, p.x, p.y, p.rot);
  },
  sfx: [[0.3, "koko_grumble"], [AT.run + 0.2, "n_whoosh"], [AT.bump + 0.2, "n_leaves"], [4.6, "bibi_gasp"], [AT.shrug + 0.2, "bibi_giggle"], [AT.fume, "koko_angry"]],
  shots: K.shotsOf("s02"),
}), [[AT.grab, "pail", 0.4], [AT.bump, "pot", 0.7], [AT.bump + 0.12, "soil", 0.6], [AT.bump + 0.5, "soil", 0.4], [AT.miss, "pail", 0.55], [AT.down, "pail", 0.35]]);
