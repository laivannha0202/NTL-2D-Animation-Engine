// TORO wants juice. Try 1: by hand, then the wrench slips; PIPO copies with a fork.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { arrive: 2.2, hungry: 2.5, grip: 4.0, tool: 7.1, bite: 7.7, slip: 8.9, fly: 9.7, pick: 10.4, land: 10.9, tap: 11.0, peek: 11.9 };
const pull = (t) => K.clamp((t - AT.bite) / 0.9) * (t < AT.slip ? 1 : 0);
const TAPS = [0, 0.32, 0.64, 1.15, 1.45].map((d) => AT.tap + d);
// The fork's handle swings onto the jug and springs back, once per tap.
const knock = (t) => Math.max(0, ...TAPS.map((at) => 1 - Math.abs(t - at) / 0.13));

export default K.recorded(scene({
  id: "s01-van-nap",
  duration: K.durationOf("s01"),
  set: kitchen,
  look: "indoorDaylight",
  motion: 3,
  transitionIn: "iris",
  music: [[0, "morning", 100, { to: 8.8, fadeOut: 0.1 }], [10.8, "sneaky", 100, { fadeIn: 0.4 }]],
  split: 885,
  cast: [
    {
      // From the back of the kitchen, unhurried, to the near side of the table.
      who: "toro", y: K.FRONT, run: false,
      x: [[-0.5, 520], [AT.arrive, 845], [AT.slip, 845], [AT.slip + 0.75, 700, "outQuad"]],
      depth: [[-0.5, 330], [AT.arrive, 0]],
      yaw: 0.75,
      watch: [[0, "jug"], [AT.land - 0.5, "pipo"]],
      face: [[0, "happy"], [AT.grip + 0.3, "angry"], [6.6, "confused"], [AT.tool, "normal"], [AT.bite, "angry"], [AT.slip, "surprised"], [AT.peek, "confused"]],
      acts: [[AT.hungry, 3.7, A.rumble()], [AT.grip, 6.5, K.gripLid], [AT.tool, AT.slip, K.wrenchLid(pull)], [AT.slip, AT.slip + 0.8, K.recoil], [AT.slip + 0.05, AT.peek + 0.5, K.shell()]],
    },
    {
      // In from the window side, small, on a curve down to the fork.
      who: "pipo", from: AT.fly - 0.3, z: 906, y: 900,
      depth: [[AT.fly - 0.3, 520], [AT.pick - 0.1, 0, "outQuad"]],
      x: [[AT.fly - 0.3, 1700], [AT.pick - 0.05, 1170, "outQuad"], [AT.pick + 0.1, 1170], [AT.land, 1052]],
      air: [[AT.fly - 0.3, 400], [AT.fly + 0.2, 300], [AT.pick - 0.05, 58, "inOutSine"], [AT.pick + 0.1, 58], [10.7, 120, "outQuad"], [AT.land, 56, "inQuad"]],
      perch: [[AT.pick - 0.1, AT.pick + 0.2], [AT.land, 14]],
      yaw: -0.75,
      watch: [[0, "fork"], [AT.land, "jug"], [12.4, "toro"]],
      face: [[0, "normal"], [AT.tap, "happy"]],
      acts: [[AT.tap + 0.9, AT.tap + 1.1, A.pose({ tilt: 0.3 })], [12.3, 13, A.chirp()]],
    },
  ],
  props: {
    ...K.cups(),
    // The jug shivers while TORO strains and rocks once when the wrench slips off.
    jug: K.jugProp([{ t: 0, at: (t) => {
      const effort = (t > AT.grip && t < 6.4 ? 0.6 * K.clamp((t - AT.grip) / 0.2) : 0) + pull(t), rock = t > AT.slip ? Math.exp(-4 * (t - AT.slip)) * Math.sin((t - AT.slip) * 22) : 0;
      return [K.JUG + 2 * effort * Math.sin(t * 43), K.TOP, 0.09 * rock + 0.015 * Math.sin(t * 46) * knock(t)];
    } }]),
    fork: K.forkProp([
      { t: 0, at: K.FORK },
      { t: AT.pick, by: "pipo", hands: [0], over: 0.3, hold: (s, t) => { const [x, y] = s.hand(0); return [x - 2, y - 6, 0.5 + 0.8 * knock(t)]; }, sound: "tap", opts: { gain: 0.25 } },
    ]),
  },
  things: {
    jug: () => [K.JUG, 785, 100, 120],
  },
  fx: [[AT.slip, "skid", "toro"]],
  middle: ({ c, t }) => {
    K.table(c);
    K.ware(c, { t });
  },
  over: (api) => {
    const { c, t } = api;
    if (t > AT.grip && t < AT.slip) K.armsOver(c, api.actor("toro"), t < AT.tool ? ["armL", "handL", "armR", "handR"] : ["armL", "handL", "armR", "handR", "tool"], t);
  },
  sfx: [[4.6, "toro_hum", { gain: 0.5 }], [6.5, "toro_hum", { gain: 0.6, rate: 0.9 }], [AT.slip + 0.05, "toro_hum", { rate: 1.35, gain: 0.7 }], [AT.fly, "pipo_tweet", { gain: 0.7 }], [2.6, "stomach", { gain: 0.35, rate: 1.2, on: "toro" }]],
  shots: K.shotsOf("s01"),
}), [...[[4.2, "strain", 0.5], [5.0, "strain", 0.6], [5.8, "strain", 0.6], [AT.tool + 0.1, "cloth", 0.4], [AT.bite, "click", 0.5], [8.1, "strain", 0.6], [AT.slip, "snap", 0.7], [AT.slip + 0.12, "jug", 0.35], ...TAPS.map((at) => [at, "tap", 0.5])].map((cue) => [...cue, undefined, { on: "jug" }]), [AT.fly, "wings", 0.5, undefined, { on: "pipo" }]]);
