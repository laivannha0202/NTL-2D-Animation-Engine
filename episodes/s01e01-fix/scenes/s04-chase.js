// The scene of s01e01. The cake changes rooms 10 ms after the cut at 6 s, and the tall camera that
// followed it swept across both rooms; here it pans to where the cake is going. The first shot
// waits for the chase to come in from the left, where the last scene left it going out to the
// right. BIBI does not run out at the end: she walks to where the next scene finds her.
import own from "../../s01e01/scenes/s04-chase.js";

export default own.vary(({ cast, shots }) => ({
  limits: true,
  cast: cast.map((a) => (a.who === "bibi" ? { ...a, x: [[15.4, 2150], [16.6, 1740, "outQuad"], [21.9, 1740], [23.9, 1900, "inOutSine"], [27.2, 1900], [29.9, 1100, "inOutSine"]] } : a)),
  shots: shots.map((s) => (s.t === 6 ? { ...s, v: { x: 1250, w: 760, to: { x: 760 } } } : s.t === 0 ? { t: 0, x: 760, y: 690, zoom: 1.5, see: [], v: { x: 700, w: 900 } } : s)),
}));
