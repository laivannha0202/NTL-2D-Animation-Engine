// MIMI, rabbit. 85 units = 306 px to the crown (ears excluded).
import { blob, oval, taper, stroke } from "../../engine/rig.js";
import { INK, eyeParts, mouth, markPart, armParts, legParts, cheekPart, soft } from "./toon.js";

const FUR = "#e8a1a6", CREAM = "#ffe5d5", LEAF = "#7faf88", ROSE = "#86566a";
const HEAD = { y: -230, rx: 80, ry: 76, rz: 70 };

// One ear stands, the other folds over at the tip; pose.ears lowers both.
const ear = (side) => ({
  name: side < 0 ? "earR" : "earL", head: true, pivot: [side * 32, -298, 0],
  depth: (v) => (v.sin * side < -0.9 ? 4 : -5),
  draw(c, { v, p }) {
    const d = p.ears ?? 0;
    const base = v.at(side * 32, -286, -6);
    const points = side < 0
      ? [base, v.at(-50, -380, -10 - d * 40), v.at(-52 - d * 70, -428 + d * 120, -12 - d * 60)]
      : [base, v.at(48 + d * 30, -420 + d * 90, -10 - d * 40), v.at(78 + d * 30, -392 + d * 90, -6), v.at(104 + d * 20, -354 + d * 70, 4)];
    taper(c, points, (u) => 19 + 9 * Math.sin(Math.PI * u), FUR, { ink: INK });
    if (v.cos > 0.1) taper(c, points, (u) => 2 + 11 * Math.sin(Math.PI * Math.max(0, Math.min(1, u * 1.1 - 0.05))), CREAM, { line: 0, ink: CREAM });
  },
});

