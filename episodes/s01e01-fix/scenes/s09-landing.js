// The scene of s01e01, staged from where the planning scene leaves everybody: the cake is still
// in the air, so nobody may have moved. KOKO steps aside to where the others watch from.
import own from "../../s01e01/scenes/s09-landing.js";

// [x over time] and, where the body is turned another way there, its yaw.
const FROM = {
  bruno: { x: [[0, 690], [4, 690], [5.6, 760, "inOutSine"], [7.0, 900, "inOutSine"], [8.0, 940]] },
  bibi: { x: [[0, 1420], [12.6, 1420], [13.6, 1150, "inOutSine"]], yaw: [[0, -0.8]] },
  koko: { x: [[0, 1100], [1.2, 1100], [3.8, 480, "inOutSine"]] },
  mimi: { x: 300 },
  toro: { x: 1560 },
  zipp: { x: 180, yaw: 0.6 },
  pipo: { air: [[0, 566], [9.2, 380], [10.5, 330]] },
};
export default own.vary(({ cast, shots }) => ({
  limits: true,
  cast: cast.map((a) => ({ ...a, ...FROM[a.who] })),
  // The tall frame of the first shot follows BIBI to her side of the table.
  shots: shots.map((s) => (s.t === 0 ? { ...s, v: { ...s.v, x: 1040 } } : s)),
}));
