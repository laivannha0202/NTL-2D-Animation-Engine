// KOKO, duck. 115 units = 414 px to the crown (the three hairs excluded).
import { blob, oval, taper, stroke, bezier } from "../../engine/rig.js";
import { INK, eyeParts, markPart, legParts, feather, shoulderAt } from "./toon.js";

const FEATHER = "#fff4dc", WING = "#f4e2bd", ORANGE = "#edac4d", RED = "#d95e58", FRAME = "#55483e";
const HEAD = { y: -350, rx: 66, ry: 64, rz: 60 };
const SHOULDER = [54, -226];
// Bill opening per mouth shape, and the lift of its corners.
const BEAK = { smile: [0, -4], grin: [0.6, -7], frown: [0, 7], grit: [0.12, 4], O: [0.85, 0], wobble: [0.35, 5], wavy: [0.15, 3], smirk: [0.1, -8], flat: [0, 0], wail: [1, 4], yawn: [1.35, 2], chew: [0.2, -2] };

// `motion: 3` bill: each mood is a shape of its own, not just a different opening.
//  open: gap, corner: lift of the mouth corners (+ down), hook: how far the tip droops,
//  wide: width, deep: thickness of the upper bill, lower: how far the lower bill hangs.
const MOODS = {
  grin: { open: 0.75, corner: -17, hook: -9, wide: 1.12, deep: 1, lower: 0 },
  frown: { open: 0, corner: 15, hook: 22, wide: 0.86, deep: 1, lower: 0 },
  grit: { open: 0, corner: 6, hook: 0, wide: 1.16, deep: 0.5, lower: -7 },
  flat: { open: 0.22, corner: 7, hook: 9, wide: 0.92, deep: 0.8, lower: 17 },
  wobble: { open: 0.5, corner: 4, hook: 0, wide: 0.8, deep: 0.85, lower: 5, shaky: true },
  wail: { open: 1.15, corner: 9, hook: -3, wide: 1.05, deep: 1.05, lower: 4 },
};

// Named wing states for the right side of the screen: tip [lateral, y, forward],
// feather spread 0..1 and elbow bend. All three interpolate for animation.
export const WINGS = {
  fold: { tip: [88, -128, -34], spread: 0, bend: 16 },
  spread: { tip: [170, -212, 0], spread: 1, bend: 6 },
  hip: { tip: [58, -158, 20], spread: 0.1, bend: 66 },
  up: { tip: [146, -320, 0], spread: 1, bend: 24 },
  adjust: { tip: [46, -340, 68], spread: 0.1, bend: 56 },
  droop: { tip: [80, -96, 4], spread: 0.35, bend: 8 },
};

// Pose fragment for the two wings (screen-left, screen-right in front view).
export function wings(left, right = left) {
  const [a, b] = [WINGS[left], WINGS[right]];
  return {
    hands: [[-a.tip[0], a.tip[1], a.tip[2]], [...b.tip]],
    spread: [a.spread, b.spread],
    bend: [a.bend, b.bend],
  };
}

