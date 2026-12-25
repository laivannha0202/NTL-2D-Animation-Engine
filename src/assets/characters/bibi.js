// BIBI, squirrel. 65 units = 234 px to the crown (ears and tail excluded).
import { blob, oval, taper, bezier, stroke } from "../../engine/rig.js";
import { clamp, lerp } from "../../engine/math.js";
import { INK, eyeParts, mouth, markPart, armParts, legParts, cheekPart, soft } from "./toon.js";

const FUR = "#9b83c9", PALE = "#e9ddf8", PINK = "#d47e9e", DEEP = "#503b70";
const HEAD = { y: -170, rx: 72, ry: 64, rz: 62 };

// Lateral factor that keeps the big tail beside the body: the lateral and backward offsets
// point the same way on screen, so turning either way from the front to the back is clean.
// The one seam is straight behind (±180°), where the tail changes sides; animate turns
// through the front, not through the back.
const tailSide = (v) => {
  const turn = clamp(Math.abs(v.sin) / 0.6);
  if (v.cos < 0) return (v.sin < 0 ? -1 : 1) * lerp(1.25, 1, turn);
  return lerp(1, -0.8 * Math.sign(v.sin), turn);
};

const ear = (side) => ({
  name: side < 0 ? "earR" : "earL", head: true, pivot: [side * 46, -218, 0],
  depth: (v) => (v.sin * side < -0.9 ? 8 : -5),
  draw(c, { v, p }) {
    const droop = p.ears ?? 0;
    const base = v.at(side * 44, -214, -4), tip = v.at(side * (68 + droop * 26), -272 + droop * 40, -8);
    taper(c, [base, [base[0], base[1] - 30], tip], (u) => 24 * (1 - u) + 4, FUR, { ink: INK });
    if (v.cos > 0.1) taper(c, [[base[0], base[1] - 6], [base[0], base[1] - 30], [(base[0] + tip[0] * 2) / 3, (base[1] + tip[1] * 2) / 3]], (u) => 11 * (1 - u) + 2, PINK, { line: 0, ink: PINK });
  },
});

