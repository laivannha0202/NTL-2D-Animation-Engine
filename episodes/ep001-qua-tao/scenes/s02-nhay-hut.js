// Two failed jumps: the second one bonks the branch.
import { kf } from "../../../src/engine/math.js";
import { walk, footfalls, hop, crouch, squash } from "../../../src/engine/motion.js";
import { dust, leaves, dizzyStars } from "../../../src/engine/draw.js";
import { drawBu } from "../../../src/assets/characters/bu.js";
import { drawGarden, drawTree, APPLE_HOME } from "../../../src/assets/backgrounds/garden.js";
import { drawApple } from "../../../src/assets/props/apple.js";

const RUN = { t0: 0.1, t1: 0.7, x0: 760, x1: 1000, steps: 3, run: true };
const JUMP1 = 1.2, LAND1 = 1.9, JUMP2 = 3.3, BONK = 3.68, THUD = 4.25;
const UP = [[-70, -420], [120, -420]];

function bu(t) {
  const w = walk(t, RUN);
  const p = { ...w, hands: [[-175 - w.swing, -100], [175 - w.swing, -100]], look: [0.6, -1], face: "grin" };
  if (t >= 0.8 && t < LAND1) {
    Object.assign(p, crouch(t, 0.8, JUMP1, 0.25), { lift: t > JUMP1 ? hop(t, JUMP1, LAND1, 45) : 0, hands: t > JUMP1 ? UP : [[-190, -70], [190, -70]] });
  } else if (t >= LAND1 && t < 2.8) {
    Object.assign(p, squash(t, LAND1), { face: "frown", brow: 0.8 });
  } else if (t >= 2.8 && t < BONK) {
    Object.assign(p, crouch(t, 2.8, JUMP2, 0.36), {
      face: "flat", brow: 1,
      lift: kf(t, [[JUMP2, 0], [BONK, 235, "outQuad"]]),
      hands: t > JUMP2 ? UP : [[-200, -60], [200, -60]],
    });
  } else if (t >= BONK) {
    Object.assign(p, {
      lift: kf(t, [[BONK, 235], [THUD, -42, "inQuad"]]),
      rot: kf(t, [[BONK + 0.1, 0], [THUD, -1.45, "inOutQuad"]]),
      hands: [[-215, -260], [215, -250]], feet: [[-95, -20], [95, -30]],
      face: "O", dizzy: true, look: [0, 0],
    });
    if (t >= THUD) Object.assign(p, squash(t, THUD, 0.22), { face: "flat" });
  }
  return p;
}

export default {
  id: "s02-nhay-hut",
  duration: 6,
  camera: (t) => ({ x: kf(t, [[0, 1010], [3.3, 1010], [4.6, 960]]), y: kf(t, [[2.8, 520], [3.6, 470], [4.6, 560]]), zoom: kf(t, [[0, 1.14], [4, 1.14], [5.5, 1.25]]) }),
  vertical: () => ({ x: 1010, w: 900 }),
  shake: [[LAND1, 10], [BONK, 26], [THUD, 18]],
  sfx: [
    ...footfalls(RUN.t0, RUN.t1, RUN.steps).map((t) => [t, "step"]),
    [JUMP1, "boing", { gain: 0.8 }],
    [LAND1, "thud"],
    [2.85, "stretch"],
    [JUMP2, "boing", { rate: 1.25 }],
    [BONK, "bonk"],
    [BONK + 0.05, "rustle"],
    [BONK + 0.12, "whistle_down"],
    [THUD, "thud", { gain: 1.2 }],
    [4.5, "stars"],
  ],
  draw(g, t) {
    drawGarden(g, t);
    const hit = t >= BONK ? Math.exp(-3 * (t - BONK)) : 0;
    drawTree(g, t, hit);
    drawApple(g.c, APPLE_HOME[0] + Math.sin(t * 20) * 30 * hit, APPLE_HOME[1], Math.sin(t * 20) * 0.6 * hit);
    drawBu(g.c, bu, t);
    dust(g.c, 1000, 875, t, LAND1);
    dust(g.c, 1000, 875, t, THUD);
    leaves(g.c, 1090, 270, t, BONK);
    if (t > THUD + 0.1) dizzyStars(g.c, 800, 610, t);
  },
};
