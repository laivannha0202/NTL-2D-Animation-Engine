// Cleaning, garden and repair props. (x, y) is where the object rests.
import { TAU, rand } from "../../engine/math.js";
import { box, disc, line, shape, EDGE, WOOD, WOOD_DARK, WOOD_LIGHT, CREAM, TEAL, CORAL, LEAF, LEAF_DARK } from "../environments/kit.js";

export function broom(c, x, y, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  line(c, [[0, -60], [0, -300]], EDGE, 18); line(c, [[0, -60], [0, -300]], WOOD, 10);
  shape(c, (g) => { g.moveTo(-18, -72); g.lineTo(18, -72); g.lineTo(46, 0); g.lineTo(-46, 0); g.closePath(); }, "#e8c36a", { size: 50 });
  for (const dx of [-24, -8, 8, 24]) line(c, [[dx * 0.5, -52], [dx, -6]], "#c49a45", 4);
  box(c, -22, -80, 44, 20, CORAL, { r: 8 });
  c.restore();
}

export function bucket(c, x, y) {
  c.beginPath(); c.ellipse(x, y - 84, 44, 40, 0, Math.PI, TAU); c.lineWidth = 6; c.strokeStyle = EDGE; c.stroke();
  shape(c, (g) => { g.moveTo(x - 50, y - 88); g.lineTo(x + 50, y - 88); g.lineTo(x + 36, y); g.lineTo(x - 36, y); g.closePath(); }, TEAL, { size: 80 });
  disc(c, x, y - 88, 50, 13, "#9fdcf5");
}

export function wateringCan(c, x, y, { pour = 0, t = 0, dir = 1 } = {}) {
  c.save(); c.translate(x, y); c.scale(dir, 1); c.rotate(pour * 0.45);
  line(c, [[24, -46], [86, -84]], EDGE, 22); line(c, [[24, -46], [86, -84]], "#8fc6b8", 14);
  disc(c, 90, -87, 13, 20, "#8fc6b8");
  c.beginPath(); c.ellipse(-14, -74, 40, 34, 0, Math.PI, TAU); c.lineWidth = 12; c.strokeStyle = EDGE; c.stroke();
  box(c, -52, -76, 92, 72, "#8fc6b8", { r: 22 });
  if (pour > 0.5) {
    for (let i = 0; i < 14; i++) {
      const d = (t * 1.8 + i / 14) % 1;
      disc(c, 96 + d * 70 + rand(i) * 18, -84 + d * d * 150 + rand(i + 5) * 14, 5, 8, "#8fd3f4", { line: 2, shade: false });
    }
  }
  c.restore();
}

export function flowerPot(c, x, y, s = 1) {
  shape(c, (g) => { g.moveTo(x - 38 * s, y - 56 * s); g.lineTo(x + 38 * s, y - 56 * s); g.lineTo(x + 28 * s, y); g.lineTo(x - 28 * s, y); g.closePath(); }, CORAL, { size: 50 * s });
  box(c, x - 44 * s, y - 68 * s, 88 * s, 18 * s, "#ef9d80", { r: 7 * s });
}

export function toolbox(c, x, y, open = 0) {
  if (open > 0) box(c, x - 76, y - 80 - 46 * open, 152, 26, "#cf5a50", { r: 9 });
  c.beginPath(); c.ellipse(x, y - 78, 34, 30, 0, Math.PI, TAU); c.lineWidth = 11; c.strokeStyle = EDGE; c.stroke();
  box(c, x - 80, y - 80, 160, 80, "#e5675c", { r: 14 });
  line(c, [[x - 80, y - 52], [x + 80, y - 52]]);
  box(c, x - 16, y - 62, 32, 22, "#f3c969", { r: 6 });
}

