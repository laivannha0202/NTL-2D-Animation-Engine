// Try 2: BRUNO's strength. The lid holds, his feet do not: a bear turns into a spinning top.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { arrive: 2.1, hungry: 2.2, aside: 3.2, grip: 4.3, slip: 6.9, bump: 9.2, rattle: 9.9, dizzy: 9.5, look: 11.3 };
const TURNS = 3 * 2 * Math.PI;
const rattle = (t) => (t < AT.rattle ? 0 : Math.exp(-1.9 * (t - AT.rattle)));
const YAW = [[0, -0.75], [AT.slip, -0.75], [AT.bump, -0.75 + TURNS, "inOutSine"]];
const effort = (t) => K.clamp((t - AT.grip) / 1.2) * (t < AT.slip ? 1 : 0.3);

export default K.recorded(scene({
  id: "s02-con-quay",
  duration: K.durationOf("s02"),
  set: kitchen,
  look: "indoorDaylight",
  motion: 3,
  music: [[0, "sneaky", 104, { to: AT.slip, fadeOut: 0.05 }], [AT.slip, "chase", 152, { to: AT.bump, fadeOut: 0.05 }]],
  split: 885,
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902,
      x: [[0, 700], [AT.aside + 0.2, 700], [4.2, 640]],
      yaw: 0.75,
      watch: [[0, "pipo"], [0.8, "bruno"]],
      face: [[0, "confused"], [1.4, "normal"], [AT.slip, "surprised"]],
      acts: [[AT.rattle, AT.rattle + 0.7, K.pose((t) => ({ lift: 34 * Math.sin(Math.PI * K.clamp((t - AT.rattle - 0.05) / 0.32)) }))], [AT.slip + 0.2, 8.4, K.recoil]],
    },
    {
      who: "bruno", y: K.BACK, z: 868,
      x: [[0, 1640], [AT.arrive, 1060], [AT.slip, 1060], [AT.bump, 1655, "inOutSine"]],
      yaw: YAW,
      watch: [[0, "jug"], [AT.aside, "toro"], [AT.grip, "jug"], [AT.slip, "ahead"], [AT.look, "held"]],
      face: [[0, "happy"], [AT.aside, "smug"], [AT.grip + 0.2, "angry"], [AT.slip, "panic"], [AT.dizzy, "confused"], [AT.look + 0.6, "surprised"]],
      acts: [[AT.hungry, 3.2, A.rumble()], [AT.aside, 4.1, K.pose(() => ({ hands: [[-70, -128, 120], [96, -96, 20]], lean: 0.1 }))], [AT.grip, 13.4, K.bearHug(effort)], [AT.look - 0.3, 13.6, K.inspect],
        [AT.bump, AT.bump + 0.8, C.squash(0.22, null)], [AT.dizzy + 0.2, 11.2, A.pose({})], [AT.look + 0.5, 12.9, C.eyePop()]],
    },
    {
      who: "pipo", z: 906, y: 900, x: [[0, 1052], [0.7, 1052], [1.3, 1140]], air: [[0, 56], [0.7, 56], [1.0, 130, "outQuad"], [1.3, 60, "inQuad"]], perch: [[-1, 0.7], [1.3, 14]],
      yaw: -0.75,
      watch: [[0, "toro"], [0.6, "bruno"]],
      face: [[0, "happy"], [AT.slip, "surprised"]],
      acts: [[AT.rattle, AT.rattle + 0.9, A.jump(60, 0.36)]],
    },
  ],
  props: {
    ...K.cups(rattle),
    jug: K.jugProp([
      { t: 0, at: (t) => [K.JUG + 2.4 * effort(t) * Math.sin(t * 45) * (t > AT.grip ? 1 : 0), K.TOP, 0] },
      // BRUNO goes round with it in his arms.
      { t: AT.slip, by: "bruno", hands: [], over: 0.3, hold: (s, t) => { const j = K.hugged(s, K.clamp((t - AT.look + 0.3) / 0.4)); return [j.x, j.y, 0]; } },
    ], {
      z: (t) => (Math.cos(K.kf(t, YAW)) > -0.15 ? 887 : 860), spin: (t) => K.kf(t, YAW) + 0.75,
      arms: (t) => (t > AT.grip + 0.1 && Math.cos(K.kf(t, YAW)) > -0.15 ? ["bruno"] : []),
    }),
    fork: K.forkProp([
      { t: 0, by: "pipo", hands: [0], hold: (s) => { const [x, y] = s.hand(0); return [x - 2, y - 6, 0.5]; } },
      { t: 1.45, at: K.FORK, over: 0.3, sound: "tap", opts: { gain: 0.25 } },
    ]),
  },
  things: {
    jug: () => [K.JUG, 785, 100, 120],
    ahead: () => [1800, 700, 60, 60],
    held: () => [1560, 730, 100, 120],
  },
  fx: [[AT.slip, "takeoff", "bruno"], [AT.bump, "bump", "bruno"]],
  smears: [["bruno", 7.9, 8.2]],
  middle: ({ c, t }) => {
    K.table(c);
    K.ware(c, { t, hop: rattle(t) });
  },
  sfx: [[0.5, "bruno_yum"], [2.4, "stomach", { gain: 0.6 }], [AT.grip + 0.4, "bruno_grr"], [5.8, "bruno_grr", { rate: 1.15 }], [AT.slip + 0.1, "bruno_gasp"], [AT.dizzy + 0.3, "stars", { gain: 0.5 }], [AT.look + 0.7, "bruno_oh"], [AT.rattle + 0.1, "pipo_tweet", { gain: 0.6 }]],
  shots: K.shotsOf("s02"),
}), [[0.7, "wings", 0.25, 0.1], [AT.grip + 0.1, "cloth", 0.5], [AT.grip + 0.5, "strain", 0.6], [5.4, "strain", 0.7], [6.2, "strain", 0.8], [AT.slip, "swish", 0.7], [AT.slip + 0.1, "whirl", 0.8], [AT.bump, "fridge", 1], [AT.rattle, "rattle", 0.8], [AT.rattle + 0.35, "cup", 0.6], [AT.rattle + 0.6, "rattle", 0.35], [12.0, "tap", 0.35]]);