export default {
  id: "bibi", name: "BIBI", species: "Sóc", role: "Nhân vật tạo rắc rối",
  height: 65, crown: "head", top: 280, sheetScale: 1, center: 110, neck: [0, -122, 0], head: { y: -186, r: 96 },
  palette: [[FUR, "lông lavender"], [PALE, "bụng, mõm, chóp đuôi"], [PINK, "mũi, lòng tai"], [DEEP, "vằn đuôi, chân mày"]],
  limits: { tilt: [-0.45, 0.45], squash: [0.75, 1.3], lean: [-0.3, 0.45], armReach: 100, note: "Nhanh, đổi hướng gắt, anticipation ngắn; đuôi trễ 0,1–0,15 s." },
  controls: ["tail", "tailCurl", "ears"],
  shades: [],
  states: {
    title: "Đuôi chuyển động độc lập (thân giữ nguyên)",
    scale: 0.72,
    dx: -34,
    items: [
      { label: "Dựng cao", pose: { tail: -0.25 } },
      { label: "Ngả ngang", pose: { tail: 0.5 } },
      { label: "Cuộn chặt", pose: { tailCurl: 1 } },
      { label: "Duỗi thẳng", pose: { tailCurl: -1 } },
      { label: "Cụp (buồn)", face: "sad", pose: { tail: 0.95, tailCurl: -0.4 } },
      { label: "Nhìn từ sau", yaw: Math.PI, dx: 34, pose: {} },
    ],
  },
  pose: { hands: [[-62, -76, 16], [62, -76, 16]], feet: [[-30, -13, 0], [30, -13, 0]] },
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  marks: {
    eye: { at: [29, -183, 47], head: true },
    mouth: { at: [0, -138, 72], head: true },
    cheek: { at: [53, -148, 42], head: true },
    temple: { at: [58, -206, 24], head: true },
    crown: { at: [0, -233, 0], head: true },
    chest: { at: [13, -98, 44] },
    belly: { at: [12, -66, 46] },
    hip: { at: [50, -58, 6] },
  },
  parts: [
    {
      name: "tail", pivot: [10, -46, -34], depth: (v) => (v.cos < -0.2 ? 14 : -80),
      draw(c, { v, p }) {
        // pose.tail swings the whole tail around its root (radians, + = outward and down);
        // pose.tailCurl tightens (1) or unrolls (-1) the tip. Neither moves the body.
        const flip = tailSide(v), curl = p.tailCurl ?? 0;
        const at = (lat, y, fwd) => v.at(lat * flip, y, fwd);
        const root = at(10, -46, -34);
        // Root behind the hips, sweeping up and curling over at the top.
        const spine = [root, at(150, -30, -96), at(136 + curl * 10, -270 + curl * 12, -104), at(64 - curl * (curl > 0 ? 12 : 56), -214 + curl * (curl > 0 ? 40 : 66), -78)];
        c.translate(...root);
        // Positive swing goes outward and down on whichever screen side the tail is on.
        c.rotate((p.tail ?? 0) * clamp(at(150, 0, -96)[0] / 75, -1, 1));
        c.translate(-root[0], -root[1]);
        const radius = (u) => 17 + 31 * Math.sin(Math.PI * Math.min(u * 0.9, 1));
        taper(c, spine, radius, FUR, { ink: INK, steps: 70 });
        const tip = bezier(spine, 0.96);
        blob(c, oval(tip[0], tip[1], 27, 27), PALE, { ink: INK, line: 4.5, size: 27 });
        const stripe = Array.from({ length: 4 }, (_, i) => bezier(spine, 0.24 + i * 0.19));
        stroke(c, stripe, PALE, 15);
      },
    },
    ...[-1, 1].flatMap((side) => legParts({ side, hip: [28, -48], r: 16, color: FUR, foot: [27, 15] })),
    ...[-1, 1].flatMap((side) => armParts({ side, shoulder: [38, -100], r0: 15, r1: 11, color: FUR, hand: [14, 14], bulge: 16 })),
    {
      name: "body", pivot: [0, -74, 0], depth: () => 0,
      draw(c, { v }) {
        const form = oval(0, -80, v.width(52, 46), 58);
        blob(c, form, FUR, { line: 0, size: 56 });
        c.save(); c.beginPath(); form(c); c.clip();
        const belly = v.surface(0, 52, 46, -68);
        if (belly.facing > -0.3) soft(c, belly.x * 0.82, belly.y, 32 * Math.max(belly.facing, 0.55), 42, PALE);
        c.restore();
        blob(c, form, "rgba(0,0,0,0)", { ink: INK, shade: false });
      },
    },
    ear(-1), ear(1),
    {
      name: "head", head: true, pivot: [0, -122, 0], depth: () => 5,
      draw(c, { v }) {
        const w = v.width(HEAD.rx, HEAD.rz);
        // Cheek tufts break the round silhouette.
        blob(c, (g) => {
          g.moveTo(-w * 0.92, HEAD.y + 6);
          g.bezierCurveTo(-w * 1.05, -256, w * 1.05, -256, w * 0.92, HEAD.y + 6);
          g.lineTo(w * 1.18, HEAD.y + 24); g.lineTo(w * 0.86, HEAD.y + 34);
          g.bezierCurveTo(w * 0.55, -94, -w * 0.55, -94, -w * 0.86, HEAD.y + 34);
          g.lineTo(-w * 1.18, HEAD.y + 24); g.closePath();
        }, FUR, { ink: INK, size: 70 });
      },
    },
    {
      name: "forelock", head: true, pivot: [0, -228, 20], depth: () => 6,
      draw(c, { v }) {
        const [x] = v.at(0, 0, 20);
        taper(c, [[x, -228], [x + 2, -250], [x + 22, -250]], (u) => 9 * (1 - u) + 2, FUR, { ink: INK });
      },
    },
    cheekPart({ rx: HEAD.rx, rz: HEAD.rz, y: -148, phi: 0.82, w: 13, fur: FUR }),
    {
      name: "muzzle", head: true, pivot: [0, -144, 52], depth: (v) => (v.cos > -0.15 ? 28 : 4),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 54);
        blob(c, oval(x, -141, v.width(31, 20), 21), PALE, { ink: INK, line: 4, size: 24 });
      },
    },
    {
      name: "mouth", head: true, pivot: [0, -138, 72], depth: (v) => (v.cos > -0.15 ? 29 : -87),
      draw(c, { v, ex }) {
        const [x] = v.at(0, 0, 70);
        mouth(c, ex.mouth, x, -138, 19 * Math.max(v.cos, 0.55), { line: 4.5, teeth: "buck" });
      },
    },
    {
      name: "nose", head: true, pivot: [0, -150, 74], depth: (v) => (v.cos > -0.15 ? 29.5 : -86),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 74);
        blob(c, oval(x, -150, 10, 7.5), PINK, { ink: INK, line: 3.5, size: 10, shade: false });
      },
    },
    ...eyeParts({ rx: HEAD.rx, rz: HEAD.rz, y: -183, phi: 0.43, ew: 18, eh: 23, pupil: 13, skin: FUR, brow: DEEP, line: 5, browGap: 10, skull: HEAD }),
    markPart({ x: 92, y: -214, scale: 0.8 }),
  ],
  poses: [
    { label: "Nảy ý tưởng", face: "smug", pose: { hands: [[-8, -92, 78], [10, -90, 80]], tilt: 0.12 } },
    { label: "Bật nhảy", face: "happy", pose: { hands: [[-82, -178, 10], [82, -178, 10]], feet: [[-40, -36, 6], [40, -36, 6]], lift: 46, sy: 1.08, sx: 0.94, tail: -0.18 } },
    { label: "Chạy vút", face: "panic", yaw: 1.25, pose: { hands: [[-52, -112, 46], [52, -70, -42]], feet: [[-22, -38, 44], [24, -14, -40]], lean: 0.34, lift: 14, tail: 0.3, ears: 0.8 } },
    { label: "Lén quan sát", face: "smug", yaw: 0.55, pose: { hands: [[-30, -86, 56], [34, -82, 52]], sy: 0.86, sx: 1.07, tilt: -0.14, look: [0.9, 0] } },
    { label: "Cười khúc khích", face: "happy", pose: { hands: [[-14, -134, 84], [46, -80, 40]], tilt: -0.2, tail: 0.14 } },
  ],
};
