// S01E01 scene 06, "Mayhem in the yard": MIMI's tea table, a sprinkler, a soft slip,
// unbothered TORO, and a remote that no longer works.
import { kf, clamp, progress } from "../../../src/engine/math.js";
import { window01 } from "../../../src/engine/anim.js";
import { dizzyStars, dust, hearts } from "../../../src/engine/draw.js";
import { scene, rolling, drawRolling, motors, drawPressing } from "../../../src/story/director.js";
import { A, pressed } from "../../../src/story/acts.js";
import { reach } from "../../../src/assets/characters/act.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { table } from "../../../src/assets/props/furniture.js";
import { remote, cup } from "../../../src/assets/props/story.js";
import { wateringCan, flowerPot, sprinkler, toolbox } from "../../../src/assets/props/outdoor.js";
import { burst, sparkles } from "../../../src/assets/props/effects.js";

const CAKE_X = [[0, 2500], [1.8, 2300], [3.7, -300, "linear"], [17.9, -300], [18, -200, "hold"], [19.4, 1450], [20.4, 900], [21.5, 1450], [22.6, 900], [24.2, -300, "inQuad"], [27.0, -300], [27.01, -200], [29.9, 2300, "linear"]];
// Round TORO: in front going right, behind going left.
const CAKE_Y = [[0, 935], [19.3, 935], [19.5, 845, "hold"], [20.4, 845], [20.6, 935, "hold"], [21.4, 935], [21.6, 845, "hold"], [22.6, 845], [22.8, 935, "hold"]];
const cakeAt = (t) => rolling(t, CAKE_X, CAKE_Y);
// Frantic, but still one click per strike.
const PRESSES = [27.3, 27.8, 28.3];
const toroLook = (t) => clamp((cakeAt(t).x - 1160) / 420, -1, 1) * 1.0;

