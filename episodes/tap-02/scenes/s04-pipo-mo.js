// Reversal: PIPO loves the shiny lid, turns round on it, and it simply comes off.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { shine: 0.5, hop: 1.4, land: 2.0, turn: 2.7, open: 5.0, back: 5.6, gather: 6.4, pour: 7.9, drop: 10.05, lift: 10.5, clink: 11.1, sip: 11.9 };
const TURN = 3 * Math.PI;
const turned = (t) => K.kf(t, [[AT.turn, 0], [AT.open, TURN, "inOutSine"]]);
// The lid leaves with PIPO, then drops flat behind the jug's right side.
const flying = (t) => ({ x: K.kf(t, [[AT.open, K.JUG], [5.9, 1192]]), y: K.kf(t, [[AT.open, K.TOP - 94], [5.35, 640, "outQuad"], [5.9, K.TOP, "inQuad"]]), rot: K.kf(t, [[AT.open, 0], [5.9, 2 * Math.PI, "linear"]]) });
// Jug over cup 1, cup 2, then one drop for the plate.
const POUR = { x: [[AT.pour, K.JUG], [8.25, 928], [8.95, 928], [9.15, 980], [9.75, 980], [9.95, 1040], [10.2, 1040], [10.5, K.JUG]], y: [[AT.pour, K.TOP], [8.25, 772], [10.2, 772], [10.5, K.TOP]], tilt: [[AT.pour, 0], [8.25, 0.95], [8.95, 0.95], [9.05, 0.6], [9.2, 1], [9.75, 1], [9.85, 0.6], [10.0, 0.98], [10.15, 0.98], [10.4, 0]] };
const jugAt = (t) => [K.kf(t, POUR.x), K.kf(t, POUR.y)];
const fills = (t) => [K.clamp((t - 8.25) / 0.7) * 0.9, K.clamp((t - 9.2) / 0.55) * 0.9];

