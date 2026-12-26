// Demo B: BRUNO pours two cups while TORO can hardly wait; they toast, drink and put them down.
// Checks: rows of depth around a table, grips, handing over, a level that is only ever poured or
// drunk, shade on the table top, focus on the close-up, sound on the frame of each touch.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { rack } from "../../../src/story/camera.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../../tap-02/common.js";

const AT = { lift: 1.2, set: 4.15, grab: 5.1, pass: 5.8, clink: 7.2, sip: 8.4, down: 9.7, yum: 10.3 };
const POURS = [[1.75, 2.5], [2.95, 3.55]];
const POUR = { x: [[AT.lift, K.JUG], [1.7, 921], [2.55, 921], [2.9, 981], [3.6, 981], [4.0, 981]], y: [[AT.lift, K.TOP], [1.7, 772], [4.0, 772]], tilt: [[AT.lift, 0], [1.75, 0.95], [2.5, 0.95], [2.7, 0.55], [2.95, 1], [3.55, 1], [3.8, 0.4]] };
const SIP = [AT.sip, AT.sip + 0.9, 0.12, "sip"];
const juice = POURS.map(([a, b]) => K.liquid(0, [[a + 0.08, b + 0.08, 0.88, "pour"], SIP], [[AT.clink, 0.14], [AT.down + 0.4, 0.06]]));
const track = (keys) => { const at = keys.map(([t, x, y, rot, easing]) => [t, [x, y, rot], easing]); return (s, t) => K.kf(t, at); };
// At the clink the two rims are one point.
const MEET = [902, 726], LEAN = 0.15;
const toMeet = (side) => { const r = side * LEAN, x = side * 24 * K.CUP_SCALE, y = -50 * K.CUP_SCALE; return [MEET[0] - (x * Math.cos(r) - y * Math.sin(r)), MEET[1] - (x * Math.sin(r) + y * Math.cos(r)), r]; };
const TORO_CUP = track([[AT.pass, 888, 785, 0], [6.6, 874, 782, 0], [6.9, 858, 790, -0.12], [AT.clink, ...toMeet(1), "inQuad"], [AT.clink + 0.06, ...toMeet(1)], [7.5, 862, 784, -0.06, "outQuad"], [7.8, 868, 784, 0], [AT.sip, 895, 780, -0.55], [AT.sip + 0.7, 903, 772, -1], [9.5, 893, 788, -0.3], [AT.down, 880, 804, 0]]);
const BRUNO_CUP = track([[AT.grab, K.CUPS[1], K.TOP, 0], [AT.pass, 996, 790, 0], [6.6, 990, 784, 0], [6.9, 962, 788, 0.12], [AT.clink, ...toMeet(-1), "inQuad"], [AT.clink + 0.06, ...toMeet(-1)], [7.5, 944, 777, 0.06, "outQuad"], [7.8, 938, 764, 0], [AT.sip, 887, 664, 0.55], [AT.sip + 0.7, 882, 650, 1], [9.5, 906, 720, 0.2], [AT.down, 960, 790, 0]]);

