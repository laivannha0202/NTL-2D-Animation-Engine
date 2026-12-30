// The scene of s01e01 with bodies inside their limits. BRUNO is found where the oven scene left
// him and steps to the counter; BIBI's pressing hands cross her body instead of swapping sides in
// one frame when she turns round (A.press picks a side by the sign of her yaw).
import own from "../../s01e01/scenes/s02-invention.js";
import { clamp, lerp } from "../../../src/engine/math.js";
import { A, presses } from "../../../src/story/acts.js";

const TURN = 0.2; // yaw over which the hands go from one side to the other
const press = A.press(presses(2.1, 9.9, 2));
const smooth = Object.assign((ch, t, t0, t1, state) => {
  if (Math.abs(state.yaw) >= TURN) return press(ch, t, t0, t1, state);
  const [left, right] = [-TURN, TURN].map((yaw) => press(ch, t, t0, t1, { ...state, yaw })), k = clamp((state.yaw + TURN) / (2 * TURN));
  const mix = (a, b) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i])) : lerp(a, b, k));
  return { ...right, hands: mix(left.hands, right.hands), look: mix(left.look, right.look) };
}, press);

export default own.vary(({ cast }) => ({
  limits: true,
  cast: cast.map((a) => {
    if (a.who === "bruno") return { ...a, x: [[0, 1560], [1.2, 1630, "inOutSine"], ...a.x.slice(1)] };
    if (a.who === "bibi") return { ...a, acts: a.acts.map(([from, to, act]) => (from === 2.1 && to === 9.9 ? [from, to, smooth] : [from, to, act])) };
    return a;
  }),
}));
