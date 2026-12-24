// S01E01 scene 07, "Robot to the rescue": ZIPP scans, locks on, reaches out and, being
// a little too helpful, shoves the car faster.
import { progress } from "../../../src/engine/math.js";
import { window01 } from "../../../src/engine/anim.js";
import { exclaim, dust } from "../../../src/engine/draw.js";
import { scene, rolling, drawRolling, motors } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { workshop, yard } from "../../../src/assets/environments/sets.js";
import { burst, sparkles } from "../../../src/assets/props/effects.js";

const CAKE_X = [[0, 1600], [4.9, 1600], [4.95, 1180, "hold"], [7, 1050, "inOutSine"], [9.999, 1050], [10, 620], [12.2, 1500, "linear"], [13.4, 2000], [14.6, 1100], [15.9, 1800], [15.95, 1520, "hold"], [19, 1420, "inOutSine"], [21.9, 1420], [22.1, 1520, "outQuad"], [23.6, 2600, "inQuad"], [25, 2600], [25.01, -300], [26.6, -300], [28, 1700, "linear"]];
const cakeAt = (t) => rolling(t, CAKE_X, 930);
const group = [["bruno", 250, 640], ["bibi", 430, 800], ["koko", 620, 900]];

export default scene({
  id: "s07-robot",
  duration: 28,
  set: (t) => (t < 5 ? workshop : yard),
  music: [[0, "sneaky", 104], [8, "chase", 150], [16, "suspense", 110], [22, "chase", 156], [24, "suspense", 92], [26.4, "chase", 156]],
  ambience: "garden",
  shake: [[22.05, 10]],
  cast: [
    {
      who: "zipp", to: 28,
      x: [[0, 1620], [3.4, 1620], [4.9, 900, "inQuad"], [5, 760, "hold"], [9.999, 760], [10, 180, "hold"], [11, 260], [12.2, 1150, "inQuad"], [13.4, 1650], [14.6, 1450], [15.95, 1500], [15.99, 560, "hold"], [20.6, 930, "inOutSine"], [22.0, 1010], [22.4, 1010], [25, 960], [26.6, 960], [28, 2100, "inQuad"]],
      y: [[5, 900]],
      yaw: [[0, -0.3], [3.3, -0.3], [3.7, -1.1], [4.9, -1.1], [5, 0.7, "hold"], [10, 0.7], [10.3, 1.3], [16, 1.3], [16.4, 1.15], [23.2, 1.15], [23.6, 0.2], [26.4, 0.2], [26.8, 1.3]],
      face: [[0, "tired"], [1.0, "surprised"], [1.8, "happy"], [5, "normal"], [10, "angry"], [16, "happy"], [22.3, "surprised"], [23.4, "confused"], [26.6, "happy"]],
      acts: [
        [0, 0.95, A.pose({ blink: 1, antenna: -0.6 })],
        [0.95, 1.7, A.headSpin(1)],
        [1.8, 3.2, A.scan()],
        [3.3, 5, A.wheel(34)],
        [5.3, 7.1, A.scan()],
        [7.1, 8.8, A.screen("target")],
        [8.8, 10, A.wheel(46)],
        [17.6, 22.5, A.extend(235)],
        [22.5, 23.4, A.screen("error")],
        [24.4, 26.4, A.screen("error")],
        [26.4, 28, A.screen("target")],
      ],
    },
    ...group.map(([who, x, late], i) => ({
      who, from: 16, x: [[16, x - late], [17.3 + i * 0.2, x, "outQuad"], [26.6, x], [28, x + 1500, "inQuad"]], y: who === "bruno" ? 890 : 875 + i * 6,
      face: [[16, "panic"], [18.6, "happy"], [22.2, "surprised"], [24.4, "confused"], [26.4, "angry"]],
      acts: [
        [19, 22.2, (ch, t) => ({ lean: 0.1 * window01(t, 19, 22), sy: 1 + 0.06 * window01(t, 19.4, 22), lift: 8 * Math.max(0, Math.sin(t * 8 + i)) })],
        [20.6, 22.2, A.cheer()],
        [22.2, 23.6, A.surprise()],
        [24.4, 26.4, A.blinks(24.9 + i * 0.12, 25.7 + i * 0.1)],
      ],
    })),
  ],
  watch: [[0, "cake"]],
  under: ({ c, t }) => {
    if (t >= 5) drawRolling(c, cakeAt(t));
  },
  over: ({ c, t, actor }) => {
    const z = actor("zipp");
    if (t >= 1.0 && t < 2.2) sparkles(c, z.x, 700, t, 120, 5);
    if (t >= 4.9 && t < 5) dust(c, z.x, 900, t, 4.9);
    if (t >= 7.2 && t < 8.8) {
      // The target frame locks on to the cake.
      const r = cakeAt(t), k = 1 + 0.6 * (1 - progress(t, 7.2, 7.8));
      c.strokeStyle = "#f3c969"; c.lineWidth = 7;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = r.x + sx * 120 * k, y = r.y - 130 + sy * 140 * k;
        c.beginPath(); c.moveTo(x - sx * 40, y); c.lineTo(x, y); c.lineTo(x, y - sy * 40); c.stroke();
      }
    }
    if (t >= 22 && t < 22.6) burst(c, 1390, 870, t, 22, { color: "#ffe066", count: 12, speed: 300, gravity: 100, rx: 8, ry: 8, life: 0.5 });
    exclaim(c, z.x, 640, t, 22.4, 23.6);
  },
  things: { cake: (t) => { const r = cakeAt(t); return [r.x, r.y - 130, 170, 220]; } },
  shots: [
    { t: 0, x: 1560, y: 730, zoom: 2.1, to: { zoom: 2.3 }, see: ["zipp"], v: { x: 1600, w: 520 } },
    { t: 3.3, follow: ["zipp"], zoom: 1.6, min: 1.4, pad: 800, y: 680, see: ["zipp"], v: { follow: ["zipp"], min: 620, max: 680 } },
    { t: 5, x: 960, y: 720, zoom: 2.0, to: { zoom: 2.15 }, hold: 3, see: ["zipp", "cake"], v: { follow: ["zipp", "cake"], min: 640, max: 900 } },
    { t: 7.1, x: 900, y: 735, zoom: 2.15, to: { x: 890, zoom: 2.35 }, see: ["zipp", "cake"], v: { follow: ["zipp", "cake"], min: 520, max: 640 } },
    { t: 8.8, x: 970, y: 720, zoom: 1.8, see: ["zipp", "cake"], v: { follow: ["zipp", "cake"], min: 640, max: 780 } },
    { t: 10, follow: ["cake", "zipp"], zoom: 1.55, min: 1.2, pad: 420, see: ["zipp"], v: { follow: ["zipp", "cake"], max: 900 } },
    { t: 16, x: 920, y: 660, zoom: 1.35, to: { x: 940 }, see: ["zipp", "cake"], v: { follow: ["zipp", "cake"], max: 900, see: ["zipp"] } },
    { t: 19, x: 470, y: 670, zoom: 1.7, to: { zoom: 1.85 }, see: ["bruno", "bibi", "koko"], v: { x: 450, w: 720 } },
    { t: 20.9, x: 1240, y: 720, zoom: 2.0, to: { zoom: 2.2 }, see: ["cake"], v: { x: 1330, w: 620 } },
    { t: 22.4, x: 1000, y: 700, zoom: 1.9, see: ["zipp"], v: { x: 1010, w: 600 } },
    { t: 23.6, x: 620, y: 660, zoom: 1.45, to: { zoom: 1.55 }, see: ["bruno", "bibi", "koko", "zipp"], v: { x: 610, w: 920 } },
    { t: 26.4, x: 800, y: 660, zoom: 1.3, to: { x: 1200 }, see: [], v: { follow: ["zipp", "bibi"], max: 900, see: [] } },
  ],
  sfx: [
    [0.3, "n_beep", { gain: 0.5, rate: 0.7 }], [0.95, "n_beep"], [1.2, "n_servo", { gain: 0.6 }], [1.8, "n_scan"], [2.9, "n_beep"], [3.35, "n_motor", { dur: 1.6, rate: 1.1, gain: 0.6 }],
    ...motors(CAKE_X.filter(([t]) => ![4.95, 10, 15.95, 25.01].includes(t)), 0.45), [5.3, "n_scan"], [6.6, "n_beep"], [7.2, "n_alert"], [8.0, "n_beep"], [8.85, "n_motor", { dur: 1.1, rate: 1.4, gain: 0.7 }],
    [10.2, "n_whoosh"], [10.3, "n_beep", { rate: 1.2 }], [11.0, "n_motor", { dur: 3, rate: 1.25, gain: 0.55 }], [13.5, "n_skid", { gain: 0.5 }], [14.1, "n_motor", { dur: 1.9, rate: 1.3, gain: 0.55 }],
    [16.6, "bruno_hmm", { gain: 0.6 }], [17.65, "n_servo"], [18.6, "mimi_ooh", { gain: 0.3, rate: 0.9 }], [19.1, "n_cloth"], [20.0, "n_servo", { rate: 1.2, gain: 0.7 }], [20.7, "bibi_giggle", { gain: 0.6 }], [20.9, "n_chime", { gain: 0.6 }],
    [22.0, "n_pop"], [22.05, "n_thud", { gain: 0.5, rate: 1.3 }], [22.25, "bruno_gasp"], [22.35, "koko_gasp", { gain: 0.7 }], [22.45, "n_beep"], [22.6, "n_alert", { gain: 0.6 }],
    [24.4, "n_beep", { gain: 0.35 }], [26.4, "n_alert"], [26.55, "koko_angry", { gain: 0.6 }], [26.7, "n_whoosh"],
  ],
});
