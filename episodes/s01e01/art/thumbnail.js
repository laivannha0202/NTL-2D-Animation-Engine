// Thumbnail (1280×720): the joke in one picture.
import { scene, drawRolling } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { sparkles } from "../../../src/assets/props/effects.js";
import { title } from "./title.js";

export default scene({
  id: "thumbnail",
  duration: 2,
  set: yard,
  music: [[0, "morning", 100]],
  cast: [
    { who: "bruno", x: 690, y: 905, yaw: 0.45, face: "panic", acts: [[0, 2, A.hands([[20, -200, 90], [150, -190, 60]])]] },
    { who: "bibi", x: 1280, y: 905, yaw: -0.55, face: "smug", acts: [[0, 2, A.hands([[-70, -150, 70], [-20, -146, 80]])]] },
  ],
  over: ({ c, t }) => {
    drawRolling(c, { x: 1030, y: 900, dir: 1, speed: 0, spin: 0.4, jiggle: 0.3 }, { scale: 1.05 });
    sparkles(c, 1030, 720, t, 180, 8);
    title(c, 960, 480, 82);
  },
  shots: [{ t: 0, x: 970, y: 665, zoom: 2.05 }],
});
