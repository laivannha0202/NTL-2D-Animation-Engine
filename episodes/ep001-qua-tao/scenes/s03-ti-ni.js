// Tí Nị taps the trunk; the apple bounces off Bự's head into the chick's wings.
import { kf, progress, lerp } from "../../../src/engine/math.js";
import { walk, footfalls, hop, squash, wave } from "../../../src/engine/motion.js";
import { dizzyStars, leaves } from "../../../src/engine/draw.js";
import { drawBu } from "../../../src/assets/characters/bu.js";
import { drawTi } from "../../../src/assets/characters/ti.js";
import { drawGarden, drawTree, APPLE_HOME } from "../../../src/assets/backgrounds/garden.js";
import { drawApple } from "../../../src/assets/props/apple.js";

const WALK = { t0: 0.2, t1: 1.8, x0: 2080, x1: 1400, steps: 9, stride: 24, foot: 28 };
const TAP = 3.0, DROP = 3.5, BOING = 3.95, CATCH = 4.8;
const HEAD = [1080, 565], WINGS = [1318, 770];

function bu(t) {
  const sit = kf(t, [[1.6, 0], [2.3, 1, "outBack"]]);
  const p = {
    x: lerp(1000, 1060, sit),
    lift: lerp(-42, -40, sit),
    rot: lerp(-1.45, 0, sit),
    feet: [[lerp(-95, 10, sit), -20], [lerp(95, 150, sit), lerp(-30, -38, sit)]],
    hands: [[lerp(-215, -170, sit), lerp(-260, -70, sit)], [lerp(215, 170, sit), lerp(-250, -70, sit)]],
    face: "flat", dizzy: t < 1.7, look: [1, 0.2], brow: -0.3,
  };
  if (t >= DROP) Object.assign(p, { look: [0.1, -1], face: "O", eye: 1.25 });
  if (t >= BOING) Object.assign(p, squash(t, BOING, 0.28), { open: t < BOING + 0.35 ? 0.1 : 1, face: "frown" });
  if (t >= 4.5) Object.assign(p, { look: [1, 0.3], face: "O", brow: -0.8 });
  return p;
}

function ti(t) {
  const w = walk(t, WALK);
  const p = { ...w, dir: -1, hands: [[-92, -75], [92, -75]], look: [-1, 0.2], beak: t < 1.6 && Math.sin(t * 14) > 0.3 ? 0.5 : 0 };
  if (t >= 2.0 && t < 2.7) Object.assign(p, { open: 0.1, beak: Math.abs(wave(t, 5, 1)), lift: Math.abs(wave(t, 3, 14)) });
  if (t >= 2.7) Object.assign(p, { look: [-0.4, -1] });
  if (t >= 2.8 && t < 3.4) {
    // Wing 0 is on the world-right side (the trunk) because the chick faces left.
    p.hands = [kf(t, [[2.8, [-92, -75]], [2.92, [-55, -190]], [TAP, [-105, -115], "inQuad"], [3.4, [-92, -75]]]), [92, -75]];
  }
  if (t >= BOING) {
    Object.assign(p, {
      look: [-1, -0.4], eye: 1.2,
      hands: [kf(t, [[BOING, [-92, -75]], [4.5, [-20, -110]]]), kf(t, [[BOING, [92, -75]], [4.5, [85, -110]]])],
    });
  }
  if (t >= CATCH) Object.assign(p, squash(t, CATCH, 0.18), { eye: 1, beak: 0.6 });
  return p;
}

function apple(t) {
  if (t < DROP) {
    const wob = t >= TAP ? Math.sin((t - TAP) * 30) * 0.35 * progress(t, TAP, DROP) : 0;
    return [APPLE_HOME[0], APPLE_HOME[1], wob];
  }
  if (t < BOING) {
    const p = progress(t, DROP, BOING);
    return [lerp(APPLE_HOME[0], HEAD[0], p), lerp(APPLE_HOME[1], HEAD[1], p * p), p];
  }
  const p = progress(t, BOING, CATCH);
  return [lerp(HEAD[0], WINGS[0], p), lerp(HEAD[1], WINGS[1], p) - hop(t, BOING, CATCH, 210), 1 + p * 5.28];
}

export default {
  id: "s03-ti-ni",
  duration: 6,
  camera: (t) => ({ x: kf(t, [[0, 1080], [1.8, 1130], [BOING, 1120], [5.4, 1180]]), y: kf(t, [[0, 600], [2.5, 540]]), zoom: kf(t, [[0, 1.12], [5, 1.12], [6, 1.2]]) }),
  vertical: (t) => ({ x: kf(t, [[0, 1100], [1.8, 1200]]), w: 980 }),
  shake: [[TAP, 5], [BOING, 14]],
  sfx: [
    [0.3, "whistle"],
    ...footfalls(WALK.t0, WALK.t1, WALK.steps).map((t) => [t, "step_small"]),
    [2.05, "laugh", { rate: 1.6, gain: 0.7 }],
    [TAP, "pop"],
    [TAP + 0.05, "rustle", { gain: 0.6 }],
    [DROP, "whistle_down", { rate: 1.6 }],
    [BOING, "boing", { gain: 1.2 }],
    [BOING + 0.25, "whoosh"],
    [CATCH, "pop", { rate: 0.8 }],
    [5.2, "sparkle"],
  ],
  draw(g, t) {
    drawGarden(g, t);
    const tapped = t >= TAP ? Math.exp(-5 * (t - TAP)) : 0;
    drawTree(g, t, tapped * 0.6);
    leaves(g.c, 1180, 260, t, TAP, 6);
    drawBu(g.c, bu, t);
    drawTi(g.c, ti, t);
    const [x, y, rot] = apple(t);
    drawApple(g.c, x, y, rot);
    if (t < 1.7) dizzyStars(g.c, 850, 610, t);
  },
};
