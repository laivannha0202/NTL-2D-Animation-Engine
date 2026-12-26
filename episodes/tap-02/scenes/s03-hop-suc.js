// Try 3: everybody pulls. The jug wins, spins alone and stops with its lid still on.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { place: 1.5, think: 0.7, idea: 2.5, form: 3.9, burst: 8.2, still: 10.6, sigh: 11.6 };
const pull = (t) => (t >= AT.burst ? 0 : Math.max(K.pulls([4.6, 5.5])(t), K.clamp((t - 6.4) / 1.2)));
// The jug slows down on the table like a coin: angle and a small wandering circle.
const whirl = (t) => { const p = K.clamp((t - AT.burst) / (AT.still - AT.burst)); return { spin: 26 * (1 - (1 - p) ** 2.4), wander: (1 - p) * Math.min(1, p * 12), p }; };

const rattle = (t) => (t > AT.burst ? 0.5 * Math.exp(-3 * (t - AT.burst)) : 0);
const onTable = (t) => {
  if (t < AT.burst) return [K.JUG + 3 * pull(t) * Math.sin(t * 47), K.TOP, 0.02 * pull(t) * Math.sin(t * 39)];
  const w = whirl(t);
  return [K.JUG + 16 * w.wander * Math.sin(w.spin * 0.9), K.TOP + 3 * w.wander * Math.cos(w.spin * 0.9), 0.08 * w.wander * Math.sin(w.spin)];
};