export default scene({
  id: "s06-yard",
  duration: 30,
  set: yard,
  music: [[0, "morning", 100], [1.8, "chase", 150], [18, "sneaky", 92], [27, "chase", 150]],
  ambience: "garden",
  shake: [[15.3, 9]],
  cast: [
    {
      who: "mimi", from: 0, to: 6,
      x: 820, yaw: [[0, -0.5], [2.1, -0.5], [2.4, 0.3], [4.4, 0.3]],
      face: [[0, "happy"], [2.2, "surprised"], [3.5, "happy"]],
      acts: [
        [0, 2.3, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, -96, -122, 40), reach(yaw, -60, -96, 40)], tilt: 0.12 * Math.sin(t * 2.4), sy: 1 + 0.02 * Math.sin(t * 4.8) })],
        [2.25, 3.6, A.jump(230, 0.75)],
        [2.4, 3.4, A.pose({ ears: -0.2 })],
        [3.9, 6, A.clap()],
      ],
    },
    {
      who: "bruno", from: 6, to: 12, x: [[6, -250], [8, 1000, "outQuad"], [10.6, 1000], [12, 2150, "inQuad"]], y: 905,
      yaw: [[6, 1.3], [7.8, 1.3], [8.2, 0], [10.5, 0], [10.8, 1.3]],
      face: [[6, "panic"], [8, "surprised"], [8.5, "happy"]],
      acts: [[8.1, 9.3, A.cheer()], [9.3, 10.5, A.shake()], [9.3, 10.5, A.pose({ blink: 1 })]],
    },
    {
      who: "koko", from: 12, to: 18,
      x: [[12, -260], [13.4, 640, "linear"], [15.3, 1080, "outQuad"], [16.9, 1080], [18, 2100, "inQuad"]], y: 905, gait: "auto",
      yaw: [[12, 1.3], [13.3, 1.3], [13.6, 0.2], [16.8, 0.2], [17.1, 1.3]],
      face: [[12, "angry"], [13.4, "panic"], [15.3, "surprised"], [15.9, "angry"]],
      acts: [
        [13.4, 15.3, A.spin(2)],
        [13.4, 15.3, A.wings("up")],
        // A soft landing on the wet grass, sitting down.
        [15.3, 16.6, (ch, t) => ({ lift: -74 * (1 - progress(t, 16.2, 16.55)), feet: [[-54, -90, 66], [54, -90, 66]], sy: 1 - 0.2 * Math.exp(-6 * (t - 15.3)) * Math.cos((t - 15.3) * 18), sx: 1.06 })],
        [15.9, 16.7, A.flap(22)],
        [16.6, 17.0, A.jump(60, 0.25)],
      ],
    },
    {
      who: "toro", from: 18, x: 1160,
      yaw: [[18, 0.2]],
      face: [[18, "tired"], [20, "normal"], [22.8, "tired"], [23.6, "confused"]],
      acts: [
        [18.1, 19.3, A.wrench()],
        [18.1, 19.3, (ch, t) => ({ hands: [[-30, -76 + 6 * Math.sin(t * 9), 62], [46, -92 + 8 * Math.sin(t * 9), 62]], look: [0.3, 0.8] })],
        [19.4, 24, (ch, t) => ({ headYaw: toroLook(t), look: [toroLook(t), 0] })],
        [22.9, 24.6, A.yawn()],
        [24.6, 25, A.think()],
      ],
    },
    {
      who: "pipo", from: 24.4, to: 30,
      x: [[24.4, -100], [26.2, 830, "outQuad"], [27.2, 860], [30, 1500, "inOutSine"]],
      air: [[24.4, 520], [26.2, 330], [27.2, 300], [30, 560]],
      yaw: [[24.4, 1.1], [26.2, 0.3], [27.4, 1.1]], face: [[24.4, "tired"], [26.5, "surprised"], [27.4, "happy"]],
    },
    {
      who: "bibi", from: 25, x: [[25, -250], [26.5, 790, "outQuad"]],
      yaw: [[25, 1.25], [26.5, 0.6], [27.0, 0.6], [27.3, 0.9]],
      face: [[25, "panic"], [26.7, "happy"], [28.2, "confused"]],
      acts: [
        [26.4, 27.0, A.hands([[-20, -205, 40], [52, -210, 40]])],
        [27.0, 28.6, A.press(PRESSES)],
        [28.6, 29.3, (ch, t) => ({ hands: [[-30 + 14 * Math.sin(t * 34), -150, 60], [40 + 14 * Math.sin(t * 34), -150, 60]] })],
        [29.3, 30, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, 40, -176, 50), ch.pose.hands[1]], tilt: 0.34 })],
      ],
    },
  ],
  watch: [[0, "cake"]],
  under: ({ c, t }) => {
    if (t < 6) {
      table(c, 1350, 750, 420, 880, { cloth: "#f59ab0" });
      cup(c, 1270, 750, t); cup(c, 1420, 750, t + 1);
      for (let i = 0; i < 4; i++) flowerPot(c, 560 + i * 62, 880, 0.75);
    }
    if (t >= 6 && t < 12) sprinkler(c, 1000, 880, t);
    if (t >= 12 && t < 18) sprinkler(c, 560, 880, t);
    if (t >= 18 && t < 24.4) toolbox(c, 1330, 885, 0.6);
    if (cakeAt(t).y < 875) drawRolling(c, cakeAt(t));
  },
  over: ({ c, t, hand, actor }) => {
    if (cakeAt(t).y >= 875) drawRolling(c, cakeAt(t));
    if (t < 2.3) { const [x, y] = hand("mimi", 0); wateringCan(c, x - 6, y + 46, { pour: 1, t, dir: -1 }); }
    else if (t < 6) wateringCan(c, 690, 880, { dir: -1 });
    if (t >= 4 && t < 6) hearts(c, 820, 470, t, 4);
    if (t >= 9.3 && t < 10.6) for (let k = 0; k < 3; k++) burst(c, 1000, 640, t, 9.3 + k * 0.4, { count: 14, speed: 420 });
    if (t >= 15.3 && t < 17) burst(c, 1080, 830, t, 15.3, { color: "#fff4dc", rx: 6, ry: 15, gravity: 260, life: 1.4 });
    dust(c, 1080, 900, t, 15.3);
    if (t >= 15.3 && t < 16.2) dizzyStars(c, actor("koko").x, 560, t);
    if (t >= 24.4) {
      // PIPO tires and lets go; BIBI catches it.
      let at;
      if (t < 26.4) { const p = actor("pipo"); at = [p.x, p.y - p.pose.lift + 26]; }
      else if (t < 26.75) { const p = progress(t, 26.4, 26.75), from = actor("pipo"), [hx, hy] = hand("bibi", 0); const y0 = from.y - from.pose.lift + 26; at = [from.x + (hx + 16 - from.x) * p, y0 + (hy - y0) * p * p]; }
      else if (t >= 27 && t < 28.6) { drawPressing(c, actor("bibi"), pressed(PRESSES, t)); return; }
      else { const [x, y] = hand("bibi", 0); at = [x + 18, y - 4]; }
      remote(c, at[0], at[1], { scale: 0.72, lit: t < 28.6 });
    }
  },
  things: { cake: (t) => { const r = cakeAt(t); return [r.x, r.y - 130, 170, 220]; } },
  shots: [
    { t: 0, x: 900, y: 650, zoom: 1.55, to: { zoom: 1.65 }, see: ["mimi"], v: { x: 830, w: 620 } },
    { t: 3.7, x: 830, y: 660, zoom: 2.0, to: { zoom: 2.2 }, see: ["mimi"], v: { x: 820, w: 520 } },
    { t: 6, follow: ["bruno"], zoom: 1.45, min: 1.3, pad: 900, y: 640, see: [], v: { follow: ["bruno"], min: 700, max: 760 } },
    { t: 8.1, x: 1000, y: 650, zoom: 1.75, to: { zoom: 1.9 }, see: ["bruno"], v: { x: 1000, w: 640 } },
    { t: 10.6, follow: ["bruno"], zoom: 1.4, min: 1.3, pad: 900, y: 640, v: { follow: ["bruno"], min: 700, max: 760 } },
    { t: 12, follow: ["koko"], zoom: 1.6, min: 1.3, pad: 800, y: 640, see: [], v: { follow: ["koko"], min: 700, max: 760 } },
    { t: 15.3, x: 1080, y: 690, zoom: 2.0, to: { zoom: 2.2 }, see: ["koko"], v: { x: 1080, w: 560 } },
    { t: 16.95, follow: ["koko"], zoom: 1.6, min: 1.3, pad: 800, y: 660, see: [], v: { follow: ["koko"], min: 640, max: 700, see: [] } },
    { t: 18, x: 1180, y: 680, zoom: 1.75, see: ["toro"], v: { x: 1180, w: 640 } },
    { t: 19.4, x: 1170, y: 690, zoom: 1.6, to: { zoom: 1.75 }, see: ["toro"], v: { x: 1160, w: 660 } },
    { t: 22.9, x: 1160, y: 730, zoom: 2.5, to: { zoom: 2.75 }, see: ["toro"], v: { x: 1160, w: 460 } },
    { t: 24.6, x: 800, y: 560, zoom: 1.45, to: { zoom: 1.55 }, see: [], v: { x: 800, w: 760 } },
    { t: 27, x: 860, y: 660, zoom: 1.75, to: { zoom: 2.0 }, hold: 3, see: ["bibi"], v: { x: 810, w: 560 } },
  ],
  sfx: [
    [0.4, "mimi_ooh", { gain: 0.6, rate: 1.1 }], [0.6, "n_splash", { gain: 0.3 }], [1.6, "n_splash", { gain: 0.25 }], ...motors(CAKE_X.filter(([t]) => t !== 18 && t !== 27.01), 0.5),
    [2.2, "mimi_ooh"], [2.45, "n_spring"], [2.5, "n_whoosh", { pan: -0.3 }], [3.25, "n_thud", { gain: 0.5, rate: 1.3 }], [3.95, "mimi_cheer"], [4.6, "n_clink", { gain: 0.4 }], [5.0, "n_clink", { gain: 0.4, rate: 1.2 }],
    [7.6, "n_skid", { gain: 0.6 }], [8.2, "n_splash"], [8.4, "bruno_cheer"], [9.3, "n_splash"], [9.35, "n_cloth"], [9.8, "n_splash", { rate: 1.3, gain: 0.7 }], [10.7, "bruno_yum"],
    [12.3, "koko_angry", { gain: 0.8 }], [13.4, "n_skid"], [13.5, "koko_gasp"], [13.6, "n_whoosh"], [14.3, "n_whoosh", { rate: 1.2 }], [15.3, "n_thud"], [15.35, "n_splash", { gain: 0.6 }], [15.5, "n_sparkle", { gain: 0.6 }], [16.0, "koko_quack"], [16.6, "n_spring"], [17.1, "koko_grumble", { gain: 0.6 }],
    [18.2, "n_servo", { gain: 0.6 }], [18.6, "n_clink", { gain: 0.5 }], [19.0, "toro_hum"], [20.2, "n_whoosh", { gain: 0.4 }], [21.3, "n_whoosh", { gain: 0.4, pan: -0.4 }], [22.95, "toro_yawn"], [24.65, "toro_hum", { rate: 1.1, gain: 0.7 }],
    [24.9, "n_tweet", { pan: -0.3 }], [26.2, "pipo_sing", { gain: 0.5, rate: 0.8 }], [26.4, "n_fall", { gain: 0.6 }], [26.75, "n_pop"], [28.65, "n_cloth", { gain: 0.5 }], [28.9, "n_beep", { gain: 0.35 }], 
  ],
});
