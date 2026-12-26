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
export function garland(c, y, t, from = -900, to = 2900, air) {
  const colors = ["#e5675c", "#f3c969", "#5aa99b", "#c9a8ec", "#f59ab0"];
  for (let x = from, i = 0; x < to; x += 420) {
    line(c, [[x, y], [x + 210, y + 46], [x + 420, y]], EDGE, 3);
    for (let k = 1; k < 6; k++, i++) {
      const u = k / 6, px = x + 420 * u, py = y + 92 * u * (1 - u);
      const sway = air ? 16 * air(t, px) + 2 * Math.sin(t * 4 + i) : Math.sin(t * 1.6 + i) * 4;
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
export function chestnutTree(c, x, floorY, s, t = 0, air) {
  c.save();
  c.translate(x, floorY);
  c.scale(s, s);
  shape(c, (g) => { g.moveTo(-60, 0); g.quadraticCurveTo(-26, -140, -34, -330); g.lineTo(36, -330); g.quadraticCurveTo(28, -140, 66, 0); g.closePath(); }, WOOD_DARK, { line: 5, size: 90 });
  line(c, [[0, -250], [70, -330], [120, -350]], WOOD_DARK, 26);
  const sway = air ? 13 * air(t, x) + 1.5 * Math.sin(t * 2.7 + x) : Math.sin(t * 1.1) * 5;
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

export function flower(c, x, y, color, s = 1, t = 0, air) {
  const lean = air ? (9 * air(t, x) + 1.5 * Math.sin(t * 3.7 + x)) * s : Math.sin(t * 2 + x) * 3 * s;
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

// `under`: what shows if the wall, a farther layer, slides up from the edge of the floor.
export function wall(c, color, trim = CREAM, under) {
  if (under) fill(c, -1400, HORIZON, 4800, 80, under);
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

// --- Light and depth for scenes with a `look` (looks.js) -------------------------------

// A far wood between the hills and the lawn, paler than anything near.
export function treeLine(c, baseY, color, seed = 3) {
  c.fillStyle = color;
  c.beginPath();
  for (let x = -1400, i = 0; x < 3400; x += 74, i++) {
    const r = 46 + rand(seed + i) * 34;
    c.moveTo(x + r, baseY - r * 0.4); c.arc(x, baseY - r * 0.4, r, 0, TAU);
  }
  c.rect(-1400, baseY - 20, 4800, 60);
  c.fill();
}

// Lawn in three tones: lit strips and shaded hollows, larger toward the viewer.
export function lawn(c, floorY, [base, lit, shaded]) {
  fill(c, -1400, floorY, 4800, 1100, base);
  for (let i = 0; i < 26; i++) {
    const near = (i % 9) / 9, y = floorY + 24 + near * near * 420, x = -1200 + rand(i + 71) * 4400, w = 150 + rand(i + 5) * 260 + near * 160;
    c.fillStyle = i % 2 ? lit : shaded; c.globalAlpha = i % 2 ? 0.55 : 0.4;
    c.beginPath(); c.ellipse(x, y, w, 9 + near * 26, 0, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
  line(c, [[-1400, floorY], [3400, floorY]], shaded, 5);
  for (let i = 0; i < 90; i++) {
    const x = -900 + rand(i + 3) * 3700, y = floorY + 26 + rand(i + 41) * 420, s = 0.8 + (y - floorY) / 420;
    line(c, [[x - 9 * s, y - 12 * s], [x, y], [x + 4 * s, y - 18 * s], [x + 5 * s, y - 2]], i % 3 ? shaded : lit, 3.5 * s);
  }
}

// Shade of foliage overhead, moving a little with the wind.
export function dapple(c, x, y, w, h, strength, t, air) {
  if (!strength) return;
  c.save(); c.fillStyle = `rgba(38,84,72,${strength})`; c.beginPath();
  for (let i = 0; i < 16; i++) {
    const px = x + rand(i + 91) * w + (air ? 26 * air(t, x) + 4 * Math.sin(t * 2.1 + i) : 9 * Math.sin(t * 0.9 + i)), py = y + rand(i + 17) * h, r = 34 + rand(i + 29) * 60;
    c.moveTo(px + r, py); c.ellipse(px, py, r, r * 0.26, 0, 0, TAU);
  }
  c.fill(); c.restore();
}

// Broad soft sunbeams from the upper left, breathing slowly.
export function sunbeams(c, strength, t, x = -200, y = -500, reach = 1700) {
  if (!strength) return;
  c.save();
  for (let i = 0; i < 4; i++) {
    const left = x + i * 330 + 14 * Math.sin(t * 0.35 + i * 1.7), wide = 90 + rand(i + 2) * 110;
    const beam = c.createLinearGradient(left, y, left + reach * 0.4, y + reach);
    beam.addColorStop(0, `rgba(255,246,205,${0.34 * strength * (0.8 + 0.2 * Math.sin(t * 0.5 + i))})`); beam.addColorStop(1, "rgba(255,246,205,0)");
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(left, y); c.lineTo(left + wide, y); c.lineTo(left + reach * 0.42 + wide * 2, y + reach); c.lineTo(left + reach * 0.42, y + reach); c.closePath(); c.fill();
  }
  c.restore();
}

// Sunlight through a window, lying across the floor: panes with the shadow of the bars.
export function windowLight(c, x, y, strength) {
  if (!strength) return;
  c.save(); c.fillStyle = `rgba(255,243,190,${0.42 * strength})`;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const at = (u, v) => [x + u * 250 + v * 190, y + v * 150];
    const u = i * 0.52, v = j * 0.52, corners = [at(u, v), at(u + 0.46, v), at(u + 0.46, v + 0.46), at(u, v + 0.46)];
    c.beginPath(); corners.forEach((p, n) => (n ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill();
  }
  c.restore();
}

// Air between here and the hills: everything behind it pales toward the horizon.
export function haze(c, color, strength, top = 420, bottom = 830) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(0.75, `rgba(${color},${strength})`); g.addColorStop(1, `rgba(${color},${strength * 0.8})`);
  fill(c, -1800, top, 5600, bottom - top + 40, g); // the lawn covers the rest
}

// A curtain on each side of a window at (x, y), its hem moved by the air coming in.
export function curtains(c, x, y, w, h, t, air, color = "#f7e7c6", stripe = "#e9cfa0") {
  line(c, [[x - 46, y - 22], [x + w + 46, y - 22]], WOOD_DARK, 12);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x - 34 : x + w + 34, wide = w * 0.27, puff = side * -10 * (air ? air(t, edge) : 0.2) - 4 * Math.sin(t * 1.4 + side), hem = y + h + 44;
    shape(c, (g) => { g.moveTo(edge, y - 20); g.lineTo(edge - side * wide, y - 20); g.quadraticCurveTo(edge - side * wide * 0.7, y + h * 0.5, edge - side * wide * 0.62 + puff, hem); g.quadraticCurveTo(edge - side * wide * 0.3 + puff, hem + 12, edge + puff * 0.4, hem); g.closePath(); }, color, { size: 60 });
    for (const u of [0.3, 0.6]) line(c, [[edge - side * wide * u, y - 14], [edge - side * wide * u * 0.85, y + h * 0.5], [edge - side * wide * u * 0.66 + puff * 0.8, hem - 6]], stripe, 5);
  }
}

// Blades of grass right in front of the lens, bending with the wind.
export function tufts(c, y, t, air, { from = -1100, to = 3000, step = 92, colors = ["#7fbf62", "#68a852", "#96cf74"] } = {}) {
  for (let x = from, i = 0; x < to; x += step, i++) {
    const at = x + rand(i + 13) * step, tall = 70 + rand(i + 29) * 80, lean = air ? 34 * air(t, at) : 8;
    c.fillStyle = colors[i % colors.length]; c.beginPath();
    for (let b = -2; b <= 2; b++) {
      const bx = at + b * 13, tip = bx + b * 12 + lean * (0.7 + rand(i * 5 + b + 9) * 0.5), up = tall * (1 - Math.abs(b) * 0.16);
      c.moveTo(bx - 9, y); c.quadraticCurveTo(bx, y - up * 0.6, tip, y - up); c.quadraticCurveTo(bx + 11, y - up * 0.5, bx + 9, y); c.closePath();
    }
    c.fill();
  }
}

// Leaves coming off the trees and carried by the wind; each falls again and again on a path of
// its own, so any moment can be drawn alone.
export function driftingLeaves(c, t, air, { count = 7, x = -300, w = 2500, top = 120, floor = 905, colors = ["#8dbb6c", "#c7b158", "#e2a14a"] } = {}) {
  for (let i = 0; i < count; i++) {
    const life = 5 + rand(i + 3) * 3, turn = t / life + rand(i + 17), n = Math.floor(turn), p = turn - n, seed = i * 31 + n * 7;
    const sway = Math.sin(p * 11 + i), px = x + rand(seed) * w + p * 340 * (air ? 0.6 + air(t, 960) * 0.5 : 0.6) + 46 * sway, py = top + (floor - top + rand(seed + 5) * 60) * Math.min(1, p * 1.12), landed = p * 1.12 >= 1;
    c.save(); c.globalAlpha = clamp01((1 - p) * 9) * clamp01(p * 9); c.translate(px, py); c.rotate(landed ? 0.2 : sway * 0.9 + i); c.scale(1, landed ? 0.45 : 0.55 + 0.45 * Math.abs(Math.cos(p * 9 + i)));
    shape(c, (g) => { g.moveTo(15, 0); g.quadraticCurveTo(2, -11, -10, -7); g.quadraticCurveTo(-16, 0, -10, 7); g.quadraticCurveTo(2, 11, 15, 0); g.closePath(); }, colors[i % colors.length], { line: 2.5, shade: false });
    c.restore();
  }
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Two small butterflies on their rounds over the flowers.
export function butterflies(c, t, spots, colors = ["#f7c948", "#f4a6c0"]) {
  spots.forEach(([x, y, r], i) => {
    const a = t * 0.55 + i * 2.4, px = x + Math.cos(a) * r + 14 * Math.sin(t * 2.3 + i), py = y + Math.sin(a * 2) * r * 0.3 + 9 * Math.sin(t * 3.1 + i), beat = 0.25 + 0.75 * Math.abs(Math.sin(t * 9 + i));
    c.save(); c.translate(px, py); c.rotate(0.25 * Math.sin(a));
    for (const side of [-1, 1]) { c.save(); c.scale(side * beat, 1); disc(c, 11, -6, 11, 9, colors[i % colors.length], { line: 2.5, shade: false }); disc(c, 8, 7, 7, 7, colors[i % colors.length], { line: 2.5, shade: false }); c.restore(); }
    line(c, [[0, -9], [0, 10]], EDGE, 5);
    c.restore();
  });
}

// Specks drifting in the light: pollen outdoors, dust in a sunbeam indoors.
export function motes(c, t, { x = -100, y = 80, w = 2100, h = 760, count = 26, alpha = 0.7 } = {}) {
  c.save(); c.fillStyle = "#fffbe2";
  for (let i = 0; i < count; i++) {
    const px = x + ((rand(i + 3) * w + t * (9 + rand(i) * 16)) % w), py = y + rand(i + 51) * h + 16 * Math.sin(t * 0.7 + i * 2.3);
    c.globalAlpha = alpha * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i)));
    c.beginPath(); c.arc(px, py, 2 + rand(i + 8) * 3, 0, TAU); c.fill();
  }
  c.restore();
}