export default K.recorded(scene({
  id: "s03-hop-suc",
  duration: K.durationOf("s03"),
  set: kitchen,
  look: "indoorDaylight",
  motion: 3,
  lapse: "Bruno từ tủ lạnh đi trở lại bàn",
  music: [[0, "sneaky", 104, { to: 3.8 }], [AT.form, "chase", 146, { to: AT.burst, fadeOut: 0.03 }]],
  split: 885,
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902,
      x: [[0, 640], [2.5, 640], [AT.form, 845], [AT.burst, 845], [AT.burst + 0.8, 640, "outQuad"]],
      yaw: 0.75,
      watch: [[0, "jug"], [AT.idea, "bruno"], [AT.form, "jug"]],
      face: [[0, "confused"], [AT.idea, "happy"], [AT.form + 0.5, "angry"], [7.2, "panic"], [AT.burst, "surprised"], [AT.still + 0.4, "tired"]],
      acts: [[AT.think, 2.3, A.think()], [AT.idea, 3.4, A.point()], [AT.form, AT.burst, K.wrenchLid(pull)], [AT.burst, AT.burst + 0.7, K.recoil], [AT.burst + 0.1, 9.9, K.shell(0.7)], [AT.sigh, 13.4, K.slump]],
    },
    {
      // Back from the fridge with the jug in his arms, out of the depth of the room.
      who: "bruno", y: K.BACK, run: false,
      depth: [[-0.8, 420], [AT.place - 0.2, 0]],
      x: [[-0.8, 1480], [AT.place - 0.2, 1060], [AT.burst, 1060], [AT.burst + 0.75, 1285, "outQuad"]],
      yaw: -0.75,
      watch: [[0, "jug"], [AT.idea, "toro"], [AT.form, "jug"]],
      face: [[0, "sad"], [AT.idea + 0.5, "happy"], [AT.form + 0.5, "angry"], [7.2, "panic"], [AT.burst, "surprised"], [AT.still + 0.4, "tired"]],
      acts: [[-0.6, AT.place + 0.2, K.bearHug(() => 0)], [AT.form, AT.burst, K.bearHug(pull)], [AT.form + 0.4, AT.burst, K.drive(pull)], [AT.burst + 0.35, 13.6, K.sit], [AT.burst + 0.55, AT.burst + 1.2, C.squash(0.2, null)], [AT.sigh, 13.4, A.pose({ tilt: 0.16 })]],
    },
    {
      who: "pipo", z: 906, y: 900,
      x: [[0, 1140], [3.5, 1140], [4.2, 908], [AT.burst, 908], [8.7, 1000, "outQuad"], [9.5, 1140]],
      air: [[0, 60], [3.5, 60], [4.2, 218], [AT.burst, 226], [8.7, 330, "outQuad"], [9.5, 60, "inOutSine"]],
      perch: [[-1, 3.4], [9.6, 14]],
      yaw: [[0, -0.75], [3.6, -0.75], [4.2, 0.75], [8.8, 0.75], [9.4, -0.75]],
      watch: [[0, "toro"], [AT.form, "jug"]],
      face: [[0, "normal"], [4.2, "happy"], [7.0, "angry"], [AT.burst, "surprised"], [9.9, "confused"]],
      // Round behind everybody's heads to the end of the wrench.
      depth: [[0, 0], [3.5, 0], [3.85, 210], [4.2, 0], [AT.burst, 0], [8.7, 260, "outQuad"], [9.5, 0]],
      acts: [[4.2, AT.burst, K.pose((t) => ({ lean: -0.12, lift: 12 * pull(t) + 3 * Math.sin(t * 40) * pull(t), feet: [[-12, 8, 0], [12, 8, 0]] }))], [10.8, 11.6, A.pose({ tilt: 0.35 })]],
    },
  ],
  props: {
    ...K.cups(rattle),
    jug: K.jugProp([
      { t: 0, by: "bruno", hold: (s, t) => { const j = K.hugged(s, 0.9 * (1 - K.clamp((t - 0.75) / 0.35))); return [j.x, j.y, 0.05 * Math.sin(t * 9)]; } },
      { t: AT.place - 0.35, at: onTable, over: 0.35, sound: "jug", opts: { gain: 0.6 } },
    ], { spin: (t) => (t < AT.burst ? 0 : whirl(t).spin * (8 * Math.PI) / 26), arms: (t) => (t < AT.place + 0.1 || (t > AT.form + 0.1 && t < AT.burst) ? ["bruno"] : []) }),
    fork: K.forkProp([{ t: 0, at: K.FORK }]),
  },
  things: {
    jug: () => [K.JUG, 785, 100, 120],
  },
  fx: [[AT.burst, "skid", "toro"], [AT.burst + 0.55, "bump", "bruno"]],
  middle: ({ c, t }) => {
    K.table(c);
    K.ware(c, { t, hop: rattle(t) });
  },
  over: (api) => {
    const { c, t } = api;
    if (t > AT.form + 0.1 && t < AT.burst) K.armsOver(c, api.actor("toro"), ["armL", "handL", "armR", "handR", "tool"], t);
  },
  sfx: [[AT.think + 0.2, "toro_hum", { gain: 0.6 }], [AT.idea, "n_chime", { gain: 0.6, on: "toro" }], [3.1, "bruno_yum", { gain: 0.7 }], [4.2, "pipo_tweet", { gain: 0.6 }], [6.6, "bruno_grr"], [11.7, "bruno_oh", { gain: 0.8, rate: 0.85 }], [12.3, "toro_hum", { gain: 0.5, rate: 0.85 }]],
  shots: K.shotsOf("s03"),
}), [...[[3.5, "wings", 0.35, "pipo"], [AT.form + 0.15, "click", 0.5], [4.6, "strain", 0.6], [5.5, "strain", 0.7], [6.4, "strain", 0.7], [6.9, "strain", 0.8], [7.4, "strain", 0.9], [7.8, "strain", 1], [AT.burst, "pop", 0.9], [AT.burst + 0.02, "snap", 0.6], [AT.burst + 0.1, "whirl", 0.55], [AT.burst + 0.55, "fall", 0.9, "bruno"], [AT.burst + 0.1, "rattle", 0.4, "cupB"], [8.9, "wings", 0.35, "pipo"], ...[8.9, 9.3, 9.65, 9.95, 10.2, 10.4, 10.55].map((at, i) => [at, "jug", 0.35 - i * 0.03])].map(([t, sound, gain, on = "jug"]) => [t, sound, gain, undefined, { on }])]);
