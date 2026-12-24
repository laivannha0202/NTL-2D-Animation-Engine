// S01E01 scene 04, "Chase through the house": round the table, under the sofa (BRUNO gets
// stuck, bottom first out), and straight through KOKO's tidy room.
import { kf, clamp, progress } from "../../../src/engine/math.js";
import { window01 } from "../../../src/engine/anim.js";
import { dizzyStars, dust } from "../../../src/engine/draw.js";
import { scene, rolling, drawRolling, motors, drawPressing } from "../../../src/story/director.js";
import { A, presses, pressed } from "../../../src/story/acts.js";
import { kitchen, living } from "../../../src/assets/environments/sets.js";
import { table, chair, sofa } from "../../../src/assets/props/furniture.js";
import { box } from "../../../src/assets/environments/kit.js";
import { broom, flowerPot } from "../../../src/assets/props/outdoor.js";
import { books, burst, sparkles } from "../../../src/assets/props/effects.js";

// Kitchen lap: across in front, back behind the table. Then the living room.
const CAKE_X = [[0, -120], [1.5, 900], [2.5, 1780], [3.0, 1650], [4.4, 640], [5.2, 500], [6, -200], [6.01, 2150], [7.5, 700, "outQuad"], [8.3, 660], [14.4, 660], [15.9, -150, "inQuad"], [20.9, -150], [23.4, 2200, "linear"], [30, 2200]];
const CAKE_Y = [[0, 935], [2.5, 935], [3.0, 845], [4.6, 845], [5.4, 935], [6, 935], [6.01, 930], [7.5, 862], [14.4, 862], [15.2, 930], [20.9, 940]];
const cakeAt = (t) => rolling(t, CAKE_X, CAKE_Y);
const cakeScale = (t) => (t > 7.3 && t < 14.6 ? 0.55 : 0.85);
const drawCake = (c, t) => drawRolling(c, cakeAt(t), { scale: cakeScale(t) });
const PRESSES = presses(16.6, 21.6, 4);
const underSofa = (t) => t >= 7.3 && t < 14.6;
const stuck = (t) => t >= 10.55 && t < 13.2;

