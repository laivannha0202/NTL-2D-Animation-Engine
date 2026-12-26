// New directed scene. World is 1920x1080, ground at y=880, t = seconds from scene start.
// Cast only who the story needs. One clock (AT) drives picture and sound.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { yard } from "../../../src/assets/environments/sets.js";

const AT = { notice: 1.2, take: 2.2, run: 3.8, stop: 4.9 };

export default scene({
  id: "__NAME__",
  duration: 6,
  set: yard, // house kitchen living yard workshop
  motion: 3, // planted feet, knees, eyes → head → body, anticipation and brake
  look: "summerMorning", // indoors: indoorDaylight. Shadows, haze and rim light follow it in 2.5D
  wind: 1, // hair, tails and cloth move with the trees; leave out indoors
  cast: [
    {
      who: "bruno", x: [[0, 560], [AT.run, 560], [AT.stop, 960, "outQuad"]],
      watch: [[AT.notice, "thing"]], face: [[0, "happy"], [AT.take, "surprised"], [AT.run, "happy"]],
      acts: [[AT.take, AT.take + 1.3, C.take()], [AT.stop, AT.stop + 0.7, A.slide()]],
    },
  ],
  // Props the eyes and cameras can name: [x, centre y, width, height].
  things: { thing: () => [1300, 760, 120, 120] },
  fx: [[AT.run, "takeoff", "bruno"], [AT.stop - 0.2, "skid", "bruno"]],
  smears: [["bruno", AT.run + 0.15, AT.run + 0.4]],
  // Story purpose of each shot goes here as a comment; `see` is what QA keeps on screen.
  shots: [
    // Notice and react.
    { t: 0, x: 700, y: 680, zoom: 1.6, to: { zoom: 1.75 }, see: ["bruno"], v: { x: 560, w: 640 } },
    // Commit: run over and brake.
    { t: AT.run, x: 960, y: 680, zoom: 1.4, see: ["bruno", "thing"], v: { x: 920, w: 1040 } },
  ],
});
