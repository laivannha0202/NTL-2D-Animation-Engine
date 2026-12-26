// The scene of s01e01 with bodies inside their limits, and two cuts that change the size of the
// picture enough to read as cuts.
import own from "../../s01e01/scenes/s03-runaway.js";

export default own.vary(({ shots }) => ({
  limits: true,
  shots: shots.map((s) => (s.t === 9.6 ? { ...s, zoom: 1.5 } : s.t === 20.55 ? { ...s, v: { ...s.v, w: 700 } } : s)),
}));
