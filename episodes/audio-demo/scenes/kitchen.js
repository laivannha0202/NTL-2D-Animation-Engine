// Indoors, tile, room tone and no music declared: none must play.
import { scene } from "../../../src/story/director.js";
import { kitchen } from "../../../src/assets/environments/sets.js";

export default scene({
  id: "kitchen",
  duration: 6,
  set: kitchen,
  motion: 3,
  ambience: "kitchen",
  cast: [{ who: "bruno", x: [[0, 520], [1, 520], [4.6, 1150, "linear"]], face: [[0, "happy"]] }],
  shots: [{ t: 0, x: 850, y: 640, zoom: 1.35, see: ["bruno"], v: { follow: ["bruno"], max: 760 } }],
});
