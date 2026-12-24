// Shared drawing vocabulary for the Chestnut Valley sets. Scenery uses a thinner, softer
// outline than the characters so they always read on top.
import { blob, oval, stroke } from "../../engine/rig.js";
import { rand, TAU } from "../../engine/math.js";

export const EDGE = "#7a5560";
export const WOOD = "#c9925f", WOOD_DARK = "#a8754a", WOOD_LIGHT = "#e2b684", CREAM = "#f8ecd2", MINT = "#bfe0d4", TEAL = "#5aa99b", CORAL = "#e58a6d", LEAF = "#8dbb6c", LEAF_DARK = "#6b9c58";
// Floor meets wall here; characters stand a little in front of it, at y = 880.
export const HORIZON = 790;

export const shape = (c, trace, fill, { line = 4, size = 60, shade = true, edge = EDGE } = {}) => blob(c, trace, fill, { line, ink: edge, size, shade });
export const box = (c, x, y, w, h, fill, { r = 10, ...options } = {}) => shape(c, (g) => g.roundRect(x, y, w, h, r), fill, { size: Math.min(w, h), ...options });
export const disc = (c, x, y, rx, ry, fill, options) => shape(c, oval(x, y, rx, ry), fill, { size: Math.min(rx, ry) * 2, ...options });
export const line = (c, points, color = EDGE, width = 4) => stroke(c, points, color, width);
export const fill = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };

export function sky(c, top = "#a9dcf2", bottom = "#fdf0d4") {
  const g = c.createLinearGradient(0, -300, 0, 820);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  fill(c, -1400, -900, 4800, 2800, g);
}

// Bunting strung between posts: fills the tall upper area of portrait framing.
export function garland(c, y, t, from = -900, to = 2900) {
  const colors = ["#e5675c", "#f3c969", "#5aa99b", "#c9a8ec", "#f59ab0"];
  for (let x = from, i = 0; x < to; x += 420) {
    line(c, [[x, y], [x + 210, y + 46], [x + 420, y]], EDGE, 3);
    for (let k = 1; k < 6; k++, i++) {
      const u = k / 6, px = x + 420 * u, py = y + 92 * u * (1 - u);
      const sway = Math.sin(t * 1.6 + i) * 4;
      c.beginPath(); c.moveTo(px - 22, py); c.lineTo(px + 22, py); c.lineTo(px + sway, py + 46); c.closePath();
      c.fillStyle = colors[i % colors.length]; c.fill(); c.lineWidth = 3; c.strokeStyle = EDGE; c.stroke();
    }
  }
}

export function cloud(c, x, y, s) {
  c.fillStyle = "rgba(255,255,255,0.9)";
  c.beginPath();
  for (const [dx, dy, r] of [[-60, 8, 38], [-15, -14, 52], [38, -4, 42], [76, 12, 28]]) { c.moveTo(x + dx * s + r * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
  c.fill();
}

export function hills(c, baseY, color, seed, height = 120) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-1400, baseY + 900);
  c.lineTo(-1400, baseY);
  for (let x = -1400; x < 3400; x += 420) c.quadraticCurveTo(x + 210, baseY - height * (0.5 + rand(seed + x)), x + 420, baseY);
  c.lineTo(3400, baseY + 900);
  c.fill();
}

// Chestnut tree: the valley's landmark. Spiky husks among round leaf clumps.
export function chestnutTree(c, x, floorY, s, t = 0) {
  c.save();
  c.translate(x, floorY);
  c.scale(s, s);
  shape(c, (g) => { g.moveTo(-60, 0); g.quadraticCurveTo(-26, -140, -34, -330); g.lineTo(36, -330); g.quadraticCurveTo(28, -140, 66, 0); g.closePath(); }, WOOD_DARK, { line: 5, size: 90 });
  line(c, [[0, -250], [70, -330], [120, -350]], WOOD_DARK, 26);
  const sway = Math.sin(t * 1.1) * 5;
  for (const [dx, dy, r] of [[-170, -390, 120], [170, -400, 125], [-70, -500, 140], [90, -510, 130], [5, -390, 140]]) {
    disc(c, dx + sway * (dy / -500), dy, r, r * 0.88, LEAF_DARK, { line: 5 });
    disc(c, dx - 18 + sway, dy - 20, r * 0.66, r * 0.55, LEAF, { line: 0 });
  }
  for (const [dx, dy] of [[-200, -370], [-40, -470], [110, -390], [180, -460], [-110, -330]]) {
    c.fillStyle = "#c7b158";
    c.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 19 : 28; c.lineTo(dx + sway + Math.cos(a) * r, dy + Math.sin(a) * r); }
    c.closePath(); c.fill(); c.lineWidth = 3; c.strokeStyle = EDGE; c.stroke();
    disc(c, dx + sway, dy + 3, 11, 10, "#8a5134", { line: 2.5 });
  }
  c.restore();
}

