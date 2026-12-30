// The scene of s01e01 with bodies inside their limits, and two cuts that change the size of the
// picture enough to read as cuts. At the end the chase camera stops, so BRUNO and the cake run out
// of the picture to the right; the next scene brings them back in from the left.
import own from "../../s01e01/scenes/s03-runaway.js";

const LEAVE = 24.8, { x, y, zoom } = own.camera(LEAVE), { x: tx, w, anchor } = own.vertical(LEAVE);
export default own.vary(({ shots }) => ({
  limits: true,
  shots: shots.map((s) => (s.t === 9.6 ? { ...s, zoom: 1.5 } : s.t === 20.55 ? { ...s, v: { ...s.v, w: 700 } } : s.t === LEAVE ? { t: s.t, x, y, zoom: zoom * 0.9, see: [], v: { x: tx, w: w * 1.12, anchor } } : s)),
}));
