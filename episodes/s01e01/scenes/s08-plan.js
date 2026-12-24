// S01E01 scene 08, "The plan": TORO frees the stuck button, MIMI points to the tablecloth,
// everyone takes a job, and the cake takes off.
import { kf, progress, ease, lerp } from "../../../src/engine/math.js";
import { window01 } from "../../../src/engine/anim.js";
import { exclaim, dust } from "../../../src/engine/draw.js";
import { scene, rolling, drawRolling, motors } from "../../../src/story/director.js";
import { A, presses, pressed } from "../../../src/story/acts.js";
import { reach } from "../../../src/assets/characters/act.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { table } from "../../../src/assets/props/furniture.js";
import { remote, cake, plate, car, cup } from "../../../src/assets/props/story.js";
import { toolbox, screwdriver } from "../../../src/assets/props/outdoor.js";
import { sparkles, bulb } from "../../../src/assets/props/effects.js";
import { disc } from "../../../src/assets/environments/kit.js";

const CAKE_X = [[0, 2300], [14, -250, "hold"], [16.4, 250, "inQuad"], [18.6, 520, "linear"], [20.6, 885, "inQuad"]];
const cakeAt = (t) => rolling(t, CAKE_X, 915);
const HIT = 20.6;
const PRESSES = presses(14, 21, 8);
// The launched cake: quick up, then hanging in slow motion.
function flight(t) {
  const p = progress(t, HIT, 25.6);
  return { x: 885 + 26 * Math.sin((t - HIT) * 1.6), y: 850 - 520 * ease.outQuad(p), spin: 0.22 * Math.sin((t - HIT) * 1.9), jiggle: 0.5 * Math.sin((t - HIT) * 3.2) };
}

// The cloth stretched between BRUNO's and KOKO's paws.
function cloth(c, a, b, sag) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag];
  c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(mid[0], mid[1] + sag, ...b);
  c.lineTo(b[0], b[1] + 46); c.quadraticCurveTo(mid[0], mid[1] + sag + 62, a[0], a[1] + 46); c.closePath();
  c.fillStyle = "#f59ab0"; c.fill();
  c.strokeStyle = "#7a5560"; c.lineWidth = 5; c.lineJoin = "round"; c.stroke();
}