export function grass(c, floorY, color = "#a9cf7d") {
  fill(c, -1400, floorY, 4800, 1100, color);
  line(c, [[-1400, floorY], [3400, floorY]], LEAF_DARK, 5);
  for (let i = 0; i < 70; i++) {
    const x = -900 + rand(i + 3) * 3700, y = floorY + 30 + rand(i + 41) * 420;
    line(c, [[x - 9, y - 12], [x, y], [x + 3, y - 18]], LEAF_DARK, 3.5);
  }
}

export function flower(c, x, y, color, s = 1, t = 0) {
  const lean = Math.sin(t * 2 + x) * 3 * s;
  line(c, [[x, y], [x + lean, y - 34 * s]], LEAF_DARK, 5 * s);
  for (let i = 0; i < 5; i++) disc(c, x + lean + Math.cos((i / 5) * TAU) * 10 * s, y - 40 * s + Math.sin((i / 5) * TAU) * 10 * s, 8 * s, 8 * s, color, { line: 2.5, shade: false });
  disc(c, x + lean, y - 40 * s, 6 * s, 6 * s, "#f6d36b", { line: 2, shade: false });
}

// Indoor floor: planks running to the viewer.
export function planks(c, color = "#d9a873", dark = "#bd8a58") {
  fill(c, -1400, HORIZON, 4800, 1100, color);
  for (const y of [HORIZON + 62, HORIZON + 150, HORIZON + 270, HORIZON + 440]) line(c, [[-1400, y], [3400, y]], dark, 3);
  for (let i = 0; i < 60; i++) {
    const x = -1100 + rand(i + 7) * 4100, row = i % 4;
    const [y0, y1] = [[HORIZON, HORIZON + 62], [HORIZON + 62, HORIZON + 150], [HORIZON + 150, HORIZON + 270], [HORIZON + 270, HORIZON + 440]][row];
    line(c, [[x, y0], [x - 6, y1]], dark, 3);
  }
}

export function wall(c, color, trim = CREAM) {
  fill(c, -1400, -900, 4800, HORIZON + 900, color);
  fill(c, -1400, HORIZON - 26, 4800, 26, trim);
  line(c, [[-1400, HORIZON - 26], [3400, HORIZON - 26]]);
  line(c, [[-1400, HORIZON], [3400, HORIZON]]);
}

// A window onto the yard: sky, hill and a swaying tree.
export function windowFrame(c, x, y, w, h, t, round = false) {
  const trace = (g) => (round ? g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU) : g.roundRect(x, y, w, h, 18));
  c.save();
  c.beginPath(); trace(c); c.clip();
  fill(c, x, y, w, h, "#bfe6f5");
  cloud(c, x + w * 0.35 + Math.sin(t * 0.2) * 20, y + h * 0.28, 0.55);
  disc(c, x + w * 0.3, y + h * 1.05, w * 0.6, h * 0.4, "#a9cf7d", { line: 3 });
  disc(c, x + w * 0.78 + Math.sin(t * 1.3) * 3, y + h * 0.58, w * 0.18, w * 0.17, LEAF_DARK, { line: 3 });
  c.restore();
  c.beginPath(); trace(c); c.lineWidth = 16; c.strokeStyle = CREAM; c.stroke();
  c.beginPath(); trace(c); c.lineWidth = 4; c.strokeStyle = EDGE; c.stroke();
  line(c, [[x + w / 2, y], [x + w / 2, y + h]], CREAM, 9);
  line(c, [[x, y + h / 2], [x + w, y + h / 2]], CREAM, 9);
}
