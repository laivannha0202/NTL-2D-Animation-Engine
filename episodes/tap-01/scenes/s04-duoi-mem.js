// Reversal: BIBI owns up, rights the pot and sweeps everything into the bucket with the soft tail.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { house } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { pop: 1.0, sigh: 2.0, pot: 3.6, back: 4.5, sweep: 5.3, toss: 8.6, done: 9.1, clap: 9.4, hug: 11.2 };
const PAIL = 640, STROKE = 0.55, STROKES = 6;
// BIBI backs toward the pail with the tail leading. One stroke: the tail swings down and out,
// pushing the heap one length on, then lifts while the feet catch up.
const EDGE = [1200, 736], FROM = 1440, TO = 985;
const push = (t) => { const n = K.clamp((t - AT.sweep) / STROKE, 0, STROKES), k = Math.min(Math.floor(n), STROKES - 1); return (k + K.kf(n - k, [[0.12, 0], [0.5, 1]])) / STROKES; };
const edge = (t) => K.lerp(EDGE[0], EDGE[1], push(t));
const beat = (t) => K.clamp((t - AT.sweep) / STROKE, 0, STROKES) % 1;
const tailAt = (t) => (t < AT.sweep + STROKE * STROKES ? K.kf(beat(t), [[0, 0.5], [0.5, 1.12], [1, 0.5]]) : K.kf(t, [[AT.toss - 0.02, 0.5], [AT.toss + 0.12, 1.15], [AT.toss + 0.36, 0.1, "outQuad"]]));
const PUSHES = Array.from({ length: STROKES }, (_, k) => AT.sweep + k * STROKE + 0.1);

export default K.recorded(scene({
  id: "s04-duoi-mem",
  duration: K.durationOf("s04"),
  set: house,
  look: "summerMorning",
  wind: 0.7,
  motion: 3,
  transitionOut: { type: "leaves", duration: 0.45, direction: -1 },
  music: [[3.6, "morning", 92, { fadeIn: 0.8 }]],
  cast: [
    {
      who: "koko", z: 903,
      x: [[0, 700], [1.7, 700], [2.6, 540], [AT.hug - 0.4, 540], [AT.hug + 0.4, 725, "inOutSine"]],
      y: K.FLOOR,
      yaw: [[0, 0.75], [1.6, 0.75], [1.9, -1.2], [2.6, -1.2], [3.0, 0.75]],
      watch: [[0, "bibi"], [AT.done - 0.2, "bucket"], [AT.clap, "bibi"]],
      face: [[0, "tired"], [AT.sigh, "sad"], [AT.sweep + 0.6, "confused"], [7.4, "surprised"], [AT.clap, "happy"]],
      acts: [[-0.6, AT.pop, K.pose(K.stuck)], [0.2, AT.pop, A.shake()], [AT.pop - 0.1, 1.7, K.pose((t) => ({ lift: 120 * Math.sin(K.clamp((t - AT.pop) / 0.55) * Math.PI) }))], [AT.sigh, 3.6, K.sigh], [AT.done, AT.done + 0.9, C.eyePop()], [AT.clap, AT.hug - 0.4, A.clap()], [AT.hug, 13, K.embrace]],
    },
    {
      // Round behind the pot she has just stood up, then back past it in front, tail first.
      who: "bibi", y: K.FLOOR,
      depth: [[0, 0], [AT.back, 0], [4.88, 150], [AT.sweep - 0.05, 0]],
      x: [[0, 1180], [AT.back, 1180], [AT.sweep - 0.05, FROM], [AT.sweep + STROKE * STROKES, TO, "linear"], [AT.hug - 0.4, TO], [AT.hug + 0.4, 905]],
      yaw: [[0, -0.75], [3.2, -0.75], [3.6, 0.75], [AT.done, 0.75], [AT.done + 0.5, -0.75]],
      watch: [[0, "koko"], [2.0, "soil"], [AT.pot, "pot"], [AT.sweep, "heap"], [AT.done, "koko"]],
      face: [[0, "sad"], [AT.pot, "normal"], [AT.toss, "happy"]],
      acts: [[1.2, 3.4, K.droop], [AT.pot, 4.6, K.pose(() => ({ hands: [[-30, -92, 96], [30, -92, 96]], lean: 0.3, tail: 0.2 }))],
        [AT.sweep - 0.2, AT.done, K.pose((t) => ({ tail: tailAt(t), tailCurl: -0.35, lean: -0.06, hands: [[-70, -104, 34], [70, -104, 34]] }))], [AT.hug, 13, K.pose((t) => ({ hands: [[-70, -112, 70], [70, -112, 70]], tilt: -0.12, tail: 0.15 * Math.sin(t * 7) }))]],
    },
  ],
  props: {
    ...K.potProp((t) => 1 - K.clamp((t - AT.pot - 0.2) / 0.6)),
    broom: K.broomProp([{ t: 0, at: K.FALLEN }], 868),
    pail: K.pailProp([{ t: 0, at: K.stood(670) }, { t: AT.pop, at: K.stood(PAIL), over: 0.4, arc: 16, sound: "pail", opts: { gain: 0.3 } }], (t) => K.clamp((t - AT.toss - 0.3) / 0.35)),
  },
  things: {
    bucket: () => [PAIL, 850, 100, 110],
    soil: () => [990, 920, 300, 60],
    heap: (t) => [edge(t) - 50, 900, 120, 60],
  },
  under: ({ c, t }) => K.heap(c, edge(t), 0, PAIL, 0, true),
  over: ({ c, t }) => {
    K.heap(c, edge(t), K.clamp((t - AT.toss - 0.06) / 0.55), PAIL, t >= AT.sweep && t < AT.toss ? Math.sin(Math.PI * K.clamp((beat(t) - 0.12) / 0.5)) : 0);
  },
  sfx: [[AT.sigh + 0.2, "koko_grumble", { rate: 0.85, gain: 0.6 }], [2.8, "bibi_chirp", { rate: 0.75, gain: 0.5 }], [AT.done, "n_sparkle"], [AT.clap, "n_chime"], [AT.hug + 0.3, "bibi_giggle"]],
  shots: K.shotsOf("s04"),
}), [[0.3, "pail", 0.2, undefined, { on: "pail" }], [AT.pop, "pop", 0.8, undefined, { on: "koko" }], [AT.pot + 0.78, "pot", 0.5, undefined, { on: "pot" }], [AT.pot + 0.88, "soil", 0.25, undefined, { on: "pot" }], ...PUSHES.flatMap((t) => [[t, "brush", 0.6, undefined, { on: "heap" }], [t + 0.1, "leaves", 0.22, undefined, { on: "heap" }]]), [AT.toss, "swish", 0.5, undefined, { on: "heap" }], ...[[0.35, "soil", 0.5], [0.42, "pail", 0.25], [0.45, "leaves", 0.4]].map(([d, sound, gain]) => [AT.toss + d, sound, gain, undefined, { on: "pail" }])], { quiet: [[0, AT.pop + 0.5]] });
