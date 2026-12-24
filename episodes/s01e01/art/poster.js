// Poster (1080×1620): logo, title and all seven around the cake.
import { scene, drawRolling } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { logo } from "../../../src/assets/props/logo.js";
import { sparkles } from "../../../src/assets/props/effects.js";
import { title } from "./title.js";

const friend = (who, x, y, extra = {}) => ({ who, x, y, face: "happy", ...extra });

export default scene({
  id: "poster",
  duration: 2,
  set: yard,
  state: () => ({ evening: 1 }),
  music: [[0, "party", 116]],
  cast: [
    friend("bruno", 680, 900, { face: "surprised", yaw: 0.3, acts: [[0, 2, A.hands([[-30, -200, 80], [130, -215, 50]])]] }),
    friend("koko", 960, 885, { face: "smug", acts: [[0, 2, A.adjustGlasses()]] }),
    friend("mimi", 1230, 900, { acts: [[0, 2, A.cheer()]] }),
    friend("bibi", 650, 1110, { yaw: 0.5, face: "smug" }),
    friend("toro", 850, 1125),
    friend("zipp", 1290, 1110, { yaw: -0.4 }),
    { who: "pipo", x: 1210, air: 700, y: 900, yaw: -0.5, face: "happy" },
  ],
  over: ({ c, t }) => {
    drawRolling(c, { x: 1070, y: 1130, dir: 1, speed: 0, spin: 0.4, jiggle: 0.3 }, { scale: 0.95 });
    sparkles(c, 960, 420, t, 420, 14);
    logo(c, 960, 80, 0.56);
    title(c, 960, 370, 76);
  },
  shots: [{ t: 0, x: 960, y: 700, zoom: 1.4, v: { x: 960, w: 900, anchor: 0.76 } }],
});
