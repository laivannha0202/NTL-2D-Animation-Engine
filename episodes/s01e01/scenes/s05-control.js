// S01E01 scene 05, "Out of control": BIBI laughs too hard, PIPO takes the shiny remote,
// the car races outside and now BIBI has to chase it too.
import { progress, lerp } from "../../../src/engine/math.js";
import { scene, rolling, drawRolling, motors } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { living, yard } from "../../../src/assets/environments/sets.js";
import { remote } from "../../../src/assets/props/story.js";
import { sparkles, burst } from "../../../src/assets/props/effects.js";

// Indoors the car spins wherever the buttons send it; then out into the yard.
const CAKE_X = [[0, 250], [12.2, 250], [13.0, 700], [13.6, 420], [14.2, 780], [14.8, 480], [15.4, 800], [15.9, 600], [16, 200, "hold"], [17.4, 620, "inQuad"], [19.5, 1420, "linear"], [22, 2560, "linear"]];
const cakeAt = (t) => rolling(t, CAKE_X, 930);
const PERCH = 650;

// Where the remote is: BIBI's paw, then PIPO's feet.
const carried = 8.35;

export default scene({
  id: "s05-control",
  duration: 22,
  set: (t) => (t < 16 ? living : yard),
  music: [[0, "sneaky", 104], [8.3, "chase", 152]],
  ambience: "indoor",
  cast: [
    {
      who: "bibi",
      x: [[0, 1100], [15.9, 1100], [16, -250, "hold"], [17.3, 100], [22, 2050, "linear"]],
      y: [[16, 880], [16.01, 900, "hold"]],
      face: [[0, "happy"], [8.35, "surprised"], [9.2, "panic"], [13.4, "scared"], [16, "panic"]],
      yaw: [[0, 0.55], [8.6, 0.55], [9.4, -0.9], [11.4, -0.9], [12.2, 0.7], [15.9, 0.7], [16.6, 1.3]],
      acts: [
        [0.2, 4.4, A.laugh()],
        [2.0, 4.0, (ch, t) => ({ roll: 0.22 * Math.sin(t * 7) })],
        [8.35, 9.4, A.surprise()],
        [9.4, 11.6, A.jump(130, 0.5)],
        [9.4, 11.6, (ch, t) => ({ hands: [[-20, -215, 40], [60, -225, 40]] })],
        [12.4, 15.9, A.fear()],
      ],
    },
    {
      who: "pipo", from: 3.4, to: 16,
      x: [[3.4, 1950], [4.8, 985, "outQuad"], [6.6, 985], [8.3, 1135, "inOutSine"], [9.6, 620], [11.2, 520], [12.2, 780], [15.9, 780]],
      air: [[3.4, 800], [4.8, PERCH], [6.6, PERCH], [8.3, 190], [9.6, 560], [11.2, 470], [12.2, 230]],
      yaw: [[3.4, -1.2], [4.8, -0.3], [6.6, -0.3], [8.3, -1.0], [9.6, -1.0], [12.2, 0.2]],
      face: [[3.4, "normal"], [5.2, "confused"], [6.0, "surprised"], [8.35, "happy"]],
      acts: [[5.2, 6.4, A.pose({ tilt: 0.45, crest: 1 })], [12.3, 16, A.peck()]],
    },
    { who: "bruno", from: 16.8, x: [[16.8, -350], [22, 1600, "linear"]], y: 905, face: "panic" },
    { who: "koko", from: 17.8, x: [[17.8, -400], [22, 1150, "linear"]], y: 895, face: "angry", acts: [[17.8, 22, A.flap(19)]] },
  ],
  under: ({ c, t }) => {
    if (t >= 12 && t < 16) drawRolling(c, cakeAt(t), { scale: 0.75 });
    if (t >= 16) drawRolling(c, cakeAt(t), { scale: 0.85 });
  },
  over: ({ c, t, hand, actor }) => {
    let at;
    if (t < carried) { const [x, y] = hand("bibi", 0); at = [x + 20, y - 4, t > 2 ? 0.25 * Math.sin(t * 11) : 0]; }
    else if (t < 16) { const p = actor("pipo"); at = [p.x + 6, p.y - p.pose.lift + 26, 0.18 * Math.sin(t * 9)]; }
    if (at) {
      remote(c, at[0], at[1], { press: t > 12.3 ? Math.max(0, Math.sin(t * 26)) : 0, scale: 0.72, rot: at[2] });
      if (t >= 5.4 && t < 7.4) sparkles(c, at[0] - 10, at[1], t, 62, 5);
      if (t >= 12.3 && t < 15.9) burst(c, at[0], at[1], (t - 12.3) % 0.45, 0, { color: "#ffe066", count: 6, speed: 240, gravity: 120, rx: 6, ry: 6, life: 0.4 });
    }
  },
  things: { cake: (t) => { const r = cakeAt(t); return [r.x, r.y - 130, 170, 220]; }, remote: (t, { actor }) => { const p = actor("pipo"); return [p.x, p.y - p.pose.lift + 20, 70, 60]; } },
  shots: [
    { t: 0, x: 1100, y: 700, zoom: 2.0, to: { zoom: 2.35 }, see: ["bibi"], v: { x: 1100, w: 520 } },
    { t: 4.2, x: 1000, y: 330, zoom: 2.1, to: { zoom: 2.4 }, see: ["pipo"], v: { x: 985, w: 520, anchor: 1.0, see: [] } },
    { t: 6.6, x: 1070, y: 500, zoom: 1.45, see: ["bibi", "pipo"], v: { follow: ["pipo", "bibi"], min: 640, max: 820 } },
    { t: 9.4, x: 850, y: 520, zoom: 1.4, to: { x: 760 }, see: ["pipo"], v: { x: 900, w: 820, to: { x: 640 }, see: ["pipo"] } },
    { t: 12.2, x: 780, y: 600, zoom: 2.0, to: { zoom: 2.2 }, see: ["pipo"], v: { x: 780, w: 540 } },
    { t: 13.6, x: 700, y: 700, zoom: 1.35, see: ["cake"], v: { x: 640, w: 760, see: ["cake"] } },
    { t: 16, follow: ["cake", "bibi"], zoom: 1.45, min: 1.15, see: [], v: { follow: ["cake", "bibi"], max: 940 } },
  ],
  sfx: [
    [0.3, "bibi_laugh"], [1.9, "bibi_giggle"], [3.3, "bibi_laugh", { rate: 1.1, gain: 0.8 }], [3.9, "n_tweet", { gain: 0.7 }], [5.25, "pipo_mimic", { gain: 0.5 }], [6.0, "n_sparkle"], [6.8, "n_whoosh", { gain: 0.5 }],
    [8.35, "n_pop"], [8.4, "bibi_gasp"], [8.7, "pipo_sing"], [9.6, "n_spring", { gain: 0.6 }], [10.5, "n_spring", { gain: 0.5, rate: 1.2 }],
    ...[12.35, 12.8, 13.25, 13.7, 14.15, 14.6, 15.05, 15.5].map((t, i) => [t, i % 3 === 2 ? "n_beep" : i % 2 ? "n_click" : "n_beep", { gain: 0.6, rate: 1 + i * 0.05 }]),
    [13.4, "n_tweet"], ...motors(CAKE_X.filter(([t]) => t !== 16), 0.5), [16.2, "bibi_gasp", { gain: 0.8 }], [17.1, "bruno_oh", { gain: 0.8 }], [18.2, "koko_angry", { gain: 0.8 }], [19.5, "n_whoosh", { pan: 0.3 }], [20.8, "bruno_gasp", { gain: 0.6, pan: 0.3 }],
  ],
});
