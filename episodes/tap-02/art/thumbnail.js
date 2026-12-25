// Thumbnail (1280×720): a big bear, a bigger jug, and a lid that will not move.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import { headline, sunburst } from "../../../src/assets/brand/thumbnail.js";
import { line } from "../../../src/assets/environments/kit.js";
import * as K from "../common.js";

const FLOOR = 900, JUG = { x: 915, scale: 2.1 };

export default scene({
  id: "thumbnail",
  duration: 2,
  set: kitchen,
  cast: [
    { who: "bruno", x: 690, y: FLOOR, yaw: 0.6, face: "panic", acts: [[0, 2, K.pose(() => ({ lean: 0.08, hands: [[60, -190, 110], [150, -215, 60]] }))]] },
    { who: "toro", x: 1165, y: FLOOR, yaw: -0.55, face: "surprised", acts: [[0, 2, A.hands([[-84, -120, 40], [84, -120, 40]])]] },
    { who: "pipo", x: 1325, y: FLOOR, yaw: -0.6, face: "happy", acts: [[0, 2, K.pose(() => ({ lift: 150 }))]] },
  ],
  under: ({ c }) => sunburst(c, JUG.x, 740),
  over: ({ c, t, actor }) => {
    c.save(); c.translate(JUG.x, FLOOR + 8); c.scale(JUG.scale, JUG.scale);
    K.jug(c, 0, 0, { tilt: 0.06 });
    c.restore();
    K.armsOver(c, actor("bruno"), ["armL", "handL", "armR", "handR"], t);
    // Strain marks around the lid.
    for (const a of [-2, -1.5, -1, -0.5]) line(c, [[925 + Math.cos(a) * 105, 660 + Math.sin(a) * 62], [925 + Math.cos(a) * 140, 660 + Math.sin(a) * 88]], "#e2432f", 9);
    headline(c, "MỞ KHÔNG", 1130, 516, 78, "#e2432f");
    headline(c, "NỔI!", 1180, 626, 84, "#ee7a14");
  },
  shots: [{ t: 0, x: 960, y: 680, zoom: 2.1 }],
});
