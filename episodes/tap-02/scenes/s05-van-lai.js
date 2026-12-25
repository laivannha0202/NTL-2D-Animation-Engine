// Ending gag: BRUNO kindly closes the jug again, as tight as before. TORO has no words.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { nod: 0.2, take: 0.8, cap: 1.3, screw: [1.7, 2.5, 3.3], proud: 4.2, stare: 4.4, blinks: [5.0, 5.4], sink: 5.8 };
const heave = K.pulls(AT.screw, 0.5);
const turned = (t) => AT.screw.reduce((a, at) => a + 1.3 * K.clamp((t - at) / 0.35), 0);

export default K.recorded(scene({
  id: "s05-van-lai",
  duration: K.durationOf("s05"),
  set: kitchen,
  motion: 3,
  transitionOut: "iris",
  irisAt: [0.47, 0.56],
  music: [[0, "morning", 112, { to: 3.3, fadeOut: 0.05 }]],
  split: 885,
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902, x: [[0, 845]],
      yaw: 0.75,
      watch: [[0, "bruno"], [AT.cap, "jug"]],
      face: [[0, "happy"], [AT.screw[0] + 0.3, "confused"], [AT.screw[2], "surprised"], [AT.sink - 0.1, "tired"]],
      acts: [[AT.screw[2] + 0.3, AT.sink, C.eyePop()], [4.9, 5.7, A.blinks(...AT.blinks)], [AT.sink, 9.6, K.pose((t) => ({ retract: 0.98 * K.kf(t, [[AT.sink, 0], [6.9, 1]]), hands: [[-56, -58, 10], [56, -58, 10]] }))]],
    },
    {
      who: "bruno", y: K.BACK, z: 868, x: [[0, 1075]],
      yaw: -0.75,
      watch: [[0, "toro"], [AT.take, "jug"], [AT.proud, "toro"]],
      face: [[0, "happy"], [AT.screw[0], "normal"], [AT.proud, "happy"]],
      acts: [[AT.nod, 0.8, A.pose({ tilt: 0.12 })], [AT.take, 4.0, K.bearHug(heave)], [AT.proud, 6.2, A.clap()]],
    },
    {
      who: "pipo", z: 906, y: 900, x: [[0, 1150]], air: [[0, 62]], perch: [[-1, 14]],
      yaw: -0.75,
      watch: [[0, "bruno"], [AT.stare, "toro"]],
      face: [[0, "happy"], [AT.screw[1], "surprised"], [AT.stare, "confused"]],
      acts: [[4.6, 6.4, A.pose({ tilt: 0.35 })]],
    },
  ],
  things: {
    jug: () => [K.JUG, 785, 100, 120],
  },
  middle: (api) => {
    const { c, t } = api;
    K.table(c);
    K.ware(c, { t, fill: [0.12, 0.12], hop: 0.18 * heave(t), tool: false });
    const p = K.clamp((t - AT.take) / (AT.cap - AT.take)), closed = p >= 1;
    K.jug(c, K.JUG + 2 * heave(t) * Math.sin(t * 45), K.TOP, { fill: 0.45, closed, turn: turned(t) });
    if (!closed) K.lid(c, K.lerp(1192, K.JUG, p), K.lerp(K.TOP, K.TOP - 94, p) - Math.sin(p * Math.PI) * 60);
    if (t > AT.take && t < 4.1) K.armsOver(c, api.actor("bruno"), ["armL", "handL", "armR", "handR"], t);
  },
  sfx: [[0.3, "bruno_yum"], [AT.screw[0] + 0.1, "bruno_hmm", { gain: 0.5 }], [AT.proud, "bruno_cheer", { gain: 0.6 }], ...AT.blinks.map((at) => [at, "blink", { gain: 1 }]), [AT.sink + 0.2, "toro_hum", { gain: 0.8, rate: 0.75 }], [7.2, "pipo_tweet", { gain: 0.5 }]],
  shots: K.shotsOf("s05"),
}), [[AT.take, "cloth", 0.35], [AT.cap, "tap", 0.5], ...AT.screw.flatMap((at) => [[at, "crack", 1], [at + 0.05, "strain", 0.3]]), [AT.sink + 0.1, "cloth", 0.4], [6.9, "cup", 0.4], [7.8, "pop", 0.5]]);