export default scene({
  id: "s08-plan",
  duration: 26,
  set: yard,
  music: [[0, "sneaky", 96], [5, "morning", 104], [13.8, "chase", 140], [20.6, "suspense", 84]],
  ambience: "garden",
  cast: [
    {
      who: "toro", to: 9, x: 720,
      yaw: [[0, 0.45]],
      face: [[0, "normal"], [1.4, "confused"], [2.4, "tired"], [4.4, "smug"], [5, "happy"]],
      acts: [[1.1, 2.6, A.think()], [2.6, 4.3, (ch, t) => ({ hands: [[-20, -92, 62], [56, -96 + 10 * Math.sin(t * 14), 60]], look: [0.4, 0.9] })], [4.4, 5.4, A.hands([[-30, -120, 60], [70, -128, 40]])]],
    },
    {
      who: "bibi", to: 26,
      x: [[0, 470], [5, 470], [8.9, 500], [9, 1500, "hold"], [14, 1500], [21, 1500], [22, 1420]],
      yaw: [[0, 0.9], [5, 0.9], [8.9, 0.6], [9, -0.7, "hold"], [13.9, -0.9], [21, -0.9]],
      face: [[0, "sad"], [4.6, "happy"], [9, "smug"], [14, "angry"], [19.6, "surprised"], [23, "happy"]],
      acts: [
        [0.2, 1.2, A.hands([[-10, -130, 90], [70, -128, 70]])],
        [4.5, 5.6, A.jump(90, 0.45)],
        [14, 21, A.press(PRESSES)],
        [23, 26, A.clap()],
      ],
    },
    {
      who: "mimi", from: 4.6, x: [[4.6, 1200], [6, 980, "outQuad"], [8.8, 980], [9.6, 300, "inOutSine"]],
      yaw: [[4.6, -1.2], [6, -0.2], [6.6, 0.9], [8.6, 0.9], [8.9, -1.2], [9.8, 0.5]],
      face: [[4.6, "normal"], [6.2, "surprised"], [6.8, "happy"], [20.6, "surprised"]],
      acts: [[6.2, 6.8, A.jump(70, 0.35)], [6.8, 8.7, A.point(1.05)], [13, 19, A.clap()], [20.8, 26, A.hands([[-22, -142, 66], [22, -142, 66]])]],
    },
    {
      who: "bruno", from: 5, x: [[5, 120], [6.2, 430, "outQuad"], [9.2, 430], [10.6, 690, "inOutSine"]], y: 905,
      yaw: [[5, 1.2], [6.2, 0.5], [9.2, 0.9], [10.8, 1.1]],
      face: [[5, "normal"], [7.2, "surprised"], [8, "happy"], [10.6, "angry"], [20.6, "surprised"], [24, "happy"]],
      acts: [
        [10.6, 26, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, 66, -120, 46), reach(yaw, 98, -120, 30)], sy: t > 19.6 ? 0.9 : 1, lean: -0.06 * window01(t, 11.4, 13) })],
      ],
    },
    {
      who: "koko", from: 5, x: [[5, -60], [6.6, 250, "outQuad"], [9.2, 250], [10.8, 1100, "inOutSine"]], y: 900,
      yaw: [[5, 1.2], [6.6, 0.5], [9.2, 1.2], [10.8, 0.9], [11.2, -1.1]],
      face: [[5, "normal"], [7.4, "smug"], [10.8, "angry"], [20.6, "surprised"], [24, "happy"]],
      acts: [[7, 8.8, A.adjustGlasses()], [10.8, 26, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, -96, -122, 46), reach(yaw, -64, -122, 30)], spread: [0.35, 0.35], bend: [20, 20], lean: -0.04 })]],
    },
    {
      who: "zipp", from: 12.6, x: [[12.6, -250], [14, 180, "outQuad"]], y: 900,
      yaw: [[12.6, 1.3], [14, 0.9]], face: [[12.6, "happy"], [20.6, "surprised"]],
      acts: [[14.2, 21, A.extend(150)], [21, 26, A.screen("target")]],
    },
    {
      who: "pipo", from: 14.6, x: [[14.6, -200], [17, 700, "outQuad"], [20.6, 960], [23, 1120]],
      air: [[14.6, 560], [17, 500], [20.6, 470], [23, 560]], yaw: [[14.6, 1.1], [18, 0.2]],
      face: [[14.6, "happy"], [20.6, "surprised"], [23, "happy"]],
      acts: [[17, 20.6, A.chirp()]],
    },
  ],
  watch: [[0, "remote"], [14, "cake"]],
  split: 890,
  middle: ({ c, t }) => {
    // MIMI's tea table: the cloth leaves it when BRUNO and KOKO pick it up.
    table(c, 1330, 750, 420, 880, t < 9.6 ? { cloth: "#f59ab0" } : {});
    cup(c, 1470, 750, t);
  },
  over: ({ c, t, hand, actor }) => {
    if (t >= 14 && t < HIT) drawRolling(c, cakeAt(t));
    if (t < 9) toolbox(c, 920, 885, 0.6);
    // Remote: BIBI → TORO → (fixed) → BIBI.
    let at;
    if (t < 0.7) { const [x, y] = hand("bibi", 0); at = [x + 18, y - 4]; }
    else if (t < 1.2) { const p = progress(t, 0.7, 1.2), [x0, y0] = hand("bibi", 0); at = [lerp(x0 + 18, 800, p), lerp(y0, 800, p)]; }
    else if (t < 5) at = [800, 800];
    else if (t < 5.5) { const p = progress(t, 5, 5.5), [x1, y1] = hand("bibi", 0); at = [lerp(800, x1 + 18, p), lerp(800, y1, p) - 70 * Math.sin(Math.PI * p)]; }
    else if (t >= 9 && t < 26) { const [x, y] = hand("bibi", 0); at = [x - 20, y - 4]; }
    if (at) remote(c, at[0], at[1], { press: pressed(PRESSES, t) ? 1 : 0, scale: 0.72, lit: true });
    if (t >= 1.4 && t < 4.4) {
      // Close-up business: the red button is jammed down until the screwdriver pops it up.
      const stuckButton = t < 4.1;
      disc(c, at[0] - 10, at[1] + (stuckButton ? 4 : -4), 12, stuckButton ? 7 : 13, "#e5675c");
      if (t > 2.6) screwdriver(c, at[0] - 40, at[1] + 60 + 7 * Math.sin(t * 14), 0.55, 0.9);
    }
    if (t >= 4.1 && t < 4.8) sparkles(c, at[0], at[1], t, 90, 6);
    exclaim(c, 720, 560, t, 2.3, 3.4);
    if (t >= 4.3 && t < 5.6) bulb(c, 700, 540, t, 4.3);
    // The cloth.
    if (t >= 9.6) {
      const k = progress(t, 9.6, 10.8);
      const a = hand("bruno", 1), b = hand("koko", 0);
      const from = [1120, 750], to = [1540, 750];
      const left = [lerp(from[0], a[0], k), lerp(from[1], a[1], k)], right = [lerp(to[0], b[0], k), lerp(to[1], b[1], k)];
      const caught = t > HIT ? Math.exp(-(t - HIT) * 3) * Math.cos((t - HIT) * 18) : 0;
      cloth(c, left, right, lerp(34, 10, progress(t, 11, 12.4)) + 44 * caught);
    }
    if (t >= HIT) {
      // The car stays in the cloth; the cake sails on.
      car(c, 885, 915 - 40 * Math.exp(-(t - HIT) * 4) * Math.abs(Math.sin((t - HIT) * 12)), { scale: 0.88 });
      const f = flight(t);
      c.save(); c.translate(f.x, f.y); c.rotate(f.spin); plate(c, 0, 3, 98 * 0.88); cake(c, 0, 0, { scale: 0.88, jiggle: f.jiggle }); c.restore();
      if (t > 21.4) sparkles(c, f.x, f.y - 90, t, 170, 8);
      dust(c, 885, 900, t, HIT);
    }
  },
  things: {
    cake: (t) => { if (t < HIT) { const r = cakeAt(t); return [r.x, r.y - 130, 170, 220]; } const f = flight(t); return [f.x, f.y - 90, 170, 200]; },
    remote: () => [790, 790, 150, 120],
  },
  shots: [
    { t: 0, x: 690, y: 740, zoom: 1.85, to: { x: 720, zoom: 2.0 }, see: ["toro"], v: { x: 700, w: 660 } },
    { t: 2.6, x: 790, y: 780, zoom: 3.0, to: { zoom: 3.3 }, see: ["remote"], v: { x: 785, w: 400 } },
    { t: 4.3, x: 640, y: 700, zoom: 1.8, see: ["toro", "bibi"], v: { x: 620, w: 640 } },
    { t: 6, x: 1100, y: 670, zoom: 1.6, to: { zoom: 1.75 }, see: ["mimi"], v: { x: 1120, w: 700 } },
    { t: 9, x: 880, y: 630, zoom: 1.25, to: { x: 900, zoom: 1.35 }, hold: 3, see: [], v: { follow: ["koko", "bruno"], min: 660, max: 900, see: [] } },
    { t: 12, x: 890, y: 690, zoom: 1.8, see: ["bruno", "koko"], v: { x: 890, w: 720 } },
    { t: 14, x: 850, y: 620, zoom: 1.12, see: ["bibi", "bruno", "koko"], v: { follow: ["cake"], min: 760, max: 820, see: ["cake"] } },
    { t: 18.6, x: 885, y: 720, zoom: 1.8, to: { zoom: 2.0 }, see: ["cake"], v: { follow: ["cake"], min: 620, max: 680 } },
    { t: 20.6, x: 885, y: 620, zoom: 1.45, to: { y: 510, zoom: 1.6 }, see: ["cake"], v: { x: 885, w: 700, anchor: 0.72 } },
  ],
  sfx: [
    [0.25, "bibi_gasp", { gain: 0.5 }], [1.0, "n_clink", { gain: 0.5 }], [1.4, "toro_hum"], [2.35, "n_pop", { gain: 0.5 }], [2.7, "n_clink"], [3.1, "n_clink", { rate: 1.2 }], [3.5, "n_servo", { gain: 0.5 }], [4.1, "n_pop", { gain: 1.2 }], [4.15, "n_chime", { gain: 0.6 }], [4.5, "bibi_chirp"], [5.5, "n_clink", { gain: 0.4 }],
    [6.2, "mimi_ooh"], [6.9, "mimi_cheer"], [7.25, "bruno_gasp", { gain: 0.6 }], [7.9, "bruno_cheer", { gain: 0.6 }], [8.0, "koko_quack", { gain: 0.6 }],
    [9.6, "n_whoosh"], [10.0, "n_cloth", { gain: 0.6 }], [11.2, "n_cloth"], [11.9, "bruno_hmm"], [12.4, "koko_quack"], [13.0, "mimi_cheer", { gain: 0.5 }],
    [13.2, "n_motor", { dur: 0.8, gain: 0.4 }], [14.2, "n_beep"], [14.4, "n_servo", { gain: 0.6 }], ...motors(CAKE_X.filter(([t]) => t !== 14), 0.55),
    [16.2, "n_tweet"], [17.1, "pipo_sing"], [18.7, "n_scan", { gain: 0.5 }], [19.6, "bruno_grr", { gain: 0.6 }],
    [20.6, "n_spring", { gain: 1.2 }], [20.62, "n_thud", { gain: 0.7 }], [20.75, "n_whoosh"], [21.2, "n_sparkle"], [22.0, "mimi_ooh", { gain: 0.5, rate: 0.8 }], [23.0, "bibi_gasp", { gain: 0.5, rate: 0.85 }], [24.0, "n_sparkle", { rate: 0.8 }], [24.9, "bruno_oh", { gain: 0.5, rate: 0.8 }],
  ],
});