// A duck wing: rounded leading edge, three overlapping flight feathers on the trailing
// edge and a short covert scallop near the shoulder. No hand, no fingers.
function wing(side) {
  const i = side < 0 ? 0 : 1;
  return {
    name: side < 0 ? "wingR" : "wingL", pivot: [side * SHOULDER[0], SHOULDER[1], 0],
    depth: (v, p) => {
      const d = v.depth(side * SHOULDER[0], p.hands[i][2] + 14);
      return d > 0 ? d + 20 : d - 20;
    },
    draw(c, { v, p }) {
      const spread = p.spread[i];
      const S = v.at(...shoulderAt(p, i, [side * SHOULDER[0], SHOULDER[1], 0])), T = v.at(...p.hands[i]);
      const E = [(S[0] + T[0]) / 2 + side * p.bend[i] * v.cos, (S[1] + T[1]) / 2];
      const spine = [S, E, T];
      // Trailing edge faces away from the body, backwards in profile, and downwards.
      const dx = T[0] - S[0], dy = T[1] - S[1], length = Math.hypot(dx, dy) || 1;
      let nx = -dy / length, ny = dx / length;
      if (nx * (side * v.cos - v.sin) + ny * 0.6 < 0) { nx = -nx; ny = -ny; }
      const width = 30 + 18 * spread;
      const at = (u, off) => { const [x, y] = bezier(spine, u); return [x + nx * off, y + ny * off]; };
      const trail = (u) => width * Math.sin(Math.PI * (0.12 + 0.76 * (1 - u)) * 0.86);
      const outline = (g) => {
        g.moveTo(...at(0, -18));
        g.quadraticCurveTo(E[0] - nx * (24 + spread * 6), E[1] - ny * (24 + spread * 6), ...T);
        let previous = 1;
        for (const u of [0.72, 0.47, 0.22]) {
          g.quadraticCurveTo(...at(previous - 0.03, trail(previous) + 15 + 18 * spread), ...at(u, trail(u)));
          previous = u;
        }
        g.quadraticCurveTo(...at(0, width * 0.7), ...at(0, -18));
        g.closePath();
      };
      // `pose.wingRoot`: a short upper arm keeps a raised wing joined to the body.
      if (p.wingRoot) taper(c, [v.at(side * 40, -220), S, at(0.16, 2)], (u) => 15 + 3 * u, WING, { ink: INK, line: 5 });
      blob(c, outline, WING, { ink: INK, size: 46 });
      // Feather divisions run from each notch back toward the leading edge.
      for (const u of [0.72, 0.47, 0.22]) {
        stroke(c, [at(u, trail(u)), at(u + 0.08, trail(u) * 0.55), at(u + 0.2, trail(u + 0.2) * 0.2)], INK, 4);
      }
      stroke(c, [at(0.14, -8), at(0.2, 8), at(0.32, -2)], INK, 3.5);
      stroke(c, [at(0.32, -2), at(0.36, 12), at(0.5, -1)], INK, 3.5);
    },
  };
}

