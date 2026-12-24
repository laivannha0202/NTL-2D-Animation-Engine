// S01E01 scene 11: end card.
import { kf, ease, clamp } from "../../../src/engine/math.js";
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { logo } from "../../../src/assets/props/logo.js";
import { sparkles } from "../../../src/assets/props/effects.js";

const wave = (at) => [at, 5, A.cheer()];
const friend = (who, x, at, extra = {}) => ({ who, x, y: 1010, scale: 0.78, face: "happy", acts: [wave(at)], ...extra });

export default scene({
  id: "s11-end",
  duration: 5,
  set: yard,
  state: () => ({ evening: 1 }),
  transitionIn: "iris",
  irisAt: [0.5, 0.5],
  transitionOut: "fade",
  music: [[0, "party", 108]],
  ambience: "garden",
  cast: [
    friend("bruno", 620, 1.2, { portrait: { x: 750, y: 1020 } }),
    friend("bibi", 790, 1.35, { yaw: 0.6, portrait: { x: 930, y: 1020 } }),
    friend("koko", 950, 1.5, { portrait: { x: 1100, y: 1020 } }),
    friend("mimi", 1110, 1.65, { portrait: { x: 1230, y: 1020 } }),
    friend("toro", 1260, 1.8, { portrait: { x: 800, y: 1180 } }),
    friend("zipp", 1390, 1.95, { portrait: { x: 980, y: 1180 } }),
    { who: "pipo", x: [[0, -100], [2.4, 1500, "inOutSine"], [5, 1700]], air: [[0, 640], [1.2, 760], [2.4, 600]], y: 1010, yaw: 1.1, face: "happy", portrait: { x: [[0, 600], [2.4, 1180, "inOutSine"], [5, 1180]] } },
  ],
  over: ({ c, t, portrait }) => {
    const k = ease.outBack(clamp((t - 0.35) / 0.6));
    if (k > 0) {
      logo(c, 960, portrait ? 330 : 450, (portrait ? 0.53 : 0.76) * k);
      sparkles(c, 960, portrait ? 330 : 440, t, portrait ? 330 : 560, 12);
    }
  },
  shots: [{ t: 0, x: 960, y: 680, zoom: 1.18, to: { zoom: 1.22 }, see: ["bruno", "bibi", "koko", "mimi", "toro", "zipp"], v: { x: 970, w: 700, anchor: 0.7 } }],
  sfx: [[0.4, "n_chime"], [0.9, "n_sparkle"], [1.3, "bruno_cheer", { gain: 0.6 }], [1.6, "bibi_giggle", { gain: 0.6 }], [2.1, "pipo_sing", { gain: 0.6 }], [2.6, "mimi_cheer", { gain: 0.5 }]],
});
