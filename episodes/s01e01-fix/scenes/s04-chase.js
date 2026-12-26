// The scene of s01e01. The cake changes rooms 10 ms after the cut at 6 s, and the tall camera that
// followed it swept across both rooms; here it pans to where the cake is going.
import own from "../../s01e01/scenes/s04-chase.js";

export default own.vary(({ shots }) => ({
  limits: true,
  shots: shots.map((s) => (s.t === 6 ? { ...s, v: { x: 1250, w: 760, to: { x: 760 } } } : s)),
}));