export default {
  id: "mimi", name: "MIMI", species: "Thỏ", role: "Hòa giải",
  height: 85, crown: "head", top: 440, center: 150, neck: [0, -164, 0], head: { y: -282, r: 150 },
  palette: [[FUR, "lông hồng đào"], [CREAM, "bụng, mõm, lòng tai"], [LEAF, "túi lá"], [ROSE, "mũi, dây túi"]],
  limits: { tilt: [-0.4, 0.4], squash: [0.8, 1.2], lean: [-0.15, 0.25], armReach: 120, note: "Mềm, đều; hai tai theo cảm xúc, trễ 0,1 s." },
  pose: { hands: [[-74, -96, 14], [74, -96, 14]], feet: [[-32, -15, 0], [32, -15, 0]] },
  controls: ["ears"],
  shades: ["#5c8a68"],
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  marks: {
    eye: { at: [32, -243, 54], head: true },
    mouth: { at: [0, -198, 80], head: true },
    cheek: { at: [58, -208, 48], head: true },
    temple: { at: [66, -268, 28], head: true },
    crown: { at: [0, -306, 0], head: true },
    chest: { at: [15, -138, 50] },
    belly: { at: [14, -96, 54] },
    hip: { at: [58, -78, 6] },
  },
  parts: [
    ...[-1, 1].flatMap((side) => legParts({ side, hip: [30, -60], r: 17, color: FUR, foot: [30, 18], toe: 18 })),
    ...[-1, 1].flatMap((side) => armParts({ side, shoulder: [44, -134], r0: 18, r1: 13, color: FUR, hand: [16, 16], bulge: 18 })),
    {
      name: "tail", pivot: [0, -76, -54], depth: (v) => (v.cos < -0.2 ? 6 : -40),
      draw(c, { v }) { const [x, y] = v.at(0, -74, -62); blob(c, oval(x, y, 26, 25), CREAM, { ink: INK, size: 26 }); },
    },
    {
      name: "body", pivot: [0, -100, 0], depth: () => 0,
      draw(c, { v }) {
        const form = oval(0, -106, v.width(62, 54), 72);
        blob(c, form, FUR, { line: 0, size: 68 });
        c.save(); c.beginPath(); form(c); c.clip();
        const belly = v.surface(0, 62, 54, -92);
        if (belly.facing > -0.3) soft(c, belly.x * 0.82, belly.y, 40 * Math.max(belly.facing, 0.55), 52, CREAM);
        c.restore();
        blob(c, form, "rgba(0,0,0,0)", { ink: INK, shade: false });
      },
    },
    {
      name: "strap", pivot: [-40, -160, 40], depth: () => 11,
      draw(c, { v }) {
        const w = v.width(60, 52);
        const dir = v.cos >= 0 ? 1 : -1;
        stroke(c, [[-w * 0.62 * dir, -156], [0, -112], [w * 0.86 * dir, -92]], ROSE, 9);
      },
    },
    {
      name: "leafBag", pivot: [58, -92, 30], depth: (v) => (v.depth(62, 24) > -10 ? 13 : -30),
      draw(c, { v }) {
        const [x] = v.at(58, 0, 28);
        blob(c, (g) => {
          g.moveTo(x - 4, -106);
          g.bezierCurveTo(x + 38, -100, x + 36, -54, x + 8, -42);
          g.bezierCurveTo(x - 30, -54, x - 34, -96, x - 4, -106);
        }, LEAF, { ink: INK, line: 5, size: 34 });
        stroke(c, [[x - 2, -102], [x + 6, -74], [x + 8, -46]], "#5c8a68", 4.5);
        stroke(c, [[x + 4, -80], [x + 14, -84], [x + 21, -90]], "#5c8a68", 3.5);
        stroke(c, [[x + 5, -68], [x - 7, -72], [x - 15, -80]], "#5c8a68", 3.5);
      },
    },
    ear(-1), ear(1),
    {
      name: "head", head: true, pivot: [0, -164, 0], depth: () => 5,
      draw(c, { v }) { blob(c, oval(0, HEAD.y, v.width(HEAD.rx, HEAD.rz), HEAD.ry), FUR, { ink: INK, size: 80 }); },
    },
    cheekPart({ rx: HEAD.rx, rz: HEAD.rz, y: -208, phi: 0.82, w: 17, color: "rgba(214,70,105,0.45)", fur: FUR }),
    {
      name: "muzzle", head: true, pivot: [0, -202, 60], depth: (v) => (v.cos > -0.15 ? 28 : 4),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 62);
        blob(c, oval(x, -200, v.width(31, 20), 22), CREAM, { ink: INK, line: 4, size: 24 });
      },
    },
    {
      name: "mouth", head: true, pivot: [0, -197, 80], depth: (v) => (v.cos > -0.15 ? 29 : -87),
      draw(c, { v, ex }) {
        const [x] = v.at(0, 0, 79);
        mouth(c, ex.mouth, x, -198, 20 * Math.max(v.cos, 0.55), { line: 4.5 });
      },
    },
    {
      name: "nose", head: true, pivot: [0, -210, 82], depth: (v) => (v.cos > -0.15 ? 29.5 : -86),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 82);
        blob(c, oval(x, -210, 9, 6.5), ROSE, { ink: INK, line: 3, size: 9, shade: false });
      },
    },
    ...eyeParts({ rx: HEAD.rx, rz: HEAD.rz, y: -243, phi: 0.43, ew: 18, eh: 24, pupil: 14, skin: FUR, brow: ROSE, line: 5, browGap: 10, lashes: true, skull: HEAD }),
    markPart({ x: 104, y: -270, scale: 0.85 }),
  ],
  poses: [
    { label: "Nghiêng đầu", face: "confused", pose: { hands: [[-20, -120, 62], [74, -96, 14]], tilt: 0.3 } },
    { label: "Vỗ tay", face: "happy", pose: { hands: [[-14, -130, 78], [14, -130, 78]], lift: 14 } },
    { label: "Chăm cây", face: "normal", yaw: 0.9, pose: { hands: [[-30, -62, 86], [34, -66, 84]], sy: 0.88, sx: 1.05, lean: 0.24, look: [0, 0.8] } },
    { label: "Chỉ giải pháp", face: "happy", yaw: 0.35, pose: { hands: [[-74, -96, 14], [138, -176, 30]], tilt: -0.1 } },
    { label: "Lo lắng", face: "scared", pose: { hands: [[-22, -142, 66], [22, -142, 66]], ears: 0.85, sy: 0.93, sx: 1.04 } },
  ],
};
