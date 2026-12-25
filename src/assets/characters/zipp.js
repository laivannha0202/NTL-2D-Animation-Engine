// ZIPP, small robot. 50 units = 180 px to the top of the casing (antenna excluded).
import { blob, oval, taper, stroke } from "../../engine/rig.js";
import { INK, armParts } from "./toon.js";

const MINT = "#72bbaf", PALE = "#c9e9e3", SLATE = "#344d59", LAMP = "#f3c969";
const LED = "#8ff7e4";

// LED face: [eye shape, mouth shape] per expression mouth id.
const FACES = {
  smile: ["dot", "smile"], grin: ["arc", "grin"], frown: ["droop", "frown"], grit: ["slant", "flat"], O: ["ring", "o"],
  wobble: ["small", "zig"], wavy: ["odd", "zig"], smirk: ["half", "smirk"], flat: ["line", "flat"], wail: ["cross", "o"], yawn: ["line", "gape"], chew: ["arc", "zig"],
};

function ledFace(c, ex, look, squeeze) {
  const [expressionEye, lips] = FACES[ex.mouth];
  const eye = ex.shut ? "line" : expressionEye;
  c.strokeStyle = LED; c.fillStyle = LED; c.lineWidth = 7; c.lineCap = "round"; c.lineJoin = "round";
  for (const side of [-1, 1]) {
    const x = side * 24 * squeeze + look[0] * 7, y = -124 + look[1] * 6;
    c.beginPath();
    if (eye === "dot") c.ellipse(x, y, 9 * squeeze, 12, 0, 0, Math.PI * 2);
    else if (eye === "arc") { c.moveTo(x - 12 * squeeze, y + 6); c.quadraticCurveTo(x, y - 16, x + 12 * squeeze, y + 6); }
    else if (eye === "droop") { c.moveTo(x - side * 11 * squeeze, y - 9); c.lineTo(x + side * 11 * squeeze, y + 3); }
    else if (eye === "slant") { c.moveTo(x - side * 11 * squeeze, y + 5); c.lineTo(x + side * 11 * squeeze, y - 9); }
    else if (eye === "ring") c.ellipse(x, y, 13 * squeeze, 15, 0, 0, Math.PI * 2);
    else if (eye === "small") c.ellipse(x, y, 4 * squeeze, 5, 0, 0, Math.PI * 2);
    else if (eye === "odd") c.ellipse(x, y, (side < 0 ? 13 : 6) * squeeze, side < 0 ? 15 : 7, 0, 0, Math.PI * 2);
    else if (eye === "half") c.ellipse(x, y, 10 * squeeze, 10, 0, 0, Math.PI);
    else if (eye === "line") { c.moveTo(x - 11 * squeeze, y); c.lineTo(x + 11 * squeeze, y); }
    else { c.moveTo(x - 10 * squeeze, y - 10); c.lineTo(x + 10 * squeeze, y + 10); c.moveTo(x + 10 * squeeze, y - 10); c.lineTo(x - 10 * squeeze, y + 10); }
    if (["dot", "half", "small"].includes(eye) || (eye === "odd" && side > 0)) c.fill(); else c.stroke();
  }
  c.lineWidth = 5; c.beginPath();
  const w = 16 * squeeze, y = -96;
  if (lips === "smile") { c.moveTo(-w, y - 2); c.quadraticCurveTo(0, y + 10, w, y - 2); c.stroke(); }
  else if (lips === "grin") { c.moveTo(-w, y - 3); c.quadraticCurveTo(0, y + 22, w, y - 3); c.closePath(); c.fill(); }
  else if (lips === "frown") { c.moveTo(-w, y + 6); c.quadraticCurveTo(0, y - 7, w, y + 6); c.stroke(); }
  else if (lips === "o") { c.ellipse(0, y + 2, 7 * squeeze, 9, 0, 0, Math.PI * 2); c.stroke(); }
  else if (lips === "gape") { c.ellipse(0, y + 4, 12 * squeeze, 17, 0, 0, Math.PI * 2); c.fill(); }
  else if (lips === "zig") { for (let i = 0; i <= 4; i++) c.lineTo(-w + (i * w) / 2, y + (i % 2 ? -5 : 4)); c.stroke(); }
  else if (lips === "smirk") { c.moveTo(-w * 0.6, y + 3); c.quadraticCurveTo(w * 0.4, y + 8, w, y - 6); c.stroke(); }
  else { c.moveTo(-w * 0.7, y); c.lineTo(w * 0.7, y); c.stroke(); }
}

