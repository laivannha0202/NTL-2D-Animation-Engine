// Thumbnail (1280×720): a sleeping bear flying under his own bubble, a robot holding on.
import { scene } from "../../../src/story/director.js";
import { living } from "../../../src/assets/environments/sets.js";
import { headline, sunburst } from "../../../src/assets/brand/thumbnail.js";
import * as K from "../common.js";

const BRUNO = { x: 730, y: 765 }, foot = [BRUNO.x + 44, BRUNO.y + 48];

export default scene({
  id: "thumbnail",
  duration: 2,
  set: living,
  cast: [
    { who: "bruno", gait: "none", ...BRUNO, yaw: 0.45, face: "normal", acts: [[-1, 9, K.dangling]] },
    { who: "zipp", x: 940, y: 925, yaw: -0.6, face: "panic", acts: [[-1, 9, K.holdAt(() => [[foot[0] - 8, foot[1] + 4], [foot[0] + 22, foot[1] + 8]], 190)]] },
    { who: "mimi", x: 1220, y: 930, scale: 0.84, yaw: -0.55, face: "panic", acts: [[-1, 9, K.shh(-1)]] },
  ],
  under: ({ c }) => sunburst(c, 850, 680),
  over: ({ c, t, actor }) => {
    K.drawBubble(c, actor("bruno"), 118, t);
    K.armsOver(c, actor("zipp"), ["armL", "handL", "armR", "handR"], t);
    headline(c, "SUỴT!", 1190, 535, 108, "#e2432f");
  },
  shots: [{ t: 0, x: 960, y: 680, zoom: 2.1 }],
});
