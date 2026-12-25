// PIPO, small bird. 25 units = 90 px to the crown (crest excluded).
import { blob, oval, taper } from "../../engine/rig.js";
import { INK, eyeParts, markPart, legParts, cheekPart, feather, soft, shoulderAt } from "./toon.js";

const MUSTARD = "#d9ac43", LIGHT = "#f5db85", CLAY = "#c87942", BROWN = "#735a36";
const COVERT = "#bf912f";
const SHOULDER = [33, -39];
const HEAD = { y: -50, rx: 41, ry: 40, rz: 38 };
// Beak opening and tip droop per mouth shape. pose.beak (0..1) overrides the opening so
// chirps and imitations can be keyed to sound.
const OPEN = { smile: 0, grin: 0.65, frown: 0, grit: 0.1, O: 0.45, wobble: 0.35, wavy: 0.2, smirk: 0.2, flat: 0, wail: 1, yawn: 1, chew: 0.15 };
const DROOP = { frown: 4, wobble: 2, grit: 2, grin: -2, smirk: -2 };

// A stubby wing: three separate rounded feathers fanned from one shoulder point. Same
// layered-feather language as KOKO, but its own, much simpler construction.
function wing(side) {
  const i = side < 0 ? 0 : 1;
  return {
    name: side < 0 ? "wingR" : "wingL", pivot: [side * SHOULDER[0], SHOULDER[1], 0],
    depth: (v, p) => {
      const d = v.depth(side * SHOULDER[0], p.hands[i][2] + 14);
      return d > 0 ? d + 20 : d - 20;
    },
    draw(c, { v, p }) {
      const [sx, sy] = v.at(...shoulderAt(p, i, [side * SHOULDER[0], SHOULDER[1], 0])), [tx, ty] = v.at(...p.hands[i]);
      const aim = Math.atan2(ty - sy, tx - sx), length = Math.max(34, Math.hypot(tx - sx, ty - sy) + 12);
      // The trailing feathers open away from the body, backwards in profile, and down.
      const trail = (turn) => Math.cos(aim + turn) * (side * v.cos - v.sin) + Math.sin(aim + turn) * 0.8;
      const sign = trail(0.6) >= trail(-0.6) ? 1 : -1;
      // Feathers overlap closely: one compact wing with three stepped tips.
      for (const [turn, reach, width, color] of [[0, 1, 11, BROWN], [0.3, 0.86, 11, COVERT], [0.56, 0.66, 11, MUSTARD]]) {
        const a = aim + sign * turn;
        feather(c, [sx, sy], [sx + Math.cos(a) * length * reach, sy + Math.sin(a) * length * reach], width, color, 3.5);
      }
    },
  };
}

