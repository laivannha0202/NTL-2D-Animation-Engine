// Reversal: PIPO loves the shiny lid, turns round on it, and it simply comes off.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { shine: 0.35, hop: 0.75, land: 2.0, turn: 2.7, open: 5.0, back: 5.6, gather: 6.4, pour: 7.9, drop: 10.05, set: 10.15, grab: 10.95, pass: 11.5, clink: 12.5, sip: 13.35, down: 14.3 };
const TURN = 3 * Math.PI;
const turned = (t) => K.kf(t, [[AT.turn, 0], [AT.open, TURN, "inOutSine"]]);
// BRUNO holds the jug over cup 1, cup 2, then lets one drop fall on the plate. The lip is over
// each of them while it runs; `POURS` is when.
const POUR = { x: [[AT.pour, K.JUG], [8.25, 921], [8.95, 921], [9.15, 981], [9.75, 981], [9.95, 1040], [10.2, 1040]], y: [[AT.pour, K.TOP], [8.25, 772], [10.2, 772]], tilt: [[AT.pour, 0], [8.25, 0.95], [8.95, 0.95], [9.05, 0.6], [9.2, 1], [9.75, 1], [9.85, 0.6], [10.0, 0.98], [10.15, 0.98], [10.4, 0.6]] };
const POURS = [[8.25, 8.95], [9.2, 9.75]];
const SIP = [AT.sip, AT.sip + 0.75, 0.12, "sip"];
const juice = POURS.map(([a, b]) => K.liquid(0, [[a + 0.07, b + 0.07, 0.9, "pour"], SIP], [[AT.clink, 0.16], [AT.down + 0.4, 0.06]]));
// The way of each cup: [t, x, y, tilt, easing]. At the clink the two rims are one point.
const track = (keys) => { const at = keys.map(([t, x, y, rot, easing]) => [t, [x, y, rot], easing]); return (s, t) => K.kf(t, at); };
const MEET = [902, 726], LEAN = 0.15;
const toMeet = (side) => { const r = side * LEAN, x = side * 24 * K.CUP_SCALE, y = -50 * K.CUP_SCALE; return [MEET[0] - (x * Math.cos(r) - y * Math.sin(r)), MEET[1] - (x * Math.sin(r) + y * Math.cos(r)), r]; };
const TORO_CUP = track([[AT.pass, 888, 785, 0], [12.0, 874, 782, 0], [12.24, 858, 790, -0.12, "inOutSine"], [AT.clink, ...toMeet(1), "inQuad"], [AT.clink + 0.06, ...toMeet(1)], [12.76, 862, 784, -0.06, "outQuad"], [13.0, 868, 784, 0], [AT.sip, 895, 780, -0.55], [AT.sip + 0.6, 903, 772, -1], [14.15, 893, 788, -0.3], [AT.down, 880, 804, 0]]);
const BRUNO_CUP = track([[AT.grab, K.CUPS[1], K.TOP, 0], [AT.pass, 996, 790, 0], [12.04, 990, 784, 0], [12.28, 962, 788, 0.12, "inOutSine"], [AT.clink, ...toMeet(-1), "inQuad"], [AT.clink + 0.06, ...toMeet(-1)], [12.76, 944, 777, 0.06, "outQuad"], [13.0, 938, 764, 0], [AT.sip, 887, 664, 0.55], [AT.sip + 0.6, 882, 650, 1], [14.15, 906, 720, 0.2], [AT.down, 960, 790, 0]]);

