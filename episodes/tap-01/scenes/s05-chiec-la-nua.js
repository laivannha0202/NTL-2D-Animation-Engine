// Ending gag: a second tiny leaf, BIBI raises the tail again, KOKO dives to hold it; they laugh and the picture closes on them.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { adjust: 0.2, fall: 1.8, land: 4.2, pop: 4.4, windup: 4.8, gasp: 4.9, lunge: 5.2, grab: 5.95, relief: 6.8, laugh: 7.2 };
const LEAF = [[0, 990, 260, 0], [AT.fall, 990, 260, 0], [2.4, 1060, 420, 0.9], [3.0, 950, 570, -0.8], [3.6, 1050, 730, 0.9], [AT.land, K.SPOT, 908, 0.1, "outQuad"]];
const at = (t) => K.leafAt(t, LEAF);

export default K.recorded(scene({
  id: "s05-chiec-la-nua",
  duration: K.durationOf("s05"),
  set: house,
  look: "summerMorning",
  wind: 0.6,
  motion: 3,
  // Some time later: a gust of leaves carries the picture over to the tidied path.
  transitionIn: { type: "leaves", duration: 0.45, direction: -1 },
  lapse: "đã dọn xong, chổi và xô về chỗ",
  transitionOut: "iris",
  irisAt: [0.48, 0.5],
  music: [[0, "morning", 104, { to: AT.fall, fadeOut: 0.3 }], [6.3, "party", 118, { fadeIn: 0.2, to: 8.7, fadeOut: 0.5 }]],
  cast: [
    {
      who: "koko", y: K.FLOOR, z: 899,
      x: [[0, 560], [AT.lunge, 560], [AT.grab, 655, "inOutSine"]],
      yaw: 0.75,
      watch: [[0, "path"], [2.4, "leaf"], [AT.pop, "bibi"]],
      face: [[0, "smug"], [2.6, "surprised"], [3.4, "normal"], [AT.gasp, "panic"], [AT.relief, "tired"], [AT.laugh, "happy"]],
      acts: [[AT.adjust, 1.7, A.adjustGlasses()], [AT.gasp, AT.lunge, K.pose(() => ({ sy: 0.9, sx: 1.04, tilt: -0.1 }))], [AT.grab - 0.25, 9.5, K.clutch], [AT.laugh, 9, A.pose({ tilt: 0.05 })]],
    },
    {
      // Trotting back from the house to stand by him.
      who: "bibi", y: K.FLOOR,
      x: [[0, 1040], [1.35, 885]],
      depth: [[0, 270], [1.35, 0]],
      yaw: [[0, -0.35], [1.15, -0.5], [1.75, 0.75]],
      watch: [[0, "koko"], [2.2, "leaf"], [6.0, "koko"]],
      face: [[0, "happy"], [AT.pop, "smug"], [AT.grab, "surprised"], [AT.laugh, "happy"]],
      acts: [[AT.pop, AT.pop + 0.8, C.eyePop()], [AT.windup, AT.windup + 0.45, A.windup()], [AT.windup + 0.3, AT.grab, K.fan(0.75, 15)], [AT.grab, AT.laugh, K.pose((t) => ({ tail: 0.05 * Math.sin(t * 34) }))], [AT.laugh, 9, A.laugh()], [AT.laugh, 9.5, K.pose(() => ({ tail: 0 }))]],
    },
  ],
  props: {
    ...K.potProp(),
    broom: K.broomProp([{ t: 0, at: [440, K.FLOOR, -0.14] }]),
    pail: K.pailProp([{ t: 0, at: K.stood(400) }], () => 1),
  },
  things: {
    leaf: (t) => { const p = at(t); return [p.x, p.y, 60, 40]; },
    path: () => [K.SPOT, 920, 200, 60],
  },
  fx: [[AT.lunge, "takeoff", "koko"], [AT.grab - 0.1, "skid", "koko"]],
  over: ({ c, t, actor }) => {
    // BIBI's tail stands in front of KOKO's body; the wings close over it.
    if (t >= AT.grab - 0.1) K.armsOver(c, actor("koko"), ["wingR", "wingL"], t);
    // Small and far under the eaves, nearer with every swing.
    if (t >= AT.fall) { const p = at(t); K.leaf(c, p.x, p.y, p.rot, K.kf(t, [[AT.fall, 0.36], [AT.land, 0.68]])); }
  },
  sfx: [[AT.fall + 0.2, "whistle_down", { gain: 0.45, on: "leaf" }], [AT.pop + 0.3, "bibi_chirp"], [AT.gasp, "koko_gasp"], [AT.lunge, "n_whoosh", { on: "koko" }], [AT.grab, "koko_quack"], [AT.laugh + 0.1, "bibi_giggle"], [8.1, "n_chime", { gain: 0.8 }]],
  shots: K.shotsOf("s05"),
}), [[AT.land, "leaves", 0.2, undefined, { on: "leaf" }], ...K.strokes(AT.windup + 0.3, AT.grab, 15, "swish", 0.5, "bibi"), [AT.grab, "brush", 0.6, undefined, { on: "bibi" }], [AT.grab + 0.35, "cloth", 0.4, undefined, { on: "koko" }], [AT.laugh + 0.5, "quack", 0.35, undefined, { on: "koko" }], [8.8, "pop", 0.5]]);