export function wrench(c, x, y, rot = 0, s = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  line(c, [[0, 0], [0, -68]], EDGE, 20); line(c, [[0, 0], [0, -68]], "#b7c0c9", 12);
  c.beginPath(); c.arc(0, -82, 20, -1.15, Math.PI + 1.15); c.lineWidth = 17; c.strokeStyle = EDGE; c.stroke(); c.lineWidth = 9; c.strokeStyle = "#b7c0c9"; c.stroke();
  c.restore();
}

export function screwdriver(c, x, y, rot = 0, s = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  line(c, [[0, -30], [0, -86]], EDGE, 12); line(c, [[0, -30], [0, -86]], "#b7c0c9", 6);
  box(c, -13, -38, 26, 46, CORAL, { r: 10 });
  c.restore();
}

export function bench(c, x, floorY = 880) {
  for (const dx of [-150, 130]) box(c, x + dx, floorY - 100, 22, 100, WOOD_DARK, { r: 7 });
  for (const dy of [-196, -160]) box(c, x - 185, floorY + dy, 370, 28, WOOD, { r: 11 });
  box(c, x - 195, floorY - 112, 390, 32, WOOD_LIGHT, { r: 13 });
}

export function fence(c, from, to, floorY, height = 130) {
  line(c, [[from, floorY - height * 0.68], [to, floorY - height * 0.68]], WOOD_DARK, 16);
  line(c, [[from, floorY - height * 0.28], [to, floorY - height * 0.28]], WOOD_DARK, 16);
  for (let x = from; x < to; x += 74) {
    shape(c, (g) => { g.moveTo(x, floorY); g.lineTo(x, floorY - height + 20); g.quadraticCurveTo(x + 22, floorY - height - 16, x + 44, floorY - height + 20); g.lineTo(x + 44, floorY); g.closePath(); }, CREAM, { size: 40 });
  }
}

export function bush(c, x, floorY, s = 1, shake = 0) {
  c.save(); c.translate(x + shake, floorY); c.scale(s, s);
  for (const [dx, dy, r] of [[-86, -46, 62], [86, -48, 60], [-34, -96, 76], [44, -92, 70], [0, -46, 80]]) disc(c, dx, dy, r, r * 0.86, LEAF_DARK);
  for (const [dx, dy] of [[-60, -84], [10, -122], [66, -70], [-10, -52]]) disc(c, dx, dy, 22, 16, LEAF, { line: 0 });
  c.restore();
}

export function sprinkler(c, x, y, t, on = true) {
  box(c, x - 30, y - 16, 60, 16, "#8d9aa6", { r: 7 });
  disc(c, x, y - 24, 13, 13, "#f3c969");
  if (!on) return;
  for (let i = 0; i < 24; i++) {
    const d = (t * 1.1 + i / 24) % 1, side = i % 2 ? 1 : -1;
    disc(c, x + side * d * (170 + rand(i) * 90), y - 30 - Math.sin(d * Math.PI) * (170 + rand(i + 3) * 60), 6, 9, "#8fd3f4", { line: 2, shade: false });
  }
}

export function hose(c, from, to, floorY) {
  line(c, [[from, floorY - 8], [from + (to - from) * 0.3, floorY + 40], [from + (to - from) * 0.7, floorY - 40], [to, floorY - 6]], EDGE, 22);
  line(c, [[from, floorY - 8], [from + (to - from) * 0.3, floorY + 40], [from + (to - from) * 0.7, floorY - 40], [to, floorY - 6]], LEAF_DARK, 14);
}

export function stonePath(c, x, floorY) {
  for (let i = 0; i < 6; i++) disc(c, x + Math.sin(i * 2.3) * 40 + i * 6, floorY + 14 + i * i * 14 + i * 14, 60 + i * 13, 14 + i * 4, "#d8cdbd");
}

export function gear(c, x, y, r, angle, color = "#d9ac43") {
  c.save(); c.translate(x, y); c.rotate(angle);
  shape(c, (g) => {
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, k = i % 4 < 2 ? r : r * 0.78; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    g.closePath();
  }, color, { size: r });
  disc(c, 0, 0, r * 0.3, r * 0.3, CREAM);
  c.restore();
}