export default scene({
  id: "s04-chase",
  duration: 30,
  set: (t) => (t < 6 ? kitchen : living),
  transitionOut: "wipe",
  music: [[0, "chase", 150], [18, "sneaky", 100], [20.8, "chase", 150], [24, "suspense", 110]],
  ambience: "indoor",
  shake: [[2.35, 12], [13.2, 14], [21.9, 16]],
  cast: [
    {
      who: "bruno",
      x: [[0, -380], [1.0, 120], [2.3, 1470, "inQuad"], [3.7, 1470], [5.6, -350, "inQuad"], [6, -350], [6.01, 2500, "hold"], [6.6, 2300], [8.5, 1230, "linear"], [9.2, 1080, "outQuad"], [10.0, 1080], [10.6, 1010], [13.2, 1010], [13.9, 1420, "outQuad"], [15.6, 1420], [17.6, 120, "inOutSine"], [21.2, -300, "hold"], [21.6, -200], [23.6, 2300, "linear"], [30, 2300]],
      y: [[5.9, 905], [6.01, 900, "hold"], [20, 900], [20.01, 915, "hold"]],
      face: [[0, "panic"], [2.35, "confused"], [3.8, "angry"], [8.4, "scared"], [9.2, "angry"], [10.6, "tired"], [11.8, "angry"], [13.2, "surprised"], [14.1, "confused"], [15.5, "happy"], [21, "panic"]],
      acts: [
        [2.3, 3.6, A.spin(2)],
        [3.6, 4.0, A.dizzy()],
        [8.4, 9.6, A.slide()],
        [9.6, 10.1, A.windup()],
        // Dives under the sofa: only the bottom sticks out, legs kicking.
        [10.1, 13.2, (ch, t) => ({ roll: -1.45 * progress(t, 10.1, 10.6) + 0.09 * Math.sin(t * 11) * window01(t, 11.0, 13.0), lift: -40 * progress(t, 10.1, 10.6) + 30 * Math.sin(Math.PI * progress(t, 10.1, 10.6)), feet: [[-52, -20, 26 * Math.sin(t * 16)], [52, -20, -26 * Math.sin(t * 16)]] })],
        [13.2, 14.1, (ch, t) => ({ roll: -1.45 * (1 - progress(t, 13.2, 13.9)) - Math.PI * 2 * progress(t, 13.2, 13.9), lift: 210 * Math.sin(Math.PI * progress(t, 13.2, 14.0)) })],
        [14.05, 14.6, (ch, t) => ({ sy: 1 - 0.25 * Math.exp(-7 * (t - 14.05)) * Math.cos((t - 14.05) * 20), sx: 1.08 })],
        [14.2, 15.4, A.dizzy()],
        [15.6, 17.6, A.look(-1, 0, 0.1)],
      ],
    },
    {
      who: "bibi", from: 15.4, to: 30, x: [[15.4, 2150], [16.6, 1740, "outQuad"], [21.9, 1740], [23.9, 2400]],
      y: 880, face: [[15.4, "happy"], [21.6, "surprised"]],
      acts: [[16.6, 21.6, A.press(PRESSES)], [18, 19.2, A.laugh()]],
    },
    {
      who: "koko", from: 17.5, x: [[17.5, 1240], [28.5, 1240], [30, 2250, "inQuad"]],
      yaw: [[17.5, -0.5], [21.6, -0.5], [22.0, 0.9], [23.6, 0.9], [24.6, 0], [28.3, 0], [28.6, 1.25]],
      face: [[17.5, "normal"], [20.2, "smug"], [21.9, "surprised"], [23.5, "panic"], [25.2, "confused"], [26.0, "angry"]],
      acts: [
        [17.5, 20, A.sweep()],
        [20, 21.6, A.adjustGlasses()],
        [21.85, 23.3, A.surprise()],
        [23.5, 24.6, A.shake()],
        [24.6, 25.9, A.blinks(24.9, 25.4)],
        [25.9, 28.5, A.angry()],
        [27.4, 28.5, A.flap(17)],
      ],
    },
  ],
  watch: [[0, "cake"]],
  under: ({ c, t }) => {
    if (t < 6) {
      chair(c, 1650 + (t > 2.35 ? 60 * clamp((t - 2.35) * 5) : 0), 880, 1, -1);
      if (cakeAt(t).y < 880) drawCake(c, t);
      table(c, 1000, 722, 760, 880, { cloth: "#9fd3c7" });
    }
    if (t >= 17.5) flowerPot(c, 1560, 880, 1.2);
  },
  over: ({ c, t, hand, actor }) => {
    if (t < 6 && cakeAt(t).y >= 880) drawCake(c, t);
    if (t >= 6 && !underSofa(t)) drawCake(c, t);
    if (underSofa(t)) drawCake(c, t);
    // The sofa front hides whatever has crawled under it.
    if (underSofa(t) && (t < 8.9 || t >= 9.9)) {
      // A fabric skirt closes the gap under the sofa, so only the bottom sticks out.
      if (stuck(t)) box(c, 392, 778, 566, 112, "#c8764a", { r: 14 });
      sofa(c, 660, 850);
    }
    if (t >= 3.6 && t < 4.2) { const b = actor("bruno"); dizzyStars(c, b.x, 500, t); }
    if (t >= 14.2 && t < 15.6) { const b = actor("bruno"); dizzyStars(c, b.x, 520, t); }
    dust(c, 1500, 900, t, 2.35);
    dust(c, 1120, 900, t, 8.5);
    dust(c, 900, 900, t, 13.2);
    if (t >= 14.4 && t < 15.4) sparkles(c, 660, 800, t, 90, 4);
    if (t >= 17.5) {
      books(c, 960, 885, t, 21.9);
      if (t < 20) { const [ax, ay] = hand("koko", 0), [bx, by] = hand("koko", 1); broom(c, (ax + bx) / 2 + 26, Math.min(900, (ay + by) / 2 + 190), -0.22 + 0.16 * Math.sin(t * 7)); }
      else broom(c, 1420, 880, 0.2);
      burst(c, 1240, 760, t, 23.55, { color: "#fff4dc", rx: 6, ry: 15, gravity: 240, life: 1.4 });
      burst(c, 1240, 700, t, 26.0, { color: "#fff4dc", rx: 6, ry: 15, gravity: 240, life: 1.4 });
    }
    if (t >= 16.6 && t < 21.6) drawPressing(c, actor("bibi"), pressed(PRESSES, t));
  },
  things: { cake: (t) => { const r = cakeAt(t); return [r.x, r.y - 150 * cakeScale(t), 190 * cakeScale(t), 230 * cakeScale(t)]; }, sofa: () => [1000, 780, 300, 200] },
  shots: [
    { t: 0, follow: ["bruno", "cake"], zoom: 1.5, min: 1.15, see: [], v: { follow: ["cake", "bruno"], max: 900 } },
    { t: 2.3, x: 1500, y: 660, zoom: 1.7, to: { zoom: 1.85 }, see: ["bruno"], v: { x: 1490, w: 620 } },
    { t: 3.9, follow: ["bruno", "cake"], zoom: 1.45, min: 1.15, v: { follow: ["bruno"], max: 760 } },
    { t: 6, x: 1100, y: 690, zoom: 1.45, to: { x: 900, zoom: 1.6 }, hold: 3, see: [], v: { follow: ["cake"], max: 760 } },
    { t: 8.4, x: 1000, y: 700, zoom: 1.7, to: { zoom: 1.8 }, see: ["bruno"], v: { x: 1010, w: 700 } },
    { t: 10.55, x: 960, y: 740, zoom: 2.1, to: { zoom: 2.35 }, see: ["sofa"], v: { x: 1000, w: 560 } },
    { t: 13.2, follow: ["bruno"], zoom: 1.7, pad: 800, y: 640, see: ["bruno"], v: { follow: ["bruno"], min: 620, max: 700 } },
    { t: 15.6, x: 1000, y: 650, zoom: 1.3, see: [], v: { x: 1420, w: 760, to: { x: 1500 }, see: [] } },
    { t: 17.6, x: 1330, y: 660, zoom: 1.55, to: { x: 1300, zoom: 1.65 }, see: ["koko"], v: { x: 1240, w: 640 } },
    { t: 21.2, x: 1180, y: 640, zoom: 1.35, see: ["koko"], v: { x: 1200, w: 760 } },
    { t: 23.9, x: 1240, y: 580, zoom: 2.0, to: { y: 565, zoom: 2.3 }, see: ["koko"], v: { x: 1240, w: 540 } },
    { t: 27.4, x: 1280, y: 640, zoom: 1.6, to: { x: 1600, zoom: 1.45 }, see: [], v: { follow: ["koko"], min: 640, max: 700, see: [] } },
  ],
  sfx: [
    ...motors(CAKE_X.filter(([t]) => t !== 6.01), 0.45), [0.3, "bibi_chirp", { gain: 0.5 }], [0.9, "bruno_gasp", { gain: 0.8 }], [2.35, "n_thud", { gain: 0.6 }], [2.45, "n_whoosh"], [2.9, "n_whoosh", { rate: 1.2 }], [3.65, "n_sparkle", { gain: 0.6 }], [4.0, "bruno_grr", { gain: 0.8 }],
    [7.3, "n_pop", { rate: 0.8, gain: 0.5 }], [8.45, "n_skid"], [9.2, "bruno_hmm"], [9.65, "n_cloth"], [10.15, "n_whoosh"], [10.6, "n_thud", { gain: 0.5 }], [11.0, "n_squeak"], [11.7, "bruno_grr", { gain: 0.6, rate: 1.15 }], [12.35, "n_squeak", { rate: 1.15 }],
    [13.2, "n_pop", { gain: 1.2 }], [13.25, "bruno_oh"], [14.05, "n_thud"], [14.25, "n_sparkle", { gain: 0.6 }], 
    [18.05, "bibi_laugh"], [19.0, "n_cloth", { gain: 0.4 }], [20.3, "koko_quack", { gain: 0.6, rate: 0.9 }],
    [21.9, "koko_gasp"], [21.95, "n_thud", { gain: 0.5 }], [22.1, "n_leaves", { gain: 0.6 }], [22.4, "n_thud", { gain: 0.6 }], [23.55, "n_cloth"], 
    [25.95, "koko_angry"], [26.6, "n_thud", { gain: 0.4, rate: 1.5 }], [27.0, "n_thud", { gain: 0.4, rate: 1.6 }], [27.5, "koko_quack"], [28.5, "n_whoosh"],
  ],
});