export default {
  id: "pipo", name: "PIPO", species: "Chim nhỏ", role: "Quan sát, gây bất ngờ",
  height: 25, crown: "body", top: 116, center: 50, neck: [0, -22, 0], head: { y: -60, r: 54 },
  palette: [[MUSTARD, "lông vàng mù tạt"], [LIGHT, "bụng"], [CLAY, "mỏ, chân"], [BROWN, "mào, đuôi"]],
  limits: { tilt: [-0.6, 0.6], squash: [0.75, 1.3], lean: [-0.4, 0.6], armReach: 65, note: "Giật từng nhịp khi nhìn; bay theo cung, vỗ cánh 8–12 Hz." },
  pose: { hands: [[-48, -25, 0], [48, -25, 0]], feet: [[-14, -5, 0], [14, -5, 0]] },
  controls: ["crest", "button", "beak"],
  shades: ["#b3662f", "#d95e58", COVERT, "#f58c9f"],
  states: {
    title: "Mỏ đóng, mở và bắt chước biểu cảm",
    close: true,
    items: [
      { label: "Đóng", pose: { beak: 0 } },
      { label: "Hé", pose: { beak: 0.35 } },
      { label: "Hót to", face: "happy", yaw: 0.8, pose: { beak: 1 } },
      { label: "Bắt chước cười", face: "happy", pose: {} },
      { label: "Bắt chước buồn", face: "sad", pose: {} },
      { label: "Bắt chước hoảng", face: "panic", pose: {} },
    ],
  },
  // Where a hand can touch this body: [lateral, y, forward] in rig space, taken from the
  // shapes above. Paired marks give the screen-right one; `head` marks move with the head.
  // PIPO's body is its head.
  marks: {
    eye: { at: [17, -61, 29], head: true },
    mouth: { at: [0, -36, 52], head: true },
    cheek: { at: [31, -44, 23], head: true },
    temple: { at: [36, -80, 10], head: true },
    crown: { at: [0, -90, 0], head: true },
    chest: { at: [8, -38, 38], head: true },
    belly: { at: [10, -31, 36], head: true },
    hip: { at: [36, -26, 6], head: true },
  },
  parts: [
    ...[-1, 1].flatMap((side) => legParts({ side, hip: [13, -18], r: 3.5, color: CLAY, foot: [10, 5.5], toe: 9, line: 3.5 })),
    wing(-1), wing(1),
    {
      name: "tail", pivot: [0, -38, -36], depth: (v) => (v.cos < -0.2 ? 6 : -40),
      draw(c, { v }) {
        for (const [lat, y] of [[-8, -52], [8, -44]]) {
          taper(c, [v.at(0, -40, -30), v.at(lat * 2.4, y, -64)], (u) => 9 - 3 * u, BROWN, { ink: INK, line: 4 });
        }
      },
    },
    {
      name: "body", head: true, pivot: [0, -50, 0], depth: () => 0,
      draw(c, { v }) {
        const form = oval(0, HEAD.y, v.width(HEAD.rx, HEAD.rz), HEAD.ry);
        blob(c, form, MUSTARD, { line: 0, size: 42 });
        c.save(); c.beginPath(); form(c); c.clip();
        const belly = v.surface(0, HEAD.rx, HEAD.rz, -24);
        if (belly.facing > -0.3) soft(c, belly.x * 0.7, belly.y, 26 * Math.max(belly.facing, 0.55), 24, LIGHT);
        c.restore();
        blob(c, form, "rgba(0,0,0,0)", { ink: INK, line: 4.5, shade: false });
      },
    },
    {
      name: "crest", head: true, pivot: [0, -88, 0], depth: () => 3,
      draw(c, { v, p }) {
        const [x] = v.at(0, 0, 2);
        const k = p.crest ?? 0;
        for (const side of [-1, 0, 1]) {
          taper(c, [[x, -86], [x + side * 8, -102 - k * 4], [x + side * (17 + k * 6) + 3, -110 + Math.abs(side) * 9 - k * 6]], (u) => 3.5 + 2 * u, BROWN, { ink: INK, line: 3.5 });
        }
      },
    },
    cheekPart({ rx: HEAD.rx, rz: HEAD.rz, y: -44, phi: 0.92, w: 8, fur: MUSTARD }),
    {
      // Two separate pointed mandibles around a mouth cavity (KOKO has a wide flat bill).
      // Any opening starts with a visible gap so it still reads when PIPO is tiny.
      name: "beak", head: true, pivot: [0, -42, 40], depth: (v) => (v.cos > -0.15 ? 28 : -20),
      draw(c, { v, p, ex }) {
        const open = Math.max(0, Math.min(1, p.beak ?? OPEN[ex.mouth]));
        const droop = DROOP[ex.mouth] ?? 0;
        const gap = open > 0.05 ? 7 + open * 13 : 0;
        const [x] = v.at(0, 0, 38);
        const w = 14 * Math.max(Math.abs(v.cos), 0.7), reach = 21 * v.sin;
        const hinge = -43 - open * 3;
        const upper = [x + reach, hinge + 8 - open * 3 + droop];
        const lower = [x + reach * 0.75, hinge + 15 + gap + droop * 0.4];
        const rim = hinge + 1 + gap * 0.65;
        if (gap) {
          blob(c, (g) => { g.moveTo(x - w * 0.92, hinge); g.lineTo(...upper); g.lineTo(x + w * 0.92, hinge); g.lineTo(x + w * 0.7, rim); g.lineTo(...lower); g.lineTo(x - w * 0.7, rim); g.closePath(); }, "#8d3552", { ink: INK, line: 3, shade: false });
          soft(c, x + reach * 0.45, lower[1] - 7, w * 0.42, 2.5 + open * 2, "#f58c9f");
        }
        blob(c, (g) => { g.moveTo(x - w * 0.74, rim); g.lineTo(upper[0] - reach * 0.2, upper[1] + gap); g.lineTo(x + w * 0.74, rim); g.lineTo(...lower); g.closePath(); }, "#b3662f", { ink: INK, line: 3.5, shade: false });
        blob(c, (g) => {
          g.moveTo(x - w, hinge);
          g.quadraticCurveTo(x, hinge - 14, x + w, hinge);
          g.lineTo(...upper);
          g.closePath();
        }, CLAY, { ink: INK, line: 3.5, size: 12 });
        if (p.button) {
          blob(c, oval(x + reach, -31, 9, 9), "#d95e58", { ink: INK, line: 3.5, size: 9 });
          soft(c, x + reach - 3, -34, 2.5, 2, "#fff");
        }
      },
    },
    ...eyeParts({ rx: HEAD.rx, rz: HEAD.rz, y: -61, phi: 0.45, ew: 10.5, eh: 13, pupil: 7.8, skin: MUSTARD, brow: BROWN, line: 3.5, browGap: 4, skull: HEAD }),
    markPart({ x: 50, y: -88, scale: 0.45 }),
  ],
  poses: [
    { label: "Nghiêng đầu", face: "confused", pose: { tilt: 0.45, crest: 0.6 } },
    { label: "Bay", face: "happy", yaw: 0.7, pose: { hands: [[-74, -84, 0], [74, -84, 0]], feet: [[-10, -12, -10], [10, -12, -10]], lift: 34, lean: 0.2, crest: -0.5 } },
    { label: "Bắt chước", face: "smug", pose: { hands: [[-20, -30, 42], [46, -68, 20]], crest: 0.4 } },
    { label: "Gắp nút sáng", face: "surprised", yaw: 0.85, pose: { button: true, tilt: 0.12, lean: 0.2 } },
    { label: "Phấn khích", face: "happy", pose: { hands: [[-58, -82, 0], [58, -82, 0]], sy: 1.12, sx: 0.92, lift: 14, crest: 1 } },
  ],
};
