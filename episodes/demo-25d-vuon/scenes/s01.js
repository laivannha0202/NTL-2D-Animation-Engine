// Demo A: KOKO comes from the far end of the lawn, picks up the broom and sweeps three leaves
// together; BIBI races past, the gust in her wake takes them, and one comes back on his head.
// Checks: depth and size, planted feet into the picture, grip, cast shadows, wind, occlusion.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { headOf } from "../../../src/story/motion2.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../../tap-01/common.js";

const FLOOR = 892;
const AT = { walk: 0.5, there: 5.0, take: 5.9, sweep: 6.4, race: 8.7, gust: 9.3, done: 9.35, away: 10.2, stare: 9.9, land: 11.7, sigh: 12.3 };
// Three leaves, swept from where they lie to a heap at x = 900.
const LEAVES = [[1010, 908, 0.3], [960, 922, -0.8], [1060, 926, 1.4]];
const push = (t) => K.kf(t, [[AT.sweep + 0.3, 0], [AT.race + 0.2, 1]]);
const lying = ([x, y, rot], i) => (t) => [K.lerp(x, 900 + i * 22, push(t)), y - 3 * Math.abs(Math.sin(t * 5)) * (push(t) > 0 && push(t) < 1 ? 1 : 0), rot - 2.4 * push(t)];
const leafProp = (path, more = {}) => ({ draw: (c, s) => K.leaf(c, s.x, s.y, s.rot, 0.72), z: 906, box: [52, 30], weight: 0.05, material: "leaf", floor: FLOOR + 14, path, ...more });

export default scene({
  id: "s01",
  duration: 14,
  set: house,
  look: "summerMorning",
  motion: 3,
  wind: 1,
  ambience: "garden",
  deep: { leaves: true },
  transitionIn: "iris", transitionOut: "iris", irisAt: [0.5, 0.45],
  music: [[0, "morning", 100, { to: 8.6, fadeOut: 0.2 }], [AT.race, "chase", 150, { to: 10.0, fadeOut: 0.3 }], [AT.sigh, "oops", 96, { fadeIn: 0.1 }]],
  cast: [
    {
      // From behind the bush by the house, 1000 px back, to the front of the lawn.
      who: "koko", y: FLOOR, run: false,
      x: [[0, 1880], [AT.walk, 1880], [AT.there, 1190]],
      depth: [[0, 980], [AT.walk, 980], [AT.there, 0]],
      yaw: [[0, -0.35], [AT.there - 0.6, -0.3], [AT.there + 0.1, -0.75]],
      watch: [[0, "path"], [3.6, "broom"], [AT.sweep, "heap"], [AT.race - 0.1, "bibi"], [AT.gust + 0.2, "last"]],
      face: [[0, "happy"], [AT.race, "surprised"], [AT.gust + 0.5, "panic"], [AT.land + 0.15, "tired"]],
      acts: [[AT.sweep, AT.race, A.sweep()], [AT.stare, AT.stare + 1.2, C.take()], [AT.sigh, 14, A.droop(0.7)]],
    },
    {
      who: "bibi", from: AT.race - 0.3, y: 930, z: 931, x: [[AT.race - 0.7, -330], [AT.race + 1.8, 2050, "linear"]], yaw: 1.3, face: "happy",
    },
  ],
  props: {
    broom: K.broomProp([
      { t: 0, at: [1010, FLOOR + 6, 1.5] },
      { t: AT.take, reach: 0.55, by: "koko", hold: K.inWings(-84), over: 0.5, sound: "n_cloth", opts: { gain: 0.35 } },
      { t: AT.done, by: "koko", hold: K.inWings(-60, () => 14), over: 0.5 },
    ]),
    leafA: leafProp([{ t: 0, at: lying(LEAVES[0], 0) }, { t: AT.gust, fall: [1650, 915, 9], arc: 420, over: 2.1, mute: "lá rơi trên cỏ" }]),
    leafB: leafProp([{ t: 0, at: lying(LEAVES[1], 1) }, { t: AT.gust + 0.05, fall: [1480, 934, -7], arc: 300, over: 1.8, mute: "lá rơi trên cỏ" }]),
    // This one goes up, turns round and settles on his head.
    last: leafProp([{ t: 0, at: lying(LEAVES[2], 2) }, { t: AT.gust + 0.1, by: "koko", hands: [], over: AT.land - AT.gust - 0.1, arc: 250, hold: (s) => { const h = headOf(s); return [h.x + 6, h.y - h.ry - 6, -0.25]; } }], { z: 960, arms: false }),
  },
  things: { path: () => [1000, 880, 200, 60], heap: () => [930, 900, 140, 60] },
  sfx: [[2.6, "koko_quack", { gain: 0.35, x: 1300, k: 0.7 }], ...[0, 0.63, 1.26, 1.89].map((d) => [AT.sweep + 0.2 + d, "rustle", { gain: 0.3 }]), [AT.race + 0.2, "bibi_laugh", { gain: 0.6 }], [AT.gust, "n_whoosh", { gain: 0.8 }], [AT.gust + 0.1, "n_leaves", { gain: 0.8 }], [AT.stare + 0.05, "koko_gasp", { gain: 0.6 }], [AT.land, "n_tick", { gain: 0.7 }], [AT.sigh + 0.1, "koko_grumble", { gain: 0.6 }]],
  shots: [
    // Where we are, and somebody small far off.
    { t: 0, x: 1090, y: 600, zoom: 1.08, to: { x: 1150, y: 640, zoom: 1.3 }, see: ["koko"], v: { x: 1290, w: 900, to: { x: 1240, w: 760 } } },
    // Along with him to the broom, and the sweeping.
    { t: 4.2, follow: ["koko"], rig: { dead: 30, lead: 60, damp: 0.7 }, y: 700, min: 1.5, zoom: 1.75, see: ["koko", "broom"], v: { follow: ["koko"], rig: { dead: 20, damp: 0.6 }, min: 640, max: 700, see: ["koko"] } },
    // Wide enough for the race and the gust.
    { t: AT.race - 0.35, x: 1080, y: 640, zoom: 1.22, see: ["koko"], v: { x: 1130, w: 860 } },
    // How it landed.
    { t: 11.0, x: 1190, y: 600, zoom: 1.9, to: { zoom: 2.05 }, see: ["koko"], v: { x: 1190, w: 600, to: { w: 560 } } },
  ],
});
