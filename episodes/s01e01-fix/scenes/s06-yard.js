// The scene of s01e01 with bodies inside their limits and a tall cut to TORO that moves in.
import own from "../../s01e01/scenes/s06-yard.js";

export default own.vary(({ shots }) => ({ limits: true, shots: shots.map((s) => (s.t === 19.4 ? { ...s, v: { x: 1160, w: 560 } } : s)) }));