const ICONS = {
  target(c) {
    c.strokeStyle = LAMP; c.lineWidth = 5;
    for (const r of [28, 14]) { c.beginPath(); c.arc(0, -114, r, 0, Math.PI * 2); c.stroke(); }
    for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) stroke(c, [[x * 21, -114 + y * 21], [x * 38, -114 + y * 38]], LAMP, 5);
  },
  error(c) {
    blob(c, (g) => { g.moveTo(0, -144); g.lineTo(34, -88); g.lineTo(-34, -88); g.closePath(); }, LAMP, { ink: "#d95e58", line: 6, shade: false });
    stroke(c, [[0, -124], [0, -108]], SLATE, 7);
    stroke(c, [[0, -96], [0, -96.5]], SLATE, 8);
  },
  done(c) { stroke(c, [[-26, -114], [-8, -96]], LED, 11); stroke(c, [[-8, -96], [28, -136]], LED, 11); },
};

const wheel = (side) => ({
  name: side < 0 ? "wheelR" : "wheelL", pivot: [side * 42, -22, 0], depth: (v) => -50 + v.depth(side * 42, 0),
  draw(c, { v, p }) {
    const [x] = v.at(side * 46, 0, 0);
    const rx = v.width(14, 23);
    blob(c, oval(x, -23, rx, 23), SLATE, { ink: INK, size: 22 });
    c.save(); c.translate(x, -23); c.scale(rx / 23, 1); c.rotate(p.spin ?? 0);
    blob(c, oval(0, 0, 10, 10), LAMP, { ink: INK, line: 3.5, shade: false });
    stroke(c, [[-8, 0], [8, 0]], INK, 3);
    c.restore();
  },
});

