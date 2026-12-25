// Shorts cover (2160×3840): the thumbnail's joke, stacked for a phone.
import { scene } from "../../../src/story/director.js";
import { living } from "../../../src/assets/environments/sets.js";
import { headline, sunburst } from "../../../src/assets/brand/thumbnail.js";
import * as K from "../common.js";

const BRUNO = { x: 830, y: 800 }, foot = [BRUNO.x + 44, BRUNO.y + 48];

export default scene({
  id: "shorts",
  duration: 2,
  set: living,
  cast: [
    { who: "bruno", gait: "none", ...BRUNO, yaw: 0.45, face: "normal", acts: [[-1, 9, K.dangling]] },
    { who: "zipp", x: 900, y: 1075, yaw: -0.6, face: "panic", acts: [[-1, 9, K.holdAt(() => [[foot[0] - 8, foot[1] + 4], [foot[0] + 22, foot[1] + 8]], 190)]] },
    { who: "mimi", x: 1125, y: 1040, yaw: -0.55, face: "panic", acts: [[-1, 9, K.shh(-1)]] },
  ],
  under: ({ c }) => sunburst(c, 940, 700),
  over: ({ c, t, actor }) => {
    K.drawBubble(c, actor("bruno"), 140, t);
    K.armsOver(c, actor("zipp"), ["armL", "handL", "armR", "handR"], t);
    headline(c, "SUỴT!", 960, 365, 150, "#e2432f");
  },
  shots: [{ t: 0, x: 960, y: 680, zoom: 2.1, v: { x: 960, w: 600, anchor: 0.72 } }],
});
