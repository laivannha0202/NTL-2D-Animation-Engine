// The scene of s01e01. ZIPP and the cake are set down for the next shot up to 50 ms before the
// cut at 16 s, and the cameras following them started after them; here both wait for the cut.
// BIBI does not run off with the others: she stays behind, where the planning scene finds her.
import own from "../../s01e01/scenes/s07-robot.js";

const CUT = 16, STAYS = 470;
export default own.vary(({ cast, things, shots }) => ({
  limits: true,
  cast: cast.map((a) => {
    if (a.who === "zipp") return { ...a, x: a.x.map(([t, ...rest]) => [t === 15.95 ? CUT - 0.002 : t === 15.99 ? CUT - 0.001 : t, ...rest]) };
    if (a.who === "bibi") return { ...a, x: [...a.x.slice(0, -1), [28, STAYS, "inOutSine"]] };
    return a;
  }),
  things: { ...things, cake: (t, api) => things.cake(t > 15.9 && t < CUT ? 15.9 : t, api) },
  shots: shots.map((s) => (s.t === 5 ? { ...s, v: { ...s.v, min: 800 } } : s.t === 26.4 ? { ...s, v: { ...s.v, follow: ["zipp"] } } : s)),
}));
