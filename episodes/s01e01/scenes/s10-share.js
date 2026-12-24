// S01E01 scene 10, "Sharing": a slice for all seven, one more self-driving cake from ZIPP,
// BRUNO guards his plate, everyone laughs, freeze.
import { kf, progress, lerp, ease } from "../../../src/engine/math.js";
import { exclaim, hearts } from "../../../src/engine/draw.js";
import { scene, rolling, drawRolling } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { table } from "../../../src/assets/props/furniture.js";
import { cake, plate, slice, fork, cup } from "../../../src/assets/props/story.js";
import { sparkles } from "../../../src/assets/props/effects.js";

const TOP = 750, FREEZE = 13.95;
// Where each plate ends up on the table, in serving order.
const SERVE = [["mimi", 1190], ["koko", 960], ["toro", 850], ["bibi", 650], ["pipo", 1070], ["zipp", 1300], ["bruno", 740]];
const served = (i) => 0.55 + i * 0.42;
const EXTRA_X = [[0, 1800], [7, 1800], [9.4, 940, "outQuad"]];
const cheer = (from) => [from, 15, A.laugh()];

export default scene({
  id: "s10-share",
  duration: 15,
  set: yard,
  state: () => ({ evening: 1 }),
  freezeAt: FREEZE,
  transitionOut: "iris",
  irisAt: [0.45, 0.55],
  music: [[0, "party", 116]],
  ambience: "garden",
  cast: [
    // Tall friends stand behind the table, small ones in front of it.
    {
      who: "bruno", x: 730, y: 880,
      face: [[0, "happy"], [7.9, "normal"], [8.6, "surprised"], [9.6, "panic"], [11.6, "angry"], [12.6, "happy"]],
      yaw: [[0, 0.35], [4, 0.2], [7.8, 0.5], [9.8, -0.7], [12.4, 0.2]],
      acts: [
        [0.3, 3.7, A.hands([[-40, -168, 100], [120, -172, 80]])],
        [4.2, 7.6, A.nibble()],
        [5.4, 6.6, A.sniff()],
        [9.8, 12.4, A.hug()],
        cheer(12.7),
      ],
    },
    { who: "koko", x: 970, y: 878, face: [[0, "happy"], [3, "smug"], [9.6, "surprised"], [11.4, "happy"]], acts: [[3.2, 4.4, A.adjustGlasses()], cheer(12.5)] },
    { who: "mimi", x: 1200, y: 878, face: [[0, "happy"], [9.6, "surprised"], [11.4, "happy"]], acts: [[0.6, 2.2, A.clap()], cheer(12.6)] },
    { who: "bibi", x: 590, y: 1010, yaw: 0.6, face: [[0, "happy"], [8.4, "smug"], [9.6, "surprised"], [11.2, "happy"]], acts: [[2.0, 3.6, A.hands([[-52, -150, 40], [52, -150, 40]])], cheer(11.9)] },
    { who: "toro", x: 860, y: 1015, face: [[0, "happy"], [5, "tired"], [9.6, "surprised"], [11.6, "happy"]], acts: [[6.2, 7.6, A.yawn()], cheer(12.8)] },
    { who: "zipp", x: [[0, 1330], [7, 1330], [8.2, 1340, "inOutSine"]], y: 1010, yaw: [[0, -0.5], [7, -0.5], [7.3, 1.2], [8.2, -1.0]], face: [[0, "happy"], [9.6, "surprised"], [10.6, "happy"]], acts: [[7.3, 8.2, A.wheel(30)], [8.2, 9.6, A.screen("done")], cheer(12.9)] },
    { who: "pipo", x: 1080, y: 1010, air: [[0, 280], [2.4, 262]], yaw: -0.2, face: "happy", acts: [[4.4, 6, A.peck()], cheer(12.4)] },
  ],
  split: 890,
  middle: ({ c, t }) => {
    table(c, 960, TOP, 900, 900, { cloth: "#f59ab0" });
    // The whole cake gets smaller as plates leave it.
    const left = SERVE.filter((_, i) => t < served(i)).length;
    if (left) { plate(c, 870, TOP - 2, 92); cake(c, 870, TOP - 6, { scale: 0.42 + 0.46 * (left / SERVE.length) }); }
    SERVE.forEach(([who, x], i) => {
      const p = progress(t, served(i), served(i) + 0.4);
      if (p <= 0 || (who === "bruno" && t >= 4.1)) return;
      slice(c, lerp(870, x, ease.inOutSine(p)), TOP - 2 - 90 * Math.sin(Math.PI * p), 0.78);
    });
    if (t >= 2.6) { cup(c, 560, TOP, t); cup(c, 1390, TOP, t + 1); }
  },
  over: ({ c, t, hand }) => {
    if (t >= 4.1) {
      const [ax, ay] = hand("bruno", 0), [bx, by] = hand("bruno", 1);
      slice(c, (ax + bx) / 2 + 6, Math.min(ay, by) + 14, 0.95);
      if (t < 7.8) fork(c, bx + 4, by - 10, { rot: -0.5 + 0.2 * Math.sin(t * 7), scale: 0.8 });
    }
    // ZIPP's helpful idea: another cake on wheels.
    if (t >= 7) drawRolling(c, rolling(t, EXTRA_X, 1035), { scale: 0.55 });
    exclaim(c, 730, 440, t, 9.6, 10.8);
    if (t >= 5.6 && t < 7.4) sparkles(c, 740, 690, t, 90, 4);
    if (t >= 12.6) hearts(c, 960, 500, t, 12.6);
  },
  things: { extra: (t) => [rolling(t, EXTRA_X, 1035).x, 960, 110, 140] },
  shots: [
    { t: 0, x: 960, y: 720, zoom: 1.6, to: { zoom: 1.68 }, see: ["bruno", "bibi", "koko", "mimi", "toro", "zipp", "pipo"], v: { x: 960, w: 900 } },
    { t: 4, x: 740, y: 660, zoom: 2.3, to: { zoom: 2.55 }, see: ["bruno"], v: { x: 740, w: 520 } },
    { t: 7, x: 1150, y: 800, zoom: 1.55, to: { x: 1080 }, see: ["zipp"], v: { follow: ["zipp", "extra"], min: 620, max: 760, see: ["zipp"] } },
    { t: 9.4, x: 730, y: 680, zoom: 2.2, to: { zoom: 2.45 }, see: ["bruno"], v: { x: 730, w: 500 } },
    { t: 11.8, x: 960, y: 720, zoom: 1.5, to: { zoom: 1.68 }, see: ["bruno", "bibi", "koko", "mimi", "toro", "zipp", "pipo"], v: { x: 965, w: 930, to: { w: 900 } } },
  ],
  sfx: [
    ...SERVE.map((_, i) => [served(i) + 0.36, "n_clink", { gain: 0.45, rate: 0.9 + i * 0.05 }]),
    [0.2, "bruno_cheer", { gain: 0.6 }], [0.7, "mimi_cheer"], [2.1, "bibi_chirp"], [3.3, "koko_quack", { gain: 0.5 }], [3.6, "n_chime", { gain: 0.6 }],
    [4.3, "bruno_yum"], [4.6, "n_tweet", { gain: 0.5 }], [5.5, "n_cloth", { gain: 0.3, rate: 1.4 }], [6.3, "toro_yawn", { gain: 0.6 }], [6.9, "bruno_hmm", { gain: 0.6 }],
    [7.35, "n_motor", { dur: 2, rate: 0.9, gain: 0.5 }], [8.25, "n_beep"], [8.9, "n_beep", { gain: 0.6 }], [9.6, "bruno_gasp"], [9.9, "n_whoosh", { gain: 0.5 }], [10.4, "bruno_grr", { gain: 0.6, rate: 1.1 }], [10.9, "n_squeak", { gain: 0.4 }],
    [11.9, "bibi_laugh"], [12.45, "pipo_mimic", { gain: 0.6 }], [12.55, "koko_quack", { gain: 0.6, rate: 1.15 }], [12.65, "mimi_cheer"], [12.75, "bruno_cheer"], [12.9, "toro_hum", { gain: 0.6, rate: 1.3 }], [13.0, "n_beep", { gain: 0.6, rate: 1.2 }], [13.3, "laugh", { gain: 0.6 }],
    [13.95, "n_chime"],
  ],
});