export default {
  id: "zipp", name: "ZIPP", species: "Robot nhỏ", role: "Cứu hộ quá nhiệt tình",
  height: 50, crown: "casing", top: 224, center: 100, neck: [0, -60, 0], head: { y: -126, r: 100 },
  palette: [[MINT, "vỏ xanh bạc hà"], [PALE, "tấm mặt, tay"], [SLATE, "màn hình, bánh"], [LAMP, "đèn, biểu tượng"]],
  limits: { tilt: [-0.25, 0.25], squash: [0.92, 1.08], lean: [-0.25, 0.35], armReach: 300, note: "Cơ khí: ease ngắn, đầu quay 180° bằng headYaw, tay duỗi tới 300 px." },
  pose: { hands: [[-104, -74, 10], [104, -74, 10]], feet: [[0, 0, 0], [0, 0, 0]] },
  controls: ["icon", "scan", "spin", "antenna"],
  shades: ["#8ff7e4", "#d95e58"],
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  // The mouth mark sits under the screen: a paw on it never hides the face.
  marks: {
    eye: { at: [24, -124, 58], head: true },
    mouth: { at: [0, -50, 62], head: true },
    cheek: { at: [70, -100, 32], head: true },
    temple: { at: [76, -156, 26], head: true },
    crown: { at: [0, -180, 0], head: true },
    chest: { at: [16, -52, 56], head: true },
    belly: { at: [14, -44, 36] },
    hip: { at: [40, -40, 20] },
  },
  parts: [
    wheel(-1), wheel(1),
    ...[-1, 1].flatMap((side) => armParts({ side, shoulder: [66, -108], r0: 9, r1: 9, color: PALE, hand: [16, 16], handColor: MINT, bulge: 20 })),
    {
      name: "chassis", pivot: [0, -36, 0], depth: () => -5,
      draw(c, { v }) {
        const w = v.width(34, 34);
        blob(c, (g) => g.roundRect(-w, -56, w * 2, 26, 10), SLATE, { ink: INK, size: 30 });
      },
    },
    {
      name: "casing", head: true, pivot: [0, -60, 0], depth: () => 5,
      draw(c, { v }) {
        const w = v.width(74, 56);
        blob(c, (g) => g.roundRect(-w, -180, w * 2, 130, 38), MINT, { ink: INK, size: 90 });
        if (v.cos < -0.3) {
          const x = v.at(0, 0, -56)[0];
          for (const y of [-132, -116, -100]) stroke(c, [[x - 24, y], [x + 24, y]], SLATE, 6);
        }
        for (const side of [-1, 1]) {
          const s = v.surface(side * Math.PI / 2, 74, 56, -116);
          if (s.facing > 0.25) blob(c, oval(s.x, -116, 17 * s.squeeze, 17), LAMP, { ink: INK, line: 4.5, size: 17 });
        }
      },
    },
    {
      name: "screen", head: true, pivot: [0, -114, 56], depth: (v) => (v.cos > -0.2 ? 28 : -80),
      draw(c, { v, p, ex }) {
        const s = v.surface(0, 74, 56, -114);
        if (s.facing < 0.3) {
          // Profile: only the raised edge of the face plate shows.
          const [x] = v.at(0, 0, 56);
          blob(c, (g) => g.roundRect(x - 9, -162, 18, 94, 9), PALE, { ink: INK, line: 4.5, size: 18 });
          return;
        }
        c.translate(s.x * 0.92, 0);
        const w = 57 * s.squeeze;
        blob(c, (g) => g.roundRect(-w - 5, -164, (w + 5) * 2, 98, 30), PALE, { ink: INK, line: 4.5, size: 40 });
        blob(c, (g) => g.roundRect(-w, -158, w * 2, 86, 24), SLATE, { ink: INK, line: 4, shade: false });
        if (p.icon) { c.scale(s.squeeze, 1); ICONS[p.icon](c); }
        else ledFace(c, p.blink > 0.5 ? { mouth: ex.mouth, shut: true } : ex, p.look, s.squeeze);
        stroke(c, [[-w * 0.72, -140], [-w * 0.6, -148], [-w * 0.34, -150]], "rgba(255,255,255,0.35)", 6);
      },
    },
    {
      name: "antenna", head: true, pivot: [0, -180, 0], depth: () => 6,
      draw(c, { v, p }) {
        const bend = p.antenna ?? 0;
        const tip = [bend * 30, -212 + Math.abs(bend) * 8];
        taper(c, [[0, -180], [bend * 4, -202], tip], () => 5, SLATE, { ink: INK, line: 4 });
        blob(c, oval(tip[0], tip[1], 12, 12), p.icon === "error" ? "#d95e58" : LAMP, { ink: INK, line: 4.5, size: 12 });
      },
    },
    {
      name: "scanBeam", head: true, pivot: [0, -114, 62], depth: () => 90,
      draw(c, { v, p }) {
        if (!p.scan) return;
        const [x] = v.at(0, 0, 66);
        c.beginPath(); c.moveTo(x, -132); c.lineTo(x + 150 * v.sin - 20, -22); c.lineTo(x + 150 * v.sin + 70, -36); c.closePath();
        c.fillStyle = "rgba(143,247,228,0.34)"; c.fill();
      },
    },
  ],
  poses: [
    { label: "Quét", face: "normal", yaw: 1.0, pose: { scan: true, tilt: 0.1 } },
    { label: "Khóa mục tiêu", face: "normal", pose: { icon: "target", hands: [[-104, -130, 20], [104, -130, 20]] } },
    { label: "Lỗi", face: "panic", pose: { icon: "error", antenna: 0.9, tilt: -0.18, hands: [[-118, -150, 0], [96, -60, 0]] } },
    { label: "Tăng tốc", face: "angry", yaw: 1.35, pose: { lean: 0.3, antenna: -1, spin: 0.8, hands: [[-30, -70, -66], [30, -70, -66]] } },
    { label: "Vươn tay", face: "happy", yaw: 0.9, pose: { hands: [[-92, -90, 30], [36, -126, 210]], antenna: -0.3 } },
  ],
};