export default K.recorded(scene({
  id: "s04-pipo-mo",
  duration: K.durationOf("s04"),
  set: kitchen,
  motion: 3,
  music: [[AT.turn, "sneaky", 100, { to: AT.open - 0.1, fadeIn: 0.4, fadeOut: 0.05 }], [6.4, "morning", 112, { fadeIn: 0.4 }]],
  split: 885,
  cast: [
    {
      who: "toro", y: K.FRONT, z: 902,
      x: [[0, 640], [6.1, 640], [7.8, 868], [9.3, 868], [10.4, 805]],
      yaw: 0.75,
      watch: [[0, "jug"], [AT.open + 0.1, "pipo"], [AT.gather, "jug"], [AT.lift, "bruno"]],
      face: [[0, "tired"], [AT.open + 0.2, "surprised"], [AT.gather + 0.4, "happy"]],
      acts: [[-0.6, 1.8, K.slump], [AT.open + 0.15, 6.4, C.eyePop()], [AT.pour, 9.1, K.holdJug], [9.2, 10.3, A.clap()], [AT.lift, 13.4, K.raise], [AT.clink + 0.25, 11.9, A.pose({ lift: 10 })]],
    },
    {
      who: "bruno", y: K.BACK, z: 868,
      x: [[0, 1285], [AT.gather + 0.1, 1285], [7.6, 1105], [10.4, 1105], [11, 1075]],
      yaw: -0.75,
      watch: [[0, "jug"], [AT.open + 0.1, "pipo"], [AT.gather, "jug"], [AT.lift, "toro"]],
      face: [[0, "tired"], [AT.open + 0.2, "surprised"], [AT.gather + 0.4, "happy"]],
      acts: [[-0.6, AT.gather, K.sit], [AT.open + 0.35, 6.9, C.eyePop()], [AT.pour - 0.1, 10.6, K.carry(1105, jugAt)], [AT.lift + 0.1, 13.4, K.pose(() => ({ hands: [[-92, -156, 104], [104, -90, 20]] }))], [AT.sip, 13, A.pose({ lift: 8 })]],
    },
    {
      who: "pipo", z: 906, y: 900,
      x: [[0, 1140], [AT.hop, 1140], [AT.land, K.JUG], [AT.open, K.JUG], [5.35, K.JUG + 20], [6.4, 1150]],
      air: [[0, 60], [AT.hop, 60], [1.7, 250, "outQuad"], [AT.land, 176, "inQuad"], [AT.open, 176], [5.3, 300, "outQuad"], [6.4, 62, "inOutSine"]],
      perch: [[-1, AT.hop], [AT.land, AT.open + 0.1], [6.5, 14]],
      yaw: [[0, -0.75], [AT.turn, -0.75], [AT.open, -0.75 + 2 * TURN / 3 * 2, "inOutSine"]],
      watch: [[0, "jug"], [6.4, "toro"]],
      face: [[0, "normal"], [AT.shine + 0.2, "happy"], [AT.open, "surprised"], [6.0, "happy"]],
      acts: [[AT.shine + 0.2, 1.3, A.pose({ tilt: 0.35, crest: 1 })], [AT.turn, AT.open, K.pose((t) => ({ hands: [[-58, -40 - 26 * Math.sin(t * 25), 0], [58, -40 - 26 * Math.sin(t * 25), 0]], lift: 3 * Math.abs(Math.sin(t * 25)) }))], [AT.sip, 12.9, A.peck()]],
    },
  ],
  things: {
    jug: () => [K.JUG, 785, 100, 120],
  },
  middle: (api) => {
    const { c, t } = api, fill = fills(t), held = t > AT.lift + 0.2;
    K.table(c);
    if (t < AT.open + 0.9 && t >= AT.open) { const f = flying(t); K.lid(c, f.x, f.y, { turn: 0, rot: f.rot }); } else if (t >= AT.open) K.lid(c, 1192, K.TOP);
    K.ware(c, { t, fill, drop: K.clamp((t - AT.drop) / 0.15), cups: [!held, !held], tool: false });
    const [x, y] = jugAt(t), tilt = K.kf(t, POUR.tilt);
    // The mouth of the tilted jug is where the juice leaves it.
    const mouth = [x + Math.sin(tilt) * 100 + Math.cos(tilt) * 26, y - Math.cos(tilt) * 100 + Math.sin(tilt) * 26];
    if (t > 8.25 && t < 8.95) K.stream(c, K.CUPS[0], mouth[1], K.TOP - 6 - 38 * fill[0], t);
    if (t > 9.2 && t < 9.75) K.stream(c, K.CUPS[1], mouth[1], K.TOP - 6 - 38 * fill[1], t);
    if (t > 9.98 && t < 10.1) K.stream(c, K.PLATE, K.lerp(mouth[1], K.TOP - 30, (t - 9.98) / 0.12), K.lerp(mouth[1] + 20, K.TOP - 8, (t - 9.98) / 0.12), t);
    K.jug(c, x, y, { tilt, fill: 1 - 0.28 * fill[0] - 0.28 * fill[1], closed: t < AT.open, turn: turned(t) });
    K.glint(c, K.JUG, K.TOP - 112, t, K.clamp((t - AT.shine) / 0.3) - K.clamp((t - AT.land) / 0.3));
    if (held) { const [bx, by] = api.hand("bruno", 0); K.cup(c, bx - 6, by + 4, 0.9); }
    if (t > AT.pour && t < 10.5) K.armsOver(c, api.actor("bruno"), ["armL", "handL", "armR", "handR"], t);
  },
  over: (api) => {
    const { c, t } = api, s = api.actor("toro");
    if (t > AT.pour && t < 9.1) K.armsOver(c, s, ["armL", "handL", "armR", "handR"], t);
    if (t > AT.lift + 0.2) { const [x, y] = api.hand("toro", 1); K.cup(c, x + 8, y + 4, 0.9); K.armsOver(c, s, ["armL", "handL"], t); K.armsOver(c, api.actor("bruno"), ["handR"], t); }
  },
  sfx: [[AT.shine, "n_sparkle"], [AT.shine + 0.6, "pipo_tweet"], [3.6, "pipo_sing", { gain: 0.6 }], [AT.open + 0.3, "bruno_gasp"], [AT.open + 0.75, "toro_hum", { rate: 1.3, gain: 0.7 }], [7.0, "bruno_yum"], [AT.clink + 0.25, "bruno_cheer"], [AT.clink + 0.1, "n_chime", { gain: 0.5 }], [12.2, "pipo_tweet", { gain: 0.6 }]],
  shots: K.shotsOf("s04"),
}), [[AT.hop, "wings", 0.4], [AT.land, "tap", 0.35], ...[2.7, 3.7, 4.4].map((at) => [at, "wings", 0.45]), ...[3.1, 3.45, 3.75, 4.0, 4.25, 4.5, 4.7].map((at) => [at, "click", 0.55]), [AT.open, "pop", 1], [5.9, "tap", 0.6, 0.2], [8.25, "pour", 0.6], [9.2, "pour", 0.6], [AT.drop, "cup", 0.3], [10.5, "jug", 0.45], [AT.lift + 0.2, "cup", 0.4], [AT.clink, "clink", 0.6]]);
