// TORO, turtle. 55 units = 198 px to the crown.
import { blob, oval, taper, stroke } from "../../engine/rig.js";
import { INK, eyeParts, mouth, markPart, armParts, legParts, cheekPart } from "./toon.js";

const SKIN = "#78956b", PALE = "#a9b88a", BELT = "#b68a56", SHELL = "#465c40";
const HEAD = { y: -150, rx: 52, ry: 48, rz: 48 };
const hex = (x, y, rx, ry) => (g) => {
  for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos((i * Math.PI) / 3) * rx, y + Math.sin((i * Math.PI) / 3) * ry);
  g.closePath();
};

// pose.retract (0..1) pulls head and neck down into the shell.
const sunk = (c, p) => c.translate(0, (p.retract ?? 0) * 52);

export default {
  id: "toro", name: "TORO", species: "Rùa", role: "Sửa chữa, kỹ thuật",
  height: 55, crown: "head", top: 200, sheetScale: 1.7, center: 90, neck: [0, -112, 0], head: { y: -152, r: 70 },
  palette: [[SKIN, "da xanh rêu"], [PALE, "yếm, ô mai"], [BELT, "đai dụng cụ"], [SHELL, "mai"]],
  limits: { tilt: [-0.2, 0.2], squash: [0.88, 1.1], lean: [-0.08, 0.12], armReach: 90, note: "Chậm, ít động tác thừa; rụt đầu bằng retract 0..1." },
  pose: { hands: [[-86, -64, 16], [86, -64, 16]], feet: [[-42, -15, 0], [42, -15, 0]] },
  controls: ["retract", "hold"],
  shades: ["#8a9a6e", "#8f9aa5", "#b7c0c9", "#d95e58", "#96704a", "#f3c969", "#f7f4ee"],
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  marks: {
    eye: { at: [19, -158, 48], head: true },
    mouth: { at: [0, -128, 60], head: true },
    cheek: { at: [37, -134, 44], head: true },
    temple: { at: [42, -174, 30], head: true },
    crown: { at: [0, -198, 14], head: true },
    chest: { at: [16, -100, 38] },
    belly: { at: [16, -70, 40] },
    hip: { at: [56, -56, 8] },
  },
  parts: [
    ...[-1, 1].flatMap((side) => legParts({ side, hip: [40, -42], r: 20, color: SKIN, foot: [28, 17] })),
    ...[-1, 1].flatMap((side) => armParts({ side, shoulder: [56, -98], r0: 18, r1: 14, color: SKIN, hand: [17, 17], bulge: 16 })),
    {
      name: "shell", pivot: [0, -82, -30], depth: (v) => (v.cos < -0.25 ? 16 : -12),
      draw(c, { v }) {
        const x = -30 * v.sin * 1.25, w = v.width(82, 56);
        const form = oval(x, -88, w, 66);
        blob(c, form, SHELL, { ink: INK, size: 80 });
        c.save(); c.beginPath(); form(c); c.clip();
        // Hexagonal scutes wrapped around the back of the shell.
        for (const [phi, y, size] of [[0, -92, 27], [-0.95, -116, 22], [0.95, -116, 22], [-0.95, -62, 22], [0.95, -62, 22], [0, -142, 20], [0, -42, 20], [-1.8, -90, 20], [1.8, -90, 20]]) {
          const s = v.surface(Math.PI + phi, 80, 58, y);
          if (s.facing < 0.12) continue;
          blob(c, hex(x + s.x, y, size * s.squeeze, size * 0.9), PALE, { ink: INK, line: 4.5, size });
        }
        c.restore();
        blob(c, form, "rgba(0,0,0,0)", { ink: INK, shade: false });
      },
    },
    {
      name: "body", pivot: [0, -72, 0], depth: () => 0,
      draw(c, { v }) {
        const x = 8 * v.sin;
        const w = v.width(60, 38);
        blob(c, oval(x, -78, w, 56), PALE, { ink: INK, size: 56 });
        if (v.cos > 0.1) {
          const cx = v.at(0, 0, 36)[0];
          stroke(c, [[cx, -118], [cx, -72]], "#8a9a6e", 4);
          stroke(c, [[cx - w * 0.6, -98], [cx, -92], [cx + w * 0.6, -98]], "#8a9a6e", 4);
        }
      },
    },
    {
      name: "toolBelt", pivot: [0, -56, 40], depth: () => 11,
      draw(c, { v }) {
        const w = v.width(63, 44), x = 6 * v.sin;
        blob(c, (g) => {
          g.moveTo(x - w, -68); g.quadraticCurveTo(x, -54, x + w, -68);
          g.lineTo(x + w - 3, -48); g.quadraticCurveTo(x, -30, x - w + 3, -48); g.closePath();
        }, BELT, { ink: INK, line: 5, size: 20 });
        if (v.cos < -0.2) return;
        const [px] = v.at(-34, 0, 34);
        // Wrench and screwdriver stick out of the pouch.
        stroke(c, [[px - 6, -54], [px - 12, -78]], "#8f9aa5", 8);
        blob(c, oval(px - 13, -82, 9, 9), "#b7c0c9", { ink: INK, line: 3.5, shade: false });
        stroke(c, [[px + 9, -54], [px + 12, -74]], "#8f9aa5", 5);
        stroke(c, [[px + 12, -74], [px + 14, -86]], "#d95e58", 10);
        blob(c, (g) => g.roundRect(px - 19, -60, 38, 30, 8), "#96704a", { ink: INK, line: 4.5, size: 24 });
        const [bx] = v.at(8, 0, 44);
        if (v.cos > 0.1) blob(c, (g) => g.roundRect(bx - 10, -53, 20 * v.cos, 16, 4), "#f3c969", { ink: INK, line: 3.5, shade: false });
      },
    },
    {
      name: "neck", pivot: [0, -112, 14], depth: (v) => (v.cos > -0.25 ? 3 : 2),
      draw(c, { v, p }) {
        sunk(c, p);
        taper(c, [v.at(0, -106, 6), v.at(0, -138, 12)], () => 23, SKIN, { ink: INK });
      },
    },
    {
      name: "head", head: true, pivot: [0, -112, 0], depth: () => 5,
      draw(c, { v, p }) {
        sunk(c, p);
        const [x] = v.at(0, 0, 14);
        blob(c, oval(x, HEAD.y, v.width(HEAD.rx, HEAD.rz), HEAD.ry), SKIN, { ink: INK, size: 52 });
      },
    },
    ...[
      cheekPart({ rx: HEAD.rx, rz: HEAD.rz + 14, y: -134, phi: 0.8, w: 10, fur: SKIN }),
      ...eyeParts({ rx: HEAD.rx - 2, rz: HEAD.rz + 14, y: -158, phi: 0.42, ew: 13, eh: 15, pupil: 8.5, skin: SKIN, brow: SHELL, line: 4.5, browGap: 8, lid: 0.3, skull: { ...HEAD, fwd: 14 } }),
      {
        name: "mouth", head: true, pivot: [0, -128, 62], depth: (v) => (v.cos > -0.15 ? 29 : -87),
        draw(c, { v, ex }) {
          const [x] = v.at(0, 0, 58);
          mouth(c, ex.mouth, x, -130, 18 * Math.max(v.cos, 0.55), { line: 4 });
        },
      },
    ].map((part) => ({
      ...part,
      draw(c, s) { sunk(c, s.p); part.draw(c, s); },
    })),
    {
      name: "tool", pivot: [86, -64, 16], depth: (v) => v.depth(56, 40) + 60,
      draw(c, { v, p }) {
        if (p.hold !== "wrench") return;
        const [x, y] = v.at(...p.hands[1]);
        stroke(c, [[x - 6, y + 14], [x + 22, y - 36]], INK, 17);
        stroke(c, [[x - 6, y + 14], [x + 22, y - 36]], "#b7c0c9", 9);
        blob(c, oval(x + 27, y - 44, 15, 15), "#b7c0c9", { ink: INK, line: 5, shade: false });
        stroke(c, [[x + 30, y - 50], [x + 38, y - 64]], "#f7f4ee", 10);
      },
    },
    markPart({ x: 70, y: -186, scale: 0.7 }),
  ],
  poses: [
    { label: "Gãi đầu", face: "confused", pose: { hands: [[-86, -64, 16], [50, -178, 30]], tilt: -0.14 } },
    { label: "Cầm cờ lê", face: "normal", yaw: 0.45, pose: { hands: [[-58, -74, 40], [78, -100, 44]], hold: "wrench" } },
    { label: "Rụt vào mai", face: "scared", pose: { hands: [[-56, -58, 10], [56, -58, 10]], retract: 0.9 } },
    { label: "Đi chậm", face: "tired", yaw: 1.35, pose: { hands: [[-44, -62, 30], [44, -70, -24]], feet: [[-34, -22, 30], [34, -15, -24]] } },
    { label: "Xong việc", face: "smug", pose: { hands: [[-26, -80, 56], [26, -72, 58]], tilt: 0.08 } },
  ],
};
