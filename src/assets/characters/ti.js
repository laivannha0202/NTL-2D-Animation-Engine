// "Tí Nị": original yellow chick. Feet at local (0,0), about 220 units tall.
import { ellipse, limb, path, shadow, INK } from "../../engine/draw.js";
import { GROUND } from "../../engine/stage.js";
import { blink, breathe } from "../../engine/motion.js";
import { eyes } from "./face.js";

const BODY = "#ffd23f", SHADE = "#f2ad28", LEG = "#ff8a3d";

export const TI_DEFAULT = {
  x: 960, ground: GROUND, lift: 0, dir: 1, sx: 1, sy: 1, lean: 0,
  hands: [[-92, -75], [92, -75]], feet: [[-28, -6], [28, -6]],
  look: [0, 0], open: 1, eye: 1, brow: 0, beak: 0,
};

export function drawTi(c, pose, t) {
  const p = { ...TI_DEFAULT, ...pose(t) };
  const q = { ...TI_DEFAULT, ...pose(t - 0.09) };
  const b = breathe(t, 2);
  const drag = (q.x - p.x) * p.dir;

  shadow(c, p.x, p.ground, 70, p.lift);
  c.save();
  c.translate(p.x, p.ground - p.lift);
  c.scale(p.dir, 1);
  c.rotate(p.lean);
  c.scale(p.sx * b.sx, p.sy * b.sy);

  p.feet.forEach((f, i) => {
    const end = limb(c, [i ? 24 : -24, -68], f, 36, 36, 10, LEG, i ? -1 : 1);
    path(c, [[end[0] - 8, end[1] + 3], [end[0] + 30, end[1] + 4]], INK, 17);
    path(c, [[end[0] - 8, end[1] + 3], [end[0] + 30, end[1] + 4]], LEG, 7);
  });
  const wing = (i) => {
    const end = limb(c, [i ? 58 : -58, -132], p.hands[i], 44, 44, 24, i ? BODY : SHADE, i ? 1 : -1);
    ellipse(c, end[0], end[1], 19, 17, i ? BODY : SHADE);
  };
  wing(0);
  for (let i = -1; i <= 1; i++) {
    const tip = [i * 24 + drag * 1.1 + Math.sin(t * 4 + i) * 3, -238 + Math.abs(i) * 14 + (p.lift - q.lift) * 0.6];
    path(c, [[i * 8, -190], tip], INK, 22);
    path(c, [[i * 8, -190], tip], BODY, 10);
  }
  ellipse(c, 0, -130, 74, 78, BODY, { width: 8 });
  ellipse(c, 8, -98, 46, 36, "#ffe58a", { stroke: null });
  eyes(c, {
    spacing: 24, y: -152, rx: 17, ry: 22, pupil: 10, t,
    look: [p.look[0] * p.dir, p.look[1]], open: p.open * blink(t, 2), size: p.eye, brow: p.brow,
  });
  const o = p.beak * 20;
  c.lineWidth = 6; c.strokeStyle = INK; c.fillStyle = "#ff9f1c";
  c.beginPath(); c.moveTo(-4, -130 - o * 0.3); c.lineTo(46, -117 - o * 0.4); c.lineTo(-2, -112 - o * 0.3); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-2, -111 + o * 0.2); c.lineTo(32, -110 + o); c.lineTo(-4, -100 + o * 0.5); c.closePath(); c.fill(); c.stroke();
  wing(1);
  c.restore();
}
