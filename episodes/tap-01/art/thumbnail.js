// Thumbnail (1280×720): one leaf, one panicking duck, one very pleased squirrel.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { house } from "../../../src/assets/environments/sets.js";
import { headline, sunburst } from "../../../src/assets/brand/thumbnail.js";
import * as K from "../common.js";

const LEAF = { x: 935, y: 805 };
// Small leaves thrown around the frame: [x, y, rotation, scale].
const FLYING = [[545, 505, 0.6, 0.9], [535, 700, 2.4, 0.75], [880, 665, -0.7, 0.7], [1385, 650, 1.1, 0.9], [1030, 905, 2.9, 0.65], [590, 905, -0.3, 0.8]];

export default scene({
  id: "thumbnail",
  duration: 2,
  set: house,
  cast: [
    { who: "koko", x: 700, y: K.FLOOR, yaw: 0.6, face: "panic", acts: [[0, 2, A.wings("up")]] },
    { who: "bibi", x: 1165, y: K.FLOOR, yaw: -0.55, face: "smug", acts: [[0, 2, A.hands([[-58, -120, 60], [30, -110, 70]])]] },
  ],
  under: ({ c }) => sunburst(c, LEAF.x, 740),
  over: ({ c }) => {
    for (const [x, y, rot, s] of FLYING) K.leaf(c, x, y, rot, s);
    K.leaf(c, LEAF.x, LEAF.y, -0.75, 3.1);
    headline(c, "CHỈ 1", 1130, 522, 84, "#e2432f");
    headline(c, "CHIẾC LÁ!", 1130, 609, 80, "#ee7a14");
  },
  shots: [{ t: 0, x: 960, y: 680, zoom: 2.1 }],
});
