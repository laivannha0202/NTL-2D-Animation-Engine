// S01E01 scene 01, "A quiet morning": sunrise, the cake comes out, BRUNO can hardly wait.
import { kf } from "../../../src/engine/math.js";
import { window01 } from "../../../src/engine/anim.js";
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { reach } from "../../../src/assets/characters/act.js";
import { house, kitchen } from "../../../src/assets/environments/sets.js";
import { table } from "../../../src/assets/props/furniture.js";
import { cake, plate, cup, ovenMitt } from "../../../src/assets/props/story.js";
import { sparkles } from "../../../src/assets/props/effects.js";

const cakeOnTable = (c, t, jiggle = 0) => {
  table(c, 1120, 722, 760, 880, { cloth: "#9fd3c7" });
  plate(c, 885, 720, 92);
  cake(c, 885, 716, { scale: 0.88, jiggle });
};
const BRUNO_X = [[5, 205], [8.9, 205], [9.2, 640, "hold"], [15.9, 660], [18, 1560, "inOutSine"]];

export default scene({
  id: "s01-morning",
  duration: 18,
  set: (t) => (t < 5 ? house : kitchen),
  state: (t) => (t < 5 ? { dawn: kf(t, [[0, 0.15], [4.6, 1]]) } : { ovenOpen: t >= 5.7 && t < 8.4 ? 1 : 0, ovenGlow: window01(t, 5.2, 7.6, 0.4, 0.6) }),
  transitionIn: "iris",
  irisAt: [0.5, 0.55],
  music: [[0, "morning", 96]],
  ambience: "garden",
  cast: [
    { who: "pipo", from: 0.6, to: 5, x: [[0.6, -90], [2.2, 760, "outQuad"], [3.0, 860], [4.9, 2050, "inQuad"]], air: [[0.6, 360], [2.2, 520], [3.0, 470], [4.9, 760]], yaw: 1.1, face: "happy", acts: [[2.1, 3.1, A.chirp()]] },
    {
      who: "bruno", from: 5, x: BRUNO_X,
      y: [[9, 880], [10.3, 1150, "hold"], [10.75, 1010, "outBack"], [12, 880, "hold"]],
      yaw: [[5, -1.0], [7.3, -1.0], [7.9, 0.45], [9, 0.45], [10.3, 0.2, "hold"], [12, 0.75, "hold"], [15.9, 0.75], [16.3, 1.25]],
      face: [[5, "smug"], [6.6, "happy"], [10.3, "surprised"], [11.2, "happy"], [13.5, "sad"], [14.6, "happy"]],
      acts: [
        [5.3, 6.9, A.grab(-195, -150)],
        [6.9, 8.9, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, -40, -128, 96), reach(yaw, 92, -128, 80)], lean: 0.05 * Math.sin(t * 6) })],
        [10.3, 12, A.blinks(11.0, 11.35)],
        [10.3, 12, A.look(0.9, 0, 0.14)],
        [12.1, 13.5, A.sniff()],
        [13.45, 14.6, A.rumble()],
        [14.6, 15.9, A.cheer()],
      ],
    },
  ],
  under: ({ c, t }) => {
    if (t >= 12) cakeOnTable(c, t, t > 15.6 && t < 16.2 ? 0.3 * Math.sin(t * 30) : 0);
    if (t >= 15.4 && t < 18) { plate(c, 1180, 722, 60); cup(c, 1330, 724, t); }
  },
  over: ({ c, t, hand }) => {
    if (t >= 9 && t < 12) {
      cakeOnTable(c, t, 0.5 * window01(t, 9.1, 9.7, 0.1, 0.4) * Math.sin(t * 22));
      sparkles(c, 885, 610, t, 150, 9);
    }
    if (t >= 5 && t < 8.9) {
      const [a, b] = [hand("bruno", 0), hand("bruno", 1)];
      if (t >= 6.9) {
        const x = (a[0] + b[0]) / 2, y = Math.min(a[1], b[1]) + 6;
        plate(c, x, y, 92);
        cake(c, x, y - 4, { scale: 0.82, jiggle: 0.18 * Math.sin(t * 9) });
        sparkles(c, x, y - 100, t, 130, 5);
      }
      ovenMitt(c, a[0], a[1], { dir: -1, scale: 0.95 });
      ovenMitt(c, b[0], b[1], { scale: 0.95 });
    }
  },
  things: { cake: () => [885, 610, 180, 200] },
  shots: [
    { t: 0, x: 960, y: 540, zoom: 1, to: { x: 930, y: 590, zoom: 1.28 }, v: { x: 910, w: 860, anchor: 0.68 } },
    { t: 5, x: 230, y: 640, zoom: 1.65, to: { zoom: 1.75 }, see: ["bruno"], v: { x: 160, w: 640 } },
    { t: 7.4, x: 270, y: 650, zoom: 2.0, to: { zoom: 2.2 }, see: ["bruno"], v: { x: 215, w: 520 } },
    { t: 9, x: 885, y: 640, zoom: 2.2, to: { y: 620, zoom: 2.5 }, see: ["cake"], v: { x: 850, w: 500 } },
    { t: 12, x: 760, y: 650, zoom: 2.0, to: { zoom: 2.15 }, see: ["bruno", "cake"], v: { x: 765, w: 540 } },
    { t: 15, follow: ["bruno", "cake"], zoom: 1.7, pad: 420, see: ["bruno"], v: { follow: ["bruno"], min: 620, max: 700 } },
  ],
  sfx: [
    [0.5, "n_tweet", { gain: 0.8 }], [2.2, "pipo_sing"], [3.6, "n_tweet", { gain: 0.5 }],
    [5.2, "bruno_hmm", { gain: 0.8 }], [5.7, "n_servo", { gain: 0.6 }], [6.0, "n_ding"], [7.6, "bruno_yum"], [8.4, "n_servo", { gain: 0.4 }],
    [9.05, "n_chime"], [9.5, "n_sparkle"], [10.35, "n_pop"], [10.7, "bruno_gasp", { gain: 0.8 }], 
    [12.25, "n_cloth", { gain: 0.35, rate: 1.4 }], [12.9, "n_cloth", { gain: 0.35, rate: 1.5 }], [13.5, "stomach"], [14.7, "bruno_cheer"],
    [15.4, "n_clink"], [15.75, "n_clink", { rate: 0.85 }],
  ],
});
