// The scene of s01e01, with every body inside its design's limits. The wide camera on the car
// under the cloth goes with it, so it is not left against the edge.
import own from "../../s01e01/scenes/s08-plan.js";

export default own.vary(({ shots }) => ({ limits: true, shots: shots.map((s) => (s.t === 18.6 ? { ...s, follow: ["cake"], min: 1.8, zoom: 2 } : s)) }));
