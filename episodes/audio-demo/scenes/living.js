// Indoors, wood, with a score that stops before the reaction.
import { scene } from "../../../src/story/director.js";
import { living } from "../../../src/assets/environments/sets.js";

const AT = { walk: 0.8, stop: 3.8, react: 4.6 };

export default scene({
  id: "living",
  duration: 6,
  set: living,
  motion: 3,
  ambience: "living",
  music: [[0, "morning", 100, { to: AT.react - 0.2, fadeOut: 0.3 }]],
  cast: [{ who: "bruno", x: [[0, 620], [AT.walk, 620], [AT.stop, 1150, "linear"]], face: [[0, "happy"], [AT.react, "surprised"]] }],
  sfx: [[AT.react, "bruno_hmm"]],
  shots: [{ t: 0, x: 900, y: 640, zoom: 1.35, see: ["bruno"], v: { follow: ["bruno"], max: 760 } }],
});