export default scene({
  id: "s01",
  duration: 13,
  set: kitchen,
  look: "indoorDaylight",
  motion: 3,
  ambience: "kitchen",
  transitionIn: "iris", transitionOut: "iris",
  music: [[0, "morning", 104, { to: AT.clink - 0.2, fadeOut: 0.3 }], [AT.clink + 0.4, "warm", 92, { fadeIn: 0.4 }]],
  split: 885,
  deep: { focus: rack([[0, 0], [AT.clink - 0.9, 5], [AT.sip, 0]]) },
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902, x: [[0, 700], [1.3, 830], [4.6, 830], [5.0, 800]], yaw: 0.75,
      watch: [[0, "jug"], [AT.grab, "cupA"], [6.6, "cupB"], [7.4, "bruno"], [AT.sip - 0.2, "cupA"], [AT.yum, "bruno"]], face: "happy",
      acts: [[1.4, 4.0, K.eager], [4.1, 5.0, A.clap()], [AT.sip, 9.5, A.pose({ tilt: -0.1, nod: [0, 26, 0] })], [AT.yum + 0.2, 12.6, A.laugh()]],
    },
    {
      who: "bruno", y: K.BACK, z: 868, x: 1015, yaw: -0.75,
      watch: [[0, "toro"], [0.8, "jug"], [4.6, "cupA"], [AT.pass, "toro"], [6.6, "cupA"], [7.4, "toro"], [AT.sip - 0.2, "cupB"], [AT.yum, "toro"]], face: "happy",
      acts: [[AT.lift, 4.4, K.pose(() => ({ hands: [[-60, -128, 104], [30, -120, 104]] }))], [AT.sip, 9.5, A.pose({ tilt: 0.12 })], [AT.yum + 0.1, 11.6, A.rumble()]],
    },
  ],
  props: {
    jug: K.jugProp([
      { t: 0, at: [K.JUG, K.TOP, 0] },
      { t: AT.lift, by: "bruno", over: 0.12, hold: (s, t) => [K.kf(t, POUR.x), K.kf(t, POUR.y), K.kf(t, POUR.tilt)], use: POURS },
      { t: AT.set, at: [K.JUG, K.TOP, 0], over: 0.45, arc: 26, sound: "n_thud", opts: { gain: 0.35 } },
    ], { level: (t) => 1 - 0.305 * juice.reduce((sum, j, i) => sum + (t < POURS[i][1] + 0.1 ? j.at(t) : 0.88), 0), closed: () => false, slosh: (t) => 0.05 * Math.exp(-3 * Math.max(0, t - AT.set - 0.45)) * Math.sin((t - AT.set) * 17) * (t > AT.set + 0.45 ? 1 : 0) }),
    cupA: K.cupProp([
      { t: 0, at: [K.CUPS[0], K.TOP, 0] },
      { t: AT.grab, by: "bruno", hands: [0], over: 0.3, hold: track([[AT.grab, K.CUPS[0], K.TOP, 0], [AT.pass, 888, 785, 0]]), sound: "n_clink", opts: { gain: 0.2 } },
      { t: AT.pass, by: "toro", hands: [1], over: 0.1, hold: TORO_CUP },
      { t: AT.down, at: [K.CUP_TORO, K.TOP, 0], over: 0.4, sound: "n_clink", opts: { gain: 0.25 } },
    ], juice[0], { solid: true, z: (t) => (t > AT.pass ? 903 : 886), touch: [{ t: AT.clink, with: "cupB", own: "rim", other: "otherRim", sound: "n_clink", opts: { gain: 0.9 } }] }),
    cupB: K.cupProp([
      { t: 0, at: [K.CUPS[1], K.TOP, 0] },
      { t: AT.grab, by: "bruno", hands: [1], over: 0.3, hold: BRUNO_CUP },
      { t: 6.62, reach: 0.3, by: "bruno", hands: [0], over: 0.1, hold: BRUNO_CUP },
      { t: AT.down, at: [K.CUPS[0], K.TOP, 0], over: 0.58, sound: "n_clink", opts: { gain: 0.25 } },
    ], juice[1], { solid: true, z: (t) => (t > AT.grab ? 904 : 887.5) }),
  },
  things: { clink: () => [MEET[0], MEET[1] + 30, 130, 90] },
  middle: ({ c, t }) => { K.table(c); K.ware(c, { t }); },
  over: ({ c, t, prop }) => {
    const j = prop("jug"), lip = [j.x + Math.sin(j.rot) * 100 + Math.cos(j.rot) * 26, j.y - Math.cos(j.rot) * 100 + Math.sin(j.rot) * 26];
    POURS.forEach(([a, b], i) => K.stream(c, K.CUPS[i], lip[1], K.TOP - (5 + 38 * juice[i].at(t)) * K.CUP_SCALE, t, a, b));
    K.spark(c, ...MEET, t - AT.clink);
  },
  sfx: [[0.3, "toro_hum", { gain: 0.5, x: 760 }], [0.8, "bruno_yum", { gain: 0.6, x: 1015 }], ...POURS.map(([a, b]) => [a, "n_pour", { gain: 0.7, dur: b - a, x: 990 }]), [AT.clink + 0.25, "bruno_cheer", { gain: 0.7, x: 1015 }], ...[0.1, 0.42, 0.72].map((d) => [AT.sip + d, "n_sip", { gain: 0.6, x: 890 }]), [AT.yum, "bruno_yum", { gain: 0.6, x: 1015 }], [AT.yum + 0.5, "toro_hum", { gain: 0.6, rate: 1.2, x: 800 }]],
  shots: [
    { t: 0, x: 930, y: 660, zoom: 1.25, to: { zoom: 1.4 }, see: ["toro", "bruno"], v: { x: 930, w: 760, to: { w: 690 } } },
    { t: 1.65, x: 985, y: 760, zoom: 2.35, see: ["cupA", "jug"], v: { x: 980, w: 470, y: 770 } },
    { t: 4.05, x: 930, y: 670, zoom: 1.55, see: ["toro", "bruno"], v: { x: 930, w: 660 } },
    { t: AT.clink - 0.75, x: 900, y: 735, zoom: 2.5, see: ["clink"], v: { x: 900, w: 440, y: 740 } },
    { t: 7.95, x: 925, y: 665, zoom: 1.6, to: { x: 920, zoom: 1.45 }, see: ["toro", "bruno"], v: { x: 925, w: 640, to: { w: 700 } } },
  ],
});
