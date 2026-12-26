// Calm opening and try 1: KOKO sweeps the single leaf into the bucket, BIBI "helps".
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { take: 1.0, sweep: 1.4, flick: 4.3, inside: 5.0, step: 5.0, place: 6.3, adjust: 7.1, door: 6.6, out: 6.9, arrive: 8.2, swing: 9.4, gust: 9.6, land: 11.3, spin: 11.4 };
const LEAF = [[0, K.SPOT, 908, 0.1], [2.0, K.SPOT, 908, 0.1], [AT.flick, 790, 905, -0.5], [4.65, 740, 660, -2.4, "outQuad"], [AT.inside, K.BUCKET, 780, -3.6, "inQuad"],
  [AT.gust, K.BUCKET, 780, -3.6], [10.2, 760, 470, -7, "outQuad"], [10.8, 960, 560, -10], [AT.land, K.SPOT, 908, -12.47, "inQuad"]];
const at = (t) => K.leafAt(t, LEAF);

export default K.recorded(scene({
  id: "s01-quet",
  duration: K.durationOf("s01"),
  set: house,
  look: "summerMorning",
  wind: 0.8,
  motion: 3,
  transitionIn: "iris",
  music: [[0, "morning", 104, { to: 9.2, fadeOut: 0.3 }], [12.6, "sneaky", 100, { fadeIn: 0.5 }]],
  cast: [
    {
      // Out of the round door, over the lawn from the house to KOKO, larger with every step.
      who: "bibi", from: AT.out, y: K.FLOOR, run: false,
      x: [[AT.out, 1021], [7.5, 1010], [AT.arrive, 850]],
      depth: [[AT.out, 330], [AT.arrive, 0, "inOutSine"]],
      yaw: [[AT.out, -0.15], [7.4, -0.5], [AT.arrive - 0.2, -0.75]],
      watch: [[AT.out, "leaf"], [AT.arrive - 0.4, "koko"], [8.8, "leaf"], [12.2, "koko"]],
      face: [[0, "happy"], [AT.arrive, "smug"], [AT.swing, "happy"], [11.5, "confused"]],
      acts: [[AT.arrive + 0.05, AT.arrive + 0.75, A.scheme()], [8.95, AT.swing, A.windup()], [AT.swing, 10.7, K.fan(0.85, 13)], [12.5, 13.9, A.look(-0.6, 0.2, 0.18)]],
    },
    {
      // From behind the flower pot to the broom.
      who: "koko", y: K.FLOOR,
      x: [[-0.6, 1300], [0.8, 1200], [AT.sweep, 1180], [AT.flick, 930], [AT.step, 930], [6.2, 540]],
      depth: [[-0.6, 140], [0.8, 0]],
      yaw: [[0, -0.75], [AT.step, -0.75], [AT.step + 0.4, -1.1], [AT.place + 0.4, -0.95], [AT.adjust + 0.3, 0.75]],
      watch: [[0, "leaf"], [0.4, "broom"], [AT.sweep - 0.1, "leaf"], [AT.place - 0.4, "broom"], [AT.adjust, "bucket"], [AT.arrive - 0.6, "bibi"], [AT.gust, "leaf"]],
      face: [[0, "normal"], [AT.inside, "happy"], [AT.arrive, "normal"], [AT.gust, "surprised"], [12.8, "confused"]],
      acts: [[AT.take, AT.sweep, A.crouch(0.35)], [AT.take, AT.flick + 0.3, A.sweep()], [AT.flick + 0.3, AT.place + 0.2, K.inFront], [AT.adjust, AT.adjust + 1.5, A.adjustGlasses()], [9.9, 11.2, C.take()], [AT.spin, AT.spin + 1.3, A.spin(1)]],
    },
  ],
  props: {
    ...K.potProp(),
    pail: K.pailProp([{ t: 0, at: K.stood(K.BUCKET) }]),
    broom: K.broomProp([
      { t: 0, at: [1108, K.FLOOR, 0.1] },
      { t: AT.take, by: "koko", hold: K.inWings(-80), over: 0.45, sound: "cloth", opts: { gain: 0.3 } },
      // Carried across the lawn with the bristles off the grass.
      { t: AT.flick + 0.3, by: "koko", hold: K.inWings(-52, () => 26), over: 0.5 },
      { t: AT.place, at: [440, K.FLOOR, -0.14], over: 0.45, sound: "drop", opts: { gain: 0.22 } },
    ]),
  },
  things: {
    leaf: (t) => { const p = at(t); return [p.x, p.y, 80, 50]; },
    bucket: () => [K.BUCKET, 850, 100, 110],
    bibi_door: () => [1005, 760, 170, 280],
  },
  under: ({ c, t }) => {
    K.openDoor(c, K.clamp((t - AT.door) / 0.25) - K.clamp((t - 8.4) / 0.3));
  },
  over: ({ c, t }) => {
    const p = at(t), inside = t >= AT.inside && t < AT.gust;
    // In the pail: only what sticks out over the rim.
    if (inside) { c.save(); c.beginPath(); c.rect(p.x - 90, p.y - 90, 180, 90); c.clip(); K.leaf(c, p.x + 8, p.y - 10, p.rot, 0.8); c.restore(); }
    // Blown out, it goes round through the back of the garden, small, and comes down in front.
    if (!inside) K.leaf(c, p.x, p.y, p.rot, 1 - 0.34 * Math.sin(Math.PI * K.clamp((t - AT.gust) / (AT.land - AT.gust))));
    K.swirl(c, 790, 830, t, K.clamp((t - AT.swing) / 0.2) - K.clamp((t - 10.4) / 0.4), 130);
  },
  sfx: [[AT.flick, "n_leaves", { gain: 0.5, on: "leaf" }], [AT.out + 0.1, "bibi_chirp"], [AT.gust, "n_whoosh", { gain: 0.9, rate: 0.85, on: "bibi" }],
    [AT.gust + 0.1, "n_leaves", { on: "leaf" }], [AT.land, "n_leaves", { gain: 0.4, on: "leaf" }], [11.5, "koko_quack"], [12.7, "bibi_chirp", { gain: 0.6 }]],
  shots: K.shotsOf("s01"),
}), [...K.strokes(AT.sweep, AT.flick + 0.3, 5, "broom", 0.55, "broom"), [AT.door, "door", 0.6, undefined, { on: "bibi_door" }], [8.5, "door", 0.6, undefined, { on: "bibi_door" }], [AT.inside, "pail", 0.12, undefined, { on: "pail" }], ...K.strokes(AT.swing, 10.5, 13, "swish", 0.5, "bibi"), [AT.swing, "gust", 0.4, undefined, { on: "bibi" }]]);
