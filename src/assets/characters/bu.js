// "Bự": original round teal creature. Feet at local (0,0), about 360 units tall.
import { ellipse, limb, path, shadow, INK } from "../../engine/draw.js";
import { GROUND } from "../../engine/stage.js";
import { blink, breathe } from "../../engine/motion.js";
import { eyes, mouth } from "./face.js";

const SKIN = "#2fb8a8", SHADE = "#238f88", BELLY = "#fdf1d6";

export const BU_DEFAULT = {
  x: 960, ground: GROUND, lift: 0, dir: 1, sx: 1, sy: 1, rot: 0, lean: 0,
  hands: [[-175, -95], [175, -95]], feet: [[-60, -8], [60, -8]],
  look: [0, 0], open: 1, eye: 1, brow: 0, face: "smile", dizzy: false,
};

// `pose` is a function of time so follow-through can sample the recent past.
export function drawBu(c, pose, t) {
  const p = { ...BU_DEFAULT, ...pose(t) };
  const q = { ...BU_DEFAULT, ...pose(t - 0.1) };
  const b = breathe(t);
  const drag = (q.x - p.x) * p.dir;
  const fall = p.lift - q.lift;

  shadow(c, p.x, p.ground, 140, p.lift);
  c.save();
  c.translate(p.x, p.ground - p.lift);
  c.scale(p.dir, 1);
  c.translate(0, -180); c.rotate(p.rot); c.translate(0, 180);
  c.rotate(p.lean);
  c.scale(p.sx * b.sx, p.sy * b.sy);

  p.feet.forEach((f, i) => {
    const end = limb(c, [i ? 52 : -52, -75], f, 42, 42, 34, SHADE, i ? -1 : 1);
    ellipse(c, end[0] + 14, end[1] + 2, 36, 20, SHADE);
  });
  const hand = (i) => {
    const end = limb(c, [i ? 112 : -112, -190], p.hands[i], 70, 72, 28, i ? SKIN : SHADE, i ? 1 : -1);
    ellipse(c, end[0], end[1], 27, 25, i ? SKIN : SHADE);
  };
  hand(0);

  // Antennae lag behind the body (secondary motion).
  for (const side of [-1, 1]) {
    const bend = drag * 0.9 + Math.sin(t * 3 + side) * 5;
    const tip = [side * 62 + bend, -385 + fall * 0.8 + Math.abs(drag) * 0.25];
    path(c, [[side * 35, -325], [side * 50 + bend * 0.4, -365], tip], INK, 18);
    path(c, [[side * 35, -325], [side * 50 + bend * 0.4, -365], tip], SKIN, 7);
    ellipse(c, tip[0], tip[1], 19, 19, "#ffb347");
  }

  const body = () => { c.beginPath(); c.ellipse(0, -198, 138, 148, 0, 0, Math.PI * 2); };
  body(); c.fillStyle = SKIN; c.fill();
  c.save(); body(); c.clip();
  ellipse(c, 45, -215, 150, 130, null, { stroke: SHADE, width: 0 });
  c.beginPath(); c.ellipse(0, -198, 138, 148, 0, 0, Math.PI * 2); c.ellipse(-30, -225, 140, 148, 0, 0, Math.PI * 2);
  c.fillStyle = SHADE; c.fill("evenodd");
  ellipse(c, 6, -105, 82, 66, BELLY, { stroke: null });
  c.restore();
  body(); c.lineWidth = 8; c.strokeStyle = INK; c.stroke();

  eyes(c, {
    spacing: 45, y: -252, rx: 34, ry: 40, pupil: 17, t,
    look: [p.look[0] * p.dir, p.look[1]], open: p.open * blink(t, 1), size: p.eye, brow: p.brow, dizzy: p.dizzy,
  });
  ellipse(c, -98, -200, 17, 10, "rgba(255,110,130,0.55)", { stroke: null });
  ellipse(c, 98, -200, 17, 10, "rgba(255,110,130,0.55)", { stroke: null });
  mouth(c, p.face, -190, 46, t);
  hand(1);
  c.restore();
}
