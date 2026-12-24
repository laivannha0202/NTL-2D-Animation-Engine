// Bự walks in and spots the apple.
import { kf } from "../../../src/engine/math.js";
import { walk, footfalls, wave, hop } from "../../../src/engine/motion.js";
import { exclaim } from "../../../src/engine/draw.js";
import { drawBu } from "../../../src/assets/characters/bu.js";
import { drawGarden, drawTree, APPLE_HOME } from "../../../src/assets/backgrounds/garden.js";
import { drawApple } from "../../../src/assets/props/apple.js";

const WALK = { t0: 0.3, t1: 2.7, x0: -170, x1: 760, steps: 8 };

function bu(t) {
  const w = walk(t, WALK);
  const p = { ...w, hands: [[-175 - w.swing, -100], [175 - w.swing, -100]], look: [0.6, 0] };
  if (t >= 2.9) Object.assign(p, { look: [0.9, -0.9], eye: 1.25, face: "O", lift: hop(t, 2.9, 3.3, 40) });
  if (t >= 3.8) {
    const rub = wave(t, 4, 22);
    Object.assign(p, { face: "grin", eye: 1.1, hands: [[-5 + rub, -110], [70 - rub, -105]] });
  }
  return p;
}

export default {
  id: "s01-thay-tao",
  duration: 5,
  transitionIn: "iris",
  irisAt: [0.4, 0.6],
  camera: (t) => ({ x: kf(t, [[0, 940], [2.7, 940], [5, 1010]]), y: kf(t, [[2.7, 540], [5, 520]]), zoom: kf(t, [[2.7, 1], [5, 1.14]]) }),
  vertical: (t) => ({ x: kf(t, [[0.3, 230], [2.7, 930]]), w: 920 }),
  sfx: [
    ...footfalls(WALK.t0, WALK.t1, WALK.steps).map((t) => [t, "step"]),
    [2.9, "surprise"],
    [3.8, "giggle"],
  ],
  draw(g, t) {
    drawGarden(g, t);
    drawTree(g, t);
    drawApple(g.c, APPLE_HOME[0], APPLE_HOME[1], Math.sin(t * 2) * 0.05);
    drawBu(g.c, bu, t);
    exclaim(g.c, 690, 450, t, 2.95, 3.9);
  },
};
