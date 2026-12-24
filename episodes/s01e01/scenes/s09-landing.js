// S01E01 scene 09, "The landing": BRUNO gets ready to catch, the cake lands on the table
// instead, the car ends up in the bush, and BIBI says sorry by handing over the remote.
import { kf, progress, ease, lerp } from "../../../src/engine/math.js";
import { window01 } from "../../../src/engine/anim.js";
import { dust, hearts, leaves } from "../../../src/engine/draw.js";
import { scene, rolling, drawRolling } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { table } from "../../../src/assets/props/furniture.js";
import { remote, cake, plate, cup } from "../../../src/assets/props/story.js";
import { bush } from "../../../src/assets/props/outdoor.js";
import { sparkles, burst } from "../../../src/assets/props/effects.js";

const LAND = 9.2, TOP = 750;
const CAR_X = [[0, 885], [8, 885], [10.2, 1800, "inQuad"]];
const CAKE_X = [[0, 885], [4, 870], [5.6, 680], [7.0, 930], [8.0, 1180], [LAND, 1330]];
// Falling, wobbling from side to side, then a soft bounce on the table.
function cakeState(t) {
  const x = kf(t, CAKE_X);
  if (t < 4) return { x, y: lerp(290, 250, ease.outQuad(progress(t, 0, 4))), rot: 0.14 * Math.sin(t * 2), squash: 1 };
  if (t < LAND) return { x, y: lerp(250, TOP - 4, ease.inQuad(progress(t, 4, LAND))), rot: 0.3 * Math.sin((t - 4) * 3.4), squash: 1 };
  const d = t - LAND;
  const bounce = d < 0.7 ? Math.abs(Math.sin(d * 11)) * 46 * Math.exp(-5 * d) : 0;
  return { x: 1330, y: TOP - 4 - bounce, rot: 0, squash: d < 0.6 ? 1 - 0.25 * Math.exp(-6 * d) * Math.cos(d * 22) : 1 };
}
const drawCake = (c, t) => {
  const s = cakeState(t);
  c.save(); c.translate(s.x, s.y); c.rotate(s.rot);
  plate(c, 0, 3, 92);
  cake(c, 0, 0, { scale: 0.88, squash: s.squash, jiggle: t > LAND ? 0.5 * Math.exp(-3 * (t - LAND)) * Math.sin((t - LAND) * 18) : 0 });
  c.restore();
};
const up = A.look(0, -1, -0.24);
const sag = (at) => (ch, t) => ({ sy: 1 - 0.09 * window01(t, at, at + 1.1, 0.4, 0.5), sx: 1 + 0.05 * window01(t, at, at + 1.1, 0.4, 0.5), tilt: 0.14 * window01(t, at, at + 1.1, 0.4, 0.5) });
const watcher = (who, x, extra = {}) => ({ who, x, face: [[0, "surprised"], [9.3, "surprised"], [10.6, "happy"]], acts: [[0, 9.6, up], [12, 13.6, sag(12)]], ...extra });

