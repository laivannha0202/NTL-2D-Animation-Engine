// BRUNO, brown bear. 100 units = 360 px, measured to the crown (ears excluded).
import { blob, oval, taper } from "../../engine/rig.js";
import { INK, eyeParts, mouth, markPart, armParts, legParts, cheekPart, soft } from "./toon.js";

const FUR = "#bd824e", CREAM = "#f6dfb5", SCARF = "#48a99a", DARK = "#54372e";
const HEAD = { y: -266, rx: 104, ry: 92, rz: 90 };

const ear = (side) => ({
  name: side < 0 ? "earR" : "earL", head: true, pivot: [side * 70, -334, 0],
  depth: (v) => (v.sin * side < -0.9 ? 8 : -5),
  draw(c, { v }) {
    const [x, y] = v.at(side * 74, -340, -6);
    blob(c, oval(x, y, 32, 31), FUR, { ink: INK, size: 32 });
    if (v.cos > 0.1) soft(c, x + 2 * v.sin, y + 4, 17 * Math.max(v.cos, 0.45), 17, CREAM);
  },
});

export default {
  id: "bruno", name: "BRUNO", species: "Gấu nâu", role: "Nhân vật trung tâm",
  height: 100, crown: "head", top: 375, center: 180, neck: [0, -188, 0], head: { y: -268, r: 118 },
  palette: [[FUR, "lông caramel"], [CREAM, "bụng, mõm"], [SCARF, "khăn quàng"], [DARK, "mũi, đệm chân"]],
  limits: { tilt: [-0.3, 0.3], squash: [0.72, 1.22], lean: [-0.15, 0.3], armReach: 150, note: "Nặng: tăng tốc chậm, quán tính cao, bụng nảy trễ 0,1 s." },
  pose: { hands: [[-116, -104, 14], [116, -104, 14]], feet: [[-52, -20, 0], [52, -20, 0]] },
  controls: ["puff", "flap"],
  shades: [],
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  marks: {
    eye: { at: [38, -288, 70], head: true },
    mouth: { at: [0, -224, 108], head: true },
    cheek: { at: [79, -246, 59], head: true },
    temple: { at: [86, -312, 34], head: true },
    crown: { at: [0, -358, 0], head: true },
    chest: { at: [24, -158, 90] },
    belly: { at: [22, -108, 94] },
    hip: { at: [104, -92, 8] },
  },
  parts: [
    ...[-1, 1].flatMap((side) => legParts({ side, hip: [52, -72], r: 31, color: FUR, foot: [42, 24] })),
    ...[-1, 1].flatMap((side) => armParts({ side, shoulder: [78, -166], r0: 27, r1: 21, color: FUR, hand: [25, 24], bulge: 20 })),
    {
      name: "tail", pivot: [0, -82, -86], depth: (v) => (v.cos < -0.2 ? 6 : -40),
      draw(c, { v }) { const [x, y] = v.at(0, -80, -96); blob(c, oval(x, y, 27, 25), FUR, { ink: INK, size: 26 }); },
    },
    {
      name: "body", pivot: [0, -118, 0], depth: () => 0,
      draw(c, { v }) {
        const w = v.width(108, 94);
        const form = oval(0, -122, w, 92);
        blob(c, form, FUR, { line: 0, size: 100 });
        c.save(); c.beginPath(); form(c); c.clip();
        const belly = v.surface(0, 108, 94, -106);
        if (belly.facing > -0.3) soft(c, belly.x * 0.82, belly.y, 70 * Math.max(belly.facing, 0.55), 62, CREAM);
        c.restore();
        blob(c, form, "rgba(0,0,0,0)", { ink: INK, shade: false });
      },
    },
    {
      name: "scarf", pivot: [0, -194, 0], depth: () => 12,
      draw(c, { v }) {
        const w = v.width(82, 74);
        blob(c, (g) => {
          g.moveTo(-w, -202); g.quadraticCurveTo(0, -176, w, -202);
          g.quadraticCurveTo(w + 12, -184, w - 4, -174); g.quadraticCurveTo(0, -144, -w + 4, -174);
          g.quadraticCurveTo(-w - 12, -184, -w, -202); g.closePath();
        }, SCARF, { ink: INK, size: 30 });
      },
    },
    {
      name: "scarfEnd", pivot: [-44, -168, 80], depth: (v) => (v.depth(-44, 80) > 0 ? 13 : -30),
      draw(c, { v, p }) {
        const a = v.at(-44, -168, 82), b = v.at(-56 - (p.flap ?? 0), -108 - (p.flap ?? 0) * 0.5, 96);
        taper(c, [a, [a[0] - 6, a[1] + 30], b], (u) => 13 + 8 * u, SCARF, { ink: INK });
      },
    },
    ear(-1), ear(1),
    {
      name: "head", head: true, pivot: [0, -188, 0], depth: () => 5,
      draw(c, { v }) { blob(c, oval(0, HEAD.y, v.width(HEAD.rx, HEAD.rz), HEAD.ry), FUR, { ink: INK, size: 100 }); },
    },
    cheekPart({ rx: HEAD.rx, rz: HEAD.rz, y: -246, phi: 0.86, fur: FUR }),
    {
      name: "muzzle", head: true, pivot: [0, -236, 80], depth: (v) => (v.cos > -0.15 ? 28 : 4),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 80);
        blob(c, oval(x, -232, v.width(48, 34), 34), CREAM, { ink: INK, line: 5, size: 40 });
      },
    },
    {
      name: "mouth", head: true, pivot: [0, -228, 110], depth: (v) => (v.cos > -0.15 ? 29 : -87),
      draw(c, { v, ex }) {
        const [x] = v.at(0, 0, 108);
        const squeeze = Math.max(v.cos, 0.5);
        mouth(c, ex.mouth, x, -226, 27 * squeeze);
      },
    },
    {
      name: "nose", head: true, pivot: [0, -246, 112], depth: (v) => (v.cos > -0.15 ? 29.5 : -86),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 112);
        blob(c, oval(x, -247, 19, 13), DARK, { ink: INK, line: 4, size: 19, shade: false });
        soft(c, x - 6, -251, 5, 3, "rgba(255,255,255,0.65)");
      },
    },
    ...eyeParts({ rx: HEAD.rx, rz: HEAD.rz, y: -288, phi: 0.4, ew: 21, eh: 25, pupil: 14, skin: FUR, brow: DARK, skull: HEAD }),
    markPart({ x: 122, y: -320 }),
  ],
  poses: [
    { label: "Xoa bụng", face: "sad", pose: { hands: [[-28, -100, 108], [40, -116, 108]] } },
    { label: "Ôm đồ ăn", face: "angry", pose: { hands: [[18, -132, 112], [-18, -108, 116]], puff: true, tilt: -0.08 } },
    { label: "Chạy", face: "panic", yaw: 1.2, pose: { hands: [[-96, -150, 62], [96, -98, -58]], feet: [[-36, -58, 66], [40, -24, -54]], lean: 0.22, lift: 22, flap: 42 } },
    { label: "Lăn tròn", face: "surprised", pose: { hands: [[-118, -218, 30], [118, -218, 30]], feet: [[-86, -46, 20], [86, -46, 20]], roll: -0.75, lift: 40 } },
    { label: "Vui reo", face: "happy", pose: { hands: [[-138, -270, 10], [138, -270, 10]], sy: 1.08, sx: 0.95, lift: 26 } },
  ],
};
