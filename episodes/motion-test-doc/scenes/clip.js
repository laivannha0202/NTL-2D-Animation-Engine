// The motion test framed for 9:16, with PIPO inside his squash limits. motion-test stays as it
// was for comparison; here the tall camera is wide enough for everybody each shot names.
import clip from "../../motion-test/scenes/clip.js";

const CUTS = [[0, { x: 880, w: 720 }], [5.6, { x: 600, w: 1000 }], [9, { x: 1155, w: 1240 }], [13.9, { x: 1280, w: 760 }]];

export default { ...clip.vary({ limits: true }), vertical: (t) => ({ ...CUTS.findLast(([from]) => t >= from)[1], anchor: 0.66 }) };
