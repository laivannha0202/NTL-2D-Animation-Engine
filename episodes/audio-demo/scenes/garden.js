// Outdoors, grass, a soft landing and a vocal reaction, no music declared.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { yard } from "../../../src/assets/environments/sets.js";

const AT = { walk: 0.6, stop: 3.2, jump: 3.8, react: 5.2 };

export default scene({
  id: "garden",
  duration: 7,
  set: yard,
  motion: 3,
  ambience: "garden",
  cast: [{ who: "bruno", x: [[0, 560], [AT.walk, 560], [AT.stop, 1050, "linear"]], face: [[0, "happy"], [AT.react, "surprised"]], acts: [[AT.jump, AT.jump + 0.9, A.jump()]] }],
  fx: [[AT.jump + 0.68, "land", "bruno"]],
  sfx: [[AT.react, "bruno_cheer"]],
  shots: [{ t: 0, x: 850, y: 640, zoom: 1.35, see: ["bruno"], v: { follow: ["bruno"], max: 760 } }],
});
