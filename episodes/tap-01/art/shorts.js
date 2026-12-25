// Shorts cover (2160×3840): the thumbnail's joke, stacked for a phone.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { house } from "../../../src/assets/environments/sets.js";
import { headline, sunburst } from "../../../src/assets/brand/thumbnail.js";
import * as K from "../common.js";

// Small leaves thrown around the frame: [x, y, rotation, scale].
const FLYING = [[705, 520, 0.6, 0.9], [1010, 560, -0.7, 0.8], [1205, 600, 1.1, 1], [700, 790, 2.4, 0.8], [980, 1040, 2.9, 0.7], [1215, 1070, -0.3, 0.8]];

export default scene({
  id: "shorts",
  duration: 2,
  set: house,
  cast: [
    { who: "koko", x: 830, y: K.FLOOR, yaw: 0.6, face: "panic", acts: [[0, 2, A.wings("up")]] },
    { who: "bibi", x: 1056, y: 985, yaw: -0.55, face: "smug", acts: [[0, 2, A.hands([[-58, -120, 60], [30, -110, 70]])]] },
  ],
  under: ({ c }) => sunburst(c, 940, 760),
  over: ({ c }) => {
    for (const [x, y, rot, s] of FLYING) K.leaf(c, x, y, rot, s);
    K.leaf(c, 795, 990, -0.75, 2.8);
    headline(c, "CHỈ 1", 960, 308, 112, "#e2432f");
    headline(c, "CHIẾC LÁ!", 960, 428, 100, "#ee7a14");
  },
  shots: [{ t: 0, x: 960, y: 680, zoom: 2.1, v: { x: 960, w: 600, anchor: 0.738 } }],
});
