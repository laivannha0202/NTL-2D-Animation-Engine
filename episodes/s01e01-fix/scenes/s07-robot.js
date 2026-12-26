// The scene of s01e01. ZIPP and the cake are set down for the next shot up to 50 ms before the
// cut at 16 s, and the cameras following them started after them; here both wait for the cut.
import own from "../../s01e01/scenes/s07-robot.js";

const CUT = 16;
export default own.vary(({ cast, things, shots }) => ({
  limits: true,
  cast: cast.map((a) => (a.who === "zipp" ? { ...a, x: a.x.map(([t, ...rest]) => [t === 15.95 ? CUT - 0.002 : t === 15.99 ? CUT - 0.001 : t, ...rest]) } : a)),
  things: { ...things, cake: (t, api) => things.cake(t > 15.9 && t < CUT ? 15.9 : t, api) },
  shots: shots.map((s) => (s.t === 5 ? { ...s, v: { ...s.v, min: 800 } } : s)),
}));