export default {
  id: "koko", name: "KOKO", species: "Vịt", role: "Tạo xung đột, phản ứng hài",
  height: 115, crown: "head", top: 448, center: 210, neck: [0, -270, 0], head: { y: -356, r: 100 },
  palette: [[FEATHER, "lông trắng kem"], [ORANGE, "mỏ, chân"], [RED, "nơ"], [FRAME, "gọng kính"]],
  shades: [WING, "#e0963c"],
  limits: { tilt: [-0.3, 0.3], squash: [0.8, 1.2], lean: [-0.2, 0.25], armReach: 150, note: "Chính xác, cứng khi bình thường; chỉ phóng đại khi mất bình tĩnh." },
  controls: ["spread", "bend", "glasses", "hairs"],
  pose: { ...wings("fold"), feet: [[-28, -12, 0], [28, -12, 0]] },
  states: {
    title: "Trạng thái cánh",
    items: [
      { label: "Khép", pose: wings("fold") },
      { label: "Xoè", face: "surprised", pose: wings("spread") },
      { label: "Chống hông", face: "angry", pose: wings("hip") },
      { label: "Giơ cao", face: "panic", pose: wings("up") },
      { label: "Chỉnh kính", face: "smug", pose: wings("fold", "adjust") },
      { label: "Rũ xuống", face: "tired", pose: wings("droop") },
    ],
  },
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  marks: {
    eye: { at: [27, -364, 45], head: true },
    mouth: { at: [0, -318, 96], head: true },
    cheek: { at: [48, -330, 42], head: true },
    temple: { at: [52, -388, 28], head: true },
    crown: { at: [0, -414, 0], head: true },
    chest: { at: [20, -222, 74] },
    belly: { at: [22, -170, 76] },
    hip: { at: [68, -150, 14] },
  },
  parts: [
    ...[-1, 1].flatMap((side) => legParts({ side, hip: [27, -130], r: 10, color: ORANGE, foot: [30, 13], toe: 22 })),
    wing(-1), wing(1),
    {
      // Upturned cluster of three feathers: fanned from behind, layered in profile.
      name: "tail", pivot: [0, -146, -66], depth: (v) => (v.cos < -0.2 ? 6 : -40),
      draw(c, { v }) {
        const root = v.at(0, -146, -66);
        for (const [lat, y, fwd] of [[-52, -190, -98], [52, -190, -98], [0, -222, -116]]) {
          feather(c, root, v.at(lat, y, fwd), 23, WING, 6);
        }
        blob(c, oval(root[0], root[1] + 2, 21, 14), FEATHER, { ink: INK, line: 5, size: 21 });
      },
    },
    {
      name: "body", pivot: [0, -178, 0], depth: () => 0,
      draw(c, { v }) {
        const w = v.width(70, 76);
        blob(c, (g) => {
          g.moveTo(0, -270);
          g.bezierCurveTo(w * 0.75, -270, w * 1.05, -212, w, -172);
          g.bezierCurveTo(w * 0.95, -96, -w * 0.95, -96, -w, -172);
          g.bezierCurveTo(-w * 1.05, -212, -w * 0.75, -270, 0, -270);
          g.closePath();
        }, FEATHER, { ink: INK, size: 74 });
      },
    },
    {
      name: "neck", pivot: [0, -262, 0], depth: () => -1,
      draw(c, { v }) {
        taper(c, [v.at(0, -240, 8), v.at(0, -312, 4)], () => 25, FEATHER, { ink: INK });
      },
    },
    {
      name: "bowtie", pivot: [0, -264, 36], depth: (v) => (v.cos > -0.15 ? 12 : -30),
      draw(c, { v }) {
        const [x] = v.at(0, 0, 36);
        const w = Math.max(v.cos, 0.35);
        for (const side of [-1, 1]) {
          blob(c, (g) => {
            g.moveTo(x, -264);
            g.quadraticCurveTo(x + side * 46 * w, -292, x + side * 46 * w, -264);
            g.quadraticCurveTo(x + side * 46 * w, -238, x, -264);
          }, RED, { ink: INK, line: 5, size: 24 });
        }
        blob(c, oval(x, -264, 11, 12), RED, { ink: INK, line: 5, size: 11 });
      },
    },
    {
      name: "head", head: true, pivot: [0, -300, 0], depth: () => 5,
      draw(c, { v }) { blob(c, oval(0, HEAD.y, v.width(HEAD.rx, HEAD.rz), HEAD.ry), FEATHER, { ink: INK, size: 68 }); },
    },
    {
      name: "hairs", head: true, pivot: [0, -412, 0], depth: () => 6,
      draw(c, { v, p }) {
        const [x] = v.at(0, 0, 4);
        const k = p.hairs ?? 0;
        for (const side of [-1, 0, 1]) {
          stroke(c, [[x + side * 7, -412], [x + side * (10 + k * 14), -438 + k * 6], [x + side * (26 + k * 10) + 6, -442 + Math.abs(side) * 8 - k * 14]], INK, 5);
        }
      },
    },
    {
      name: "beak", head: true, pivot: [0, -326, 62], depth: (v) => (v.cos > -0.15 ? 28 : 4),
      draw(c, { v, ex }) {
        const mood = ex.acting && MOODS[ex.mouth];
        const [open, corner] = mood ? [mood.open, mood.corner] : BEAK[ex.mouth];
        const { hook = 0, wide = 1, deep = 1, lower = 0, shaky } = mood || {};
        const [x] = v.at(0, 0, 66);
        const w = v.width(40, 44) * wide, gap = open * 28;
        if (open > 0.05) {
          blob(c, (g) => {
            g.moveTo(x - w * 0.84, -322);
            g.quadraticCurveTo(x, -326 + gap * 2.1, x + w * 0.84, -322);
            g.closePath();
          }, "#8d3552", { ink: INK, line: 5, shade: false });
        }
        blob(c, (g) => {
          g.moveTo(x - w * 0.72, -320 + gap * 0.55);
          g.bezierCurveTo(x - w * 0.5, -302 + gap * 1.15 + lower, x + w * 0.5, -302 + gap * 1.15 + lower, x + w * 0.72, -320 + gap * 0.55);
          g.quadraticCurveTo(x, -309 + gap * 0.9 + lower, x - w * 0.72, -320 + gap * 0.55);
        }, "#e0963c", { ink: INK, line: 5, size: 20 });
        blob(c, (g) => {
          g.moveTo(x - w, -327 + corner);
          g.bezierCurveTo(x - w * 0.62, -327 - 25 * deep, x + w * 0.62, -327 - 25 * deep, x + w, -327 + corner);
          if (shaky) {
            // A trembling lip.
            for (let i = 1; i <= 6; i++) g.lineTo(x + w - (i * w) / 3, -319 + (i % 2 ? 7 : -3) + (i === 6 ? corner - 8 : 0));
          } else g.quadraticCurveTo(x, -316 - corner + hook * 1.4, x - w, -327 + corner);
        }, ORANGE, { ink: INK, line: 5, size: 30 });
        // Pressed shut in anger: the seam shows, and the corners are pinched.
        if (ex.acting && ex.mouth === "grit") {
          stroke(c, [[x - w * 0.95, -320], [x, -327], [x + w * 0.95, -320]], INK, 6);
          for (const s of [-1, 1]) stroke(c, [[x + s * w * 1.06, -331], [x + s * w * 1.18, -316]], INK, 4.5);
        }
      },
    },
    ...eyeParts({ rx: HEAD.rx, rz: HEAD.rz, y: -364, phi: 0.45, ew: 15, eh: 18, pupil: 9.5, skin: FEATHER, brow: FRAME, line: 4.5, browGap: 16, skull: HEAD }),
    {
      name: "glasses", head: true, pivot: [0, -364, 60], depth: (v) => (v.cos > -0.45 ? 34 : -85),
      draw(c, { v, p }) {
        const y = -362 + (p.glasses ?? 0);
        const lenses = [-1, 1].map((side) => v.surface(side * 0.45, HEAD.rx, HEAD.rz, y)).filter((s) => s.facing >= 0.18);
        if (lenses.length === 2) stroke(c, [[lenses[0].x + 25 * lenses[0].squeeze, y - 3], [(lenses[0].x + lenses[1].x) / 2, y - 12], [lenses[1].x - 25 * lenses[1].squeeze, y - 3]], FRAME, 5);
        for (const s of lenses) {
          c.beginPath(); oval(s.x, y, 27 * s.squeeze, 27)(c);
          c.fillStyle = "rgba(180,225,240,0.14)"; c.fill();
          c.lineWidth = 5.5; c.strokeStyle = FRAME; c.stroke();
          stroke(c, [[s.x - 17 * s.squeeze, y - 8], [s.x - 13 * s.squeeze, y - 17], [s.x - 4 * s.squeeze, y - 20]], "rgba(255,255,255,0.8)", 3);
        }
      },
    },
    markPart({ x: 92, y: -398, scale: 0.85 }),
  ],
  poses: [
    { label: "Chỉnh kính", face: "smug", pose: { ...wings("fold", "adjust"), glasses: -7 } },
    { label: "Chống hông", face: "angry", pose: { ...wings("hip"), hairs: 1 } },
    { label: "Giậm chân", face: "angry", yaw: 0.7, pose: { ...wings("spread"), feet: [[-28, -12, 0], [34, -62, 26]], lean: 0.08, hairs: 1 } },
    { label: "Thở dài", face: "tired", pose: { ...wings("droop"), sy: 0.95, sx: 1.03, tilt: 0.14, hairs: -0.6 } },
    { label: "Đứng hình", face: "surprised", pose: { ...wings("up"), sy: 1.05, sx: 0.96, glasses: 12, hairs: 1 } },
  ],
};