export default scene({
  id: "s09-landing",
  duration: 16,
  set: yard,
  music: [[0, "suspense", 88], [LAND, "morning", 92]],
  ambience: "garden",
  shake: [[LAND, 6]],
  cast: [
    {
      who: "bruno", x: [[0, 500], [4, 500], [5.6, 640, "inOutSine"], [7.0, 900, "inOutSine"], [8.0, 940]], y: 920,
      face: [[0, "surprised"], [4.4, "happy"], [6.6, "surprised"], [7.6, "panic"], [9.3, "surprised"], [10.4, "happy"], [13.4, "surprised"], [14.3, "happy"]],
      yaw: [[0, 0.3], [4, 0.3], [4.4, 0.6], [6, 0.9], [7.6, 1.2], [12, 0.5], [13.4, 0.9]],
      acts: [
        [0, 4, up],
        [4.2, 7.6, (ch) => ({ hands: [[-160, -262, 40], [160, -262, 40]], tilt: -0.2, look: [0.3, -1] })],
        [7.6, 9.0, A.fall()],
        [12, 13.4, sag(12)],
        [14.4, 16, A.hands([[-116, -104, 14], [150, -200, 40]])],
      ],
    },
    watcher("bibi", 690, {
      x: [[0, 690], [12.6, 690], [13.6, 1150, "inOutSine"]], yaw: [[0, 0.55], [12.6, 0.6], [13.6, -0.8]],
      face: [[0, "surprised"], [10.6, "happy"], [12.6, "sad"], [14.6, "happy"]], y: 910,
      acts: [[0, 9.6, up], [13.6, 14.8, A.hands([[-96, -130, 60], [20, -126, 80]])], [14.8, 16, A.jump(60, 0.4)]],
    }),
    watcher("koko", 170), watcher("mimi", 1560, { face: [[0, "surprised"], [10, "happy"]], acts: [[0, 9.6, up], [10.2, 11.8, A.clap()], [12, 13.6, sag(12.2)]] }),
    watcher("toro", 330, { acts: [[0, 9.6, up], [12, 13.6, A.yawn()]] }),
    { who: "zipp", x: 1720, face: [[0, "surprised"], [10, "happy"]], yaw: -0.4, acts: [[0, 9.6, up], [10.4, 12, A.screen("done")]] },
    { who: "pipo", x: [[0, 1100], [10, 1100], [12, 1420]], air: [[0, 430], [9.2, 380], [10.5, 330]], face: "happy", yaw: -0.5 },
  ],
  watch: [[0, "cake"]],
  split: 890,
  middle: ({ c, t }) => {
    table(c, 1330, TOP, 420, 885, {});
    cup(c, 1470, TOP, t);
  },
  over: ({ c, t, hand }) => {
    drawCake(c, t);
    if (t < 8) drawRolling(c, rolling(t, 885, 915), { bare: true });
    else drawRolling(c, rolling(t, CAR_X, 915), { bare: true });
    bush(c, 1850, 900, 1.05, t > 10.1 && t < 11 ? Math.sin(t * 45) * 8 * (11 - t) : 0);
    leaves(c, 1800, 800, t, 10.15, 18);
    dust(c, 1330, TOP, t, LAND);
    dust(c, 940, 900, t, 7.9);
    if (t >= LAND && t < 11.4) sparkles(c, 1330, 620, t, 170, 8);
    if (t >= 14.7 && t < 16) hearts(c, 1040, 560, t, 14.7);
    // The remote passes from BIBI to BRUNO: an apology without words.
    if (t >= 9) {
      const give = progress(t, 14.0, 14.5);
      const [bx, by] = hand("bibi", 0), [ux, uy] = hand("bruno", 1);
      remote(c, lerp(bx + 16, ux, give), lerp(by - 4, uy, give), { scale: 0.7, lit: false });
    }
  },
  things: { cake: (t) => { const s = cakeState(t); return [s.x, s.y - 90, 170, 190]; } },
  shots: [
    { t: 0, x: 960, y: 520, zoom: 1.1, to: { y: 540, zoom: 1.14 }, see: ["cake", "bruno", "bibi"], v: { x: 820, w: 940, anchor: 0.72 } },
    { t: 4, follow: ["bruno", "cake"], zoom: 1.2, min: 1.15, pad: 500, y: 520, see: ["bruno", "cake"], v: { follow: ["cake", "bruno"], min: 700, max: 900, anchor: 0.74, see: ["cake"] } },
    { t: 8, x: 1330, y: 640, zoom: 1.8, to: { y: 660, zoom: 2.05 }, hold: 2, see: ["cake"], v: { x: 1330, w: 620, anchor: 0.7 } },
    { t: 10, x: 1560, y: 720, zoom: 1.8, to: { x: 1620 }, see: [], v: { x: 1660, w: 640 } },
    { t: 11.6, x: 900, y: 700, zoom: 1.13, see: ["bruno", "bibi", "koko", "mimi", "toro"], v: { x: 700, w: 940, to: { x: 1000, w: 800 }, see: ["bruno"] } },
    { t: 13.5, x: 1040, y: 700, zoom: 1.9, to: { zoom: 2.1 }, see: ["bruno", "bibi"], v: { x: 1040, w: 560 } },
  ],
  sfx: [
    [0.2, "mimi_ooh", { gain: 0.5, rate: 0.85 }], [0.7, "n_sparkle", { gain: 0.6, rate: 0.8 }], [2.4, "n_tweet", { gain: 0.5, rate: 0.8 }], [4.0, "n_fall"], [4.4, "bruno_cheer", { gain: 0.5 }], [5.6, "n_step", { gain: 0.6 }], [6.2, "n_whoosh", { gain: 0.5 }], [7.0, "n_fall", { rate: 1.2 }], [7.65, "bruno_oh"], [8.2, "n_thud", { gain: 0.6 }],
    [8.1, "n_motor", { dur: 2, rate: 1.1, gain: 0.5 }], [LAND, "n_thud", { gain: 1.1 }], [LAND + 0.05, "n_chime"], [LAND + 0.35, "n_spring", { gain: 0.4, rate: 1.5 }], [10.15, "n_leaves"], [10.2, "n_thud", { gain: 0.4 }], [10.45, "n_beep"], [10.6, "mimi_cheer"],
    [12.1, "bruno_hmm"], [12.35, "toro_yawn", { gain: 0.6, rate: 1.2 }], [13.0, "bibi_gasp", { gain: 0.35, rate: 0.8 }], [14.2, "n_clink"], [14.55, "bruno_cheer", { gain: 0.6 }], [14.85, "bibi_chirp"], [15.0, "n_sparkle"],
  ],
});
