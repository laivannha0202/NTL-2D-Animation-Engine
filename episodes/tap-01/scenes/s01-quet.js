// Calm opening and try 1: KOKO sweeps the single leaf into the bucket, BIBI "helps".
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { sweep: 1.4, flick: 4.3, inside: 5.0, step: 5.0, adjust: 6.4, door: 6.6, out: 6.9, arrive: 8.2, swing: 9.4, gust: 9.6, land: 11.3, spin: 11.4 };
const LEAF = [[0, K.SPOT, 908, 0.1], [2.0, K.SPOT, 908, 0.1], [AT.flick, 790, 905, -0.5], [4.65, 740, 660, -2.4, "outQuad"], [AT.inside, K.BUCKET, 780, -3.6, "inQuad"],
  [AT.gust, K.BUCKET, 780, -3.6], [10.2, 760, 470, -7, "outQuad"], [10.8, 960, 560, -10], [AT.land, K.SPOT, 908, -12.47, "inQuad"]];
const at = (t) => K.leafAt(t, LEAF);
const sweeping = (t) => t >= 1.2 && t < AT.flick + 0.3;

export default K.recorded(scene({
  id: "s01-quet",
  duration: K.durationOf("s01"),
  set: house,
  motion: 3,
  transitionIn: "iris",
  music: [[0, "morning", 104, { to: 9.2, fadeOut: 0.3 }], [12.6, "sneaky", 100, { fadeIn: 0.5 }]],
  cast: [
    {
      who: "koko", y: K.FLOOR, z: 903,
      x: [[0, 1280], [AT.sweep, 1180], [AT.flick, 930], [AT.step, 930], [6.2, 540]],
      yaw: [[0, -0.75], [AT.step, -0.75], [AT.step + 0.4, -1.2], [5.8, -1.2], [6.6, 0.75]],
      watch: [[0, "leaf"], [AT.arrive - 0.6, "bibi"], [AT.gust, "leaf"]],
      face: [[0, "normal"], [AT.inside, "happy"], [AT.arrive, "normal"], [AT.gust, "surprised"], [12.8, "confused"]],
      acts: [[AT.sweep, AT.flick + 0.3, A.sweep()], [AT.adjust, AT.adjust + 1.5, A.adjustGlasses()], [9.9, 11.2, C.take()], [AT.spin, AT.spin + 1.3, A.spin(1)]],
    },
    {
      who: "bibi", from: AT.out, z: 900,
      x: [[AT.out, 1005], [AT.arrive, 850, "outQuad"]],
      y: [[AT.out, 862], [AT.arrive, K.FLOOR]],
      yaw: [[AT.out, -0.5], [AT.arrive - 0.3, -0.75]],
      watch: [[AT.out, "leaf"], [12.2, "koko"]],
      face: [[0, "happy"], [AT.arrive, "smug"], [AT.swing, "happy"], [11.5, "confused"]],
      acts: [[AT.arrive + 0.05, AT.arrive + 0.75, A.scheme()], [8.95, AT.swing, A.windup()], [AT.swing, 10.7, K.fan(0.85, 13)], [12.5, 13.9, A.look(-0.6, 0.2, 0.18)]],
    },
  ],
  things: {
    leaf: (t) => { const p = at(t); return [p.x, p.y, 80, 50]; },
    bucket: () => [K.BUCKET, 850, 100, 110],
    bibi_door: () => [1005, 760, 170, 280],
  },
  under: ({ c, t }) => {
    K.openDoor(c, K.clamp((t - AT.door) / 0.25) - K.clamp((t - 8.4) / 0.3));
    K.pot(c, 0, t);
  },
  over: (api) => {
    const { c, t } = api;
    const p = at(t);
    const inside = t >= AT.inside && t < AT.gust;
    if (inside) K.leaf(c, p.x + 8, p.y - 10, p.rot, 0.8);
    K.pail(c, K.BUCKET, K.FLOOR);
    if (sweeping(t)) K.heldBroom(c, api, -80);
    else K.broom(c, t < AT.flick ? 1360 : 440, K.FLOOR, t < AT.flick ? 0.2 : -0.14);
    if (!inside) K.leaf(c, p.x, p.y, p.rot);
    K.swirl(c, 790, 830, t, K.clamp((t - AT.swing) / 0.2) - K.clamp((t - 10.4) / 0.4), 130);
  },
  sfx: [[AT.flick, "n_leaves", { gain: 0.5 }], [AT.out + 0.1, "bibi_chirp"], [AT.gust, "n_whoosh", { gain: 0.9, rate: 0.85 }],
    [AT.gust + 0.1, "n_leaves"], [AT.land, "n_leaves", { gain: 0.4 }], [11.5, "koko_quack"], [12.7, "bibi_chirp", { gain: 0.6 }]],
  shots: K.shotsOf("s01"),
}), [...K.strokes(AT.sweep, AT.flick + 0.3, 5, "broom", 0.55), [AT.door, "door", 0.6], [8.5, "door", 0.6], [AT.inside, "pail", 0.12], ...K.strokes(AT.swing, 10.5, 13, "swish", 0.5), [AT.swing, "gust", 0.4]]);