export default K.recorded(scene({
  id: "s04-pipo-mo",
  duration: K.durationOf("s04"),
  set: kitchen,
  look: "indoorDaylight",
  motion: 3,
  music: [[AT.turn, "sneaky", 100, { to: AT.open - 0.1, fadeIn: 0.4, fadeOut: 0.05 }], [6.4, "morning", 112, { fadeIn: 0.4 }]],
  split: 885,
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902,
      x: [[0, 640], [6.1, 640], [7.8, 830], [10.3, 830], [10.8, 800]],
      yaw: 0.75,
      watch: [[0, "jug"], [AT.open + 0.1, "pipo"], [AT.gather, "jug"], [AT.grab, "cupA"], [12.0, "cupB"], [12.8, "bruno"], [AT.sip - 0.2, "cupA"], [14.6, "bruno"]],
      face: [[0, "tired"], [AT.open + 0.2, "surprised"], [AT.gather + 0.4, "happy"]],
      acts: [[-0.6, 1.8, K.slump], [AT.open + 0.15, 6.4, C.eyePop()], [AT.pour, 9.1, K.eager], [9.2, 10.4, A.clap()], [AT.sip, 14.1, A.pose({ tilt: -0.1, nod: [0, 26, 0] })]],
    },
    {
      who: "bruno", y: K.BACK, z: 868,
      x: [[0, 1285], [AT.gather + 0.1, 1285], [7.7, 1015]],
      yaw: -0.75,
      watch: [[0, "jug"], [AT.open + 0.1, "pipo"], [AT.gather, "jug"], [10.55, "cupA"], [AT.pass, "toro"], [12.0, "cupA"], [12.8, "toro"], [AT.sip - 0.2, "cupB"], [14.1, "cupB"], [14.8, "toro"]],
      face: [[0, "tired"], [AT.open + 0.2, "surprised"], [AT.gather + 0.4, "happy"]],
      acts: [[-0.6, AT.gather, K.sit], [AT.open + 0.35, 6.9, C.eyePop()], [AT.pour, 10.5, K.pose(() => ({ hands: [[-60, -128, 104], [30, -120, 104]] }))], [AT.sip, 14.1, A.pose({ tilt: 0.12 })]],
    },
    {
      who: "pipo", z: 906, y: 900,
      // A wide turn through the back of the kitchen for a run-up, then down onto the shiny lid.
      depth: [[0, 0], [AT.hop, 0], [1.35, 430, "inOutSine"], [AT.land - 0.05, 0, "inOutSine"], [AT.open, 0], [5.6, 190, "outQuad"], [6.4, 0]],
      x: [[0, 1140], [AT.hop, 1140], [1.15, 1240, "outQuad"], [1.6, 880, "inOutSine"], [AT.land, K.JUG, "outQuad"], [AT.open, K.JUG], [5.35, K.JUG + 20], [6.4, 1150]],
      air: [[0, 60], [AT.hop, 60], [1.35, 330, "outQuad"], [AT.land, 176, "inOutSine"], [AT.open, 176], [5.3, 300, "outQuad"], [6.4, 62, "inOutSine"]],
      perch: [[-1, AT.hop], [AT.land, AT.open + 0.1], [6.5, 14]],
      yaw: [[0, -0.75], [AT.hop, -0.75], [1.05, 0.9], [1.3, -0.9], [1.75, 0.5], [AT.land + 0.1, -0.75], [AT.turn, -0.75], [AT.open, -0.75 + 2 * TURN / 3 * 2, "inOutSine"]],
      watch: [[0, "jug"], [6.4, "toro"]],
      face: [[0, "normal"], [AT.shine + 0.2, "happy"], [AT.open, "surprised"], [6.0, "happy"]],
      acts: [[AT.shine, AT.hop, A.pose({ tilt: 0.35, crest: 1 })], [AT.turn, AT.open, K.pose((t) => ({ hands: [[-58, -40 - 26 * Math.sin(t * 25), 0], [58, -40 - 26 * Math.sin(t * 25), 0]], lift: 3 * Math.abs(Math.sin(t * 25)) }))], [13.0, 14.9, A.peck()]],
    },
  ],
  props: {
    fork: K.forkProp([{ t: 0, at: K.FORK }]),
    // The lid leaves with PIPO, then drops flat behind the jug's right side.
    lid: {
      draw: (c, s) => { if (s.t >= AT.open) K.lid(c, s.x, s.y, { rot: s.rot }); },
      z: 888, box: [76, 24], weight: 0.2, material: "plastic", surface: K.TOP,
      path: [{ t: 0, at: [K.JUG, K.TOP - K.LID, 0] }, { t: AT.open, fall: [1192, K.TOP, 2 * Math.PI], arc: 150, over: 0.9, bounce: 7, sound: "tap", opts: { gain: 0.6 } }],
    },
    jug: K.jugProp([
      { t: 0, at: [K.JUG, K.TOP, 0] },
      { t: AT.pour, by: "bruno", over: 0.12, hold: (s, t) => [K.kf(t, POUR.x), K.kf(t, POUR.y), K.kf(t, POUR.tilt)], use: POURS },
      { t: AT.set, at: [K.JUG, K.TOP, 0], over: 0.4, arc: 26, sound: "jug", opts: { gain: 0.45 } },
    ], { level: (t) => 1 - 0.305 * (Math.min(0.9, POURS[0][1] > t ? juice[0].at(t) : 0.9) + Math.min(0.9, POURS[1][1] > t ? juice[1].at(t) : 0.9)), closed: (t) => t < AT.open, turn: turned }),
    cupA: K.cupProp([
      { t: 0, at: [K.CUPS[0], K.TOP, 0] },
      { t: AT.grab, by: "bruno", hands: [0], over: 0.3, hold: track([[AT.grab, K.CUPS[0], K.TOP, 0], [AT.pass, 888, 785, 0]]), sound: "cup", opts: { gain: 0.4 } },
      // Handed over: for a moment both of them have it.
      { t: AT.pass, by: "toro", hands: [1], over: 0.1, hold: TORO_CUP },
      { t: AT.down, at: [K.CUP_TORO, K.TOP, 0], over: 0.4, sound: "cup", opts: { gain: 0.3 } },
    ], juice[0], { z: (t) => (t > AT.pass ? 903 : 886), touch: [{ t: AT.clink, with: "cupB", own: "rim", other: "otherRim", sound: "clink", opts: { gain: 0.7 } }] }),
    cupB: K.cupProp([
      { t: 0, at: [K.CUPS[1], K.TOP, 0] },
      { t: AT.grab, by: "bruno", hands: [1], over: 0.3, hold: BRUNO_CUP },
      // From one paw to the other.
      { t: 12.02, reach: 0.3, by: "bruno", hands: [0], over: 0.1, hold: BRUNO_CUP },
      { t: AT.down, at: [K.CUPS[0], K.TOP, 0], over: 0.58, sound: "cup", opts: { gain: 0.35 } },
    ], juice[1], { z: (t) => (t > AT.grab ? 904 : 887.5) }),
  },
  things: {
    jug: () => [K.JUG, 785, 100, 120],
    clink: () => [MEET[0], MEET[1] + 30, 130, 90],
  },
  middle: ({ c, t }) => {
    K.table(c);
    K.ware(c, { t, drop: K.clamp((t - AT.drop) / 0.15) });
  },
  over: ({ c, t, prop }) => {
    const j = prop("jug"), lip = [j.x + Math.sin(j.rot) * 100 + Math.cos(j.rot) * 26, j.y - Math.cos(j.rot) * 100 + Math.sin(j.rot) * 26];
    POURS.forEach(([a, b], i) => K.stream(c, K.CUPS[i], lip[1], K.TOP - (5 + 38 * juice[i].at(t)) * K.CUP_SCALE, t, a, b));
    K.stream(c, K.PLATE, lip[1], K.TOP - 8, t, AT.drop - 0.08, AT.drop - 0.04);
    K.glint(c, K.JUG, K.TOP - 112, t, K.clamp((t - AT.shine) / 0.3) - K.clamp((t - AT.land) / 0.3));
    K.spark(c, ...MEET, t - AT.clink);
  },
  sfx: [[AT.shine, "n_sparkle", { on: "jug" }], [AT.shine + 0.35, "pipo_tweet"], [3.6, "pipo_sing", { gain: 0.6 }], [AT.open + 0.3, "bruno_gasp"], [AT.open + 0.75, "toro_hum", { rate: 1.3, gain: 0.7 }], [7.0, "bruno_yum"], [AT.clink + 0.3, "bruno_cheer"], [AT.clink + 0.12, "n_chime", { gain: 0.45, on: "clink" }], [13.0, "pipo_tweet", { gain: 0.6 }], [14.2, "bruno_yum", { gain: 0.5 }]],
  shots: K.shotsOf("s04"),
}), [...[AT.hop, 2.7, 3.7, 4.4, AT.open + 0.02].map((at) => [at, "wings", 0.42, undefined, { on: "pipo" }]), [AT.land, "tap", 0.35, undefined, { on: "jug" }], ...[3.1, 3.45, 3.75, 4.0, 4.25, 4.5, 4.7].map((at) => [at, "click", 0.55, undefined, { on: "jug" }]), [AT.open, "pop", 1, undefined, { on: "lid" }],
  // The running part of each recording, exactly as long as the juice runs.
  [POURS[0][0], "pour", 0.75, undefined, { on: "cupA", from: 0.72, dur: 0.72, fadeIn: 0.03, fadeOut: 0.12 }], [POURS[1][0], "pour", 0.75, undefined, { on: "cupB", from: 0.5, dur: 0.58, fadeIn: 0.03, fadeOut: 0.12 }], [AT.drop, "cup", 0.3, undefined, { on: "pipo" }]]);
