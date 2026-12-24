// New scene. World is 1920x1080, ground at y=880. Time t is seconds from scene start.
import { walk, footfalls } from "../../../src/engine/motion.js";
import { drawBu } from "../../../src/assets/characters/bu.js";
import { drawGarden } from "../../../src/assets/backgrounds/garden.js";

const WALK = { t0: 0.2, t1: 2.5, x0: -170, x1: 960, steps: 8 };

export default {
  id: "__NAME__",
  duration: 4,
  // camera: (t) => ({ x: 960, y: 540, zoom: 1 }),
  // vertical: (t) => ({ x: 960, w: 1100 }),
  sfx: footfalls(WALK.t0, WALK.t1, WALK.steps).map((t) => [t, "step"]),
  draw(g, t) {
    drawGarden(g, t);
    drawBu(g.c, (u) => walk(u, WALK), t);
  },
};
