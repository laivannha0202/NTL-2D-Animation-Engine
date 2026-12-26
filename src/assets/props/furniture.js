// Reusable furniture and appliances. (x, floorY) is the middle of the base.
import { TAU, rand } from "../../engine/math.js";
import { box, disc, line, shape, EDGE, WOOD, WOOD_DARK, WOOD_LIGHT, CREAM, MINT, TEAL, CORAL, LEAF_DARK } from "../environments/kit.js";

export function table(c, x, topY, width, floorY = 880, { cloth } = {}) {
  const left = x - width / 2;
  for (const lx of [left + 34, left + width - 60]) box(c, lx, topY + 20, 26, floorY - topY - 20, WOOD_DARK, { r: 8 });
  box(c, left, topY, width, 34, WOOD_LIGHT, { r: 14 });
  if (!cloth) return;
  shape(c, (g) => {
    g.moveTo(left - 8, topY - 4);
    g.lineTo(left + width + 8, topY - 4);
    g.lineTo(left + width + 16, topY + 70);
    for (let i = 0; i < 8; i++) {
      const step = (width + 32) / 8, from = left + width + 16 - step * i;
      g.quadraticCurveTo(from - step / 2, topY + 104, from - step, topY + 70);
    }
    g.closePath();
  }, cloth, { size: 80 });
}

export function chair(c, x, floorY = 880, s = 1, flip = 1) {
  c.save(); c.translate(x, floorY); c.scale(s * flip, s);
  box(c, -52, -250, 18, 250, WOOD_DARK, { r: 7 });
  box(c, 44, -116, 18, 116, WOOD_DARK, { r: 7 });
  box(c, -56, -256, 30, 84, WOOD, { r: 14 });
  box(c, -58, -136, 130, 28, WOOD_LIGHT, { r: 12 });
  c.restore();
}

export function fridge(c, x, floorY = 880, open = 0) {
  box(c, x - 115, floorY - 560, 230, 560, MINT, { r: 40, size: 200 });
  line(c, [[x - 115, floorY - 370], [x + 115, floorY - 370]]);
  for (const [y, h] of [[floorY - 500, 80], [floorY - 340, 130]]) box(c, x + 66, y, 18, h, CREAM, { r: 9 });
  disc(c, x - 50, floorY - 470, 14, 14, CORAL);
  disc(c, x - 8, floorY - 436, 10, 10, "#f3c969");
  if (open > 0.02) box(c, x - 115 - 190 * open, floorY - 360, 190 * open, 350, "#dff1ea", { r: 14 });
}

// Built-in oven with a drop-down door; `glow` warms the window (the oven is never a flame).
export function oven(c, x, floorY = 880, open = 0, glow = 0) {
  box(c, x - 135, floorY - 290, 270, 290, "#e9e2d6", { r: 16, size: 200 });
  box(c, x - 110, floorY - 270, 220, 36, "#cfc6b6", { r: 9 });
  for (let i = 0; i < 3; i++) disc(c, x - 66 + i * 66, floorY - 252, 11, 11, CORAL);
  box(c, x - 104, floorY - 212, 208, 164, "#4f3f49", { r: 12 });
  if (open < 0.05) {
    box(c, x - 76, floorY - 188, 152, 100, glow > 0 ? `rgb(${120 + 130 * glow},${90 + 80 * glow},70)` : "#7d6a74", { r: 14 });
    line(c, [[x - 72, floorY - 204], [x + 72, floorY - 204]], "#f8ecd2", 9);
    return;
  }
  line(c, [[x - 92, floorY - 118], [x + 92, floorY - 118]], "#a89aa2", 6);
  box(c, x - 118, floorY - 52, 236, 22 + 74 * open, "#e9e2d6", { r: 10 });
  line(c, [[x - 70, floorY - 38 + 74 * open], [x + 70, floorY - 38 + 74 * open]], "#8d7f86", 10);
}

// Kitchen cabinet run with a countertop.
export function counter(c, x, width, floorY = 880, topY = 690) {
  box(c, x, topY + 22, width, floorY - topY - 22, CREAM, { r: 12, size: 160 });
  const doors = Math.max(1, Math.round(width / 150));
  for (let i = 0; i < doors; i++) {
    const w = width / doors;
    box(c, x + i * w + 14, topY + 48, w - 28, floorY - topY - 68, "#f1e0bd", { r: 14 });
    disc(c, x + i * w + w - 36, topY + 110, 8, 8, TEAL);
  }
  box(c, x - 14, topY, width + 28, 30, WOOD, { r: 13 });
}

// `sag` [x offset, px]: how far the seat gives under somebody sitting there.
export function sofa(c, x, floorY = 880, { sag } = {}) {
  box(c, x - 290, floorY - 300, 580, 200, "#d98a55", { r: 70, size: 160 });
  if (!sag?.[1]) box(c, x - 270, floorY - 160, 540, 100, "#e59a66", { r: 36 });
  else {
    const [at, deep] = sag, top = floorY - 160;
    shape(c, (g) => {
      g.moveTo(x - 270, top + 36); g.quadraticCurveTo(x - 270, top, x - 234, top);
      g.lineTo(x + at - 170, top); g.bezierCurveTo(x + at - 100, top, x + at - 90, top + deep, x + at, top + deep); g.bezierCurveTo(x + at + 90, top + deep, x + at + 100, top, x + at + 170, top);
      g.lineTo(x + 234, top); g.quadraticCurveTo(x + 270, top, x + 270, top + 36); g.lineTo(x + 270, top + 64); g.quadraticCurveTo(x + 270, top + 100, x + 234, top + 100); g.lineTo(x - 234, top + 100); g.quadraticCurveTo(x - 270, top + 100, x - 270, top + 64); g.closePath();
    }, "#e59a66", { size: 100 });
  }
  line(c, [[x, floorY - 160], [x, floorY - 70]]);
  for (const side of [-1, 1]) {
    box(c, x + side * 290 - 56, floorY - 210, 112, 170, "#cf7e4b", { r: 44 });
    box(c, x + side * 250 - 16, floorY - 46, 32, 46, WOOD_DARK, { r: 8 });
  }
  disc(c, x - 170, floorY - 190, 58, 46, "#f3c969");
}

export function bookshelf(c, x, floorY = 880) {
  box(c, x - 120, floorY - 470, 240, 470, WOOD, { r: 16, size: 200 });
  const colors = [CORAL, TEAL, "#f3c969", "#9b83c9", "#8dbb6c"];
  for (let row = 0; row < 3; row++) {
    const y = floorY - 450 + row * 150;
    box(c, x - 102, y, 204, 128, "#8f6343", { r: 8, shade: false });
    let bx = x - 94;
    for (let i = 0; bx < x + 70; i++) {
      const w = 20 + rand(row * 11 + i) * 14, h = 74 + rand(row * 7 + i) * 38;
      box(c, bx, y + 128 - h, w, h, colors[(row + i) % colors.length], { r: 4, line: 3 });
      bx += w + 3;
    }
  }
}

export function tv(c, x, floorY = 880) {
  table(c, x, floorY - 130, 260, floorY);
  box(c, x - 110, floorY - 290, 220, 160, "#5d4a57", { r: 26 });
  box(c, x - 90, floorY - 272, 180, 120, "#a9d3df", { r: 16 });
  line(c, [[x - 66, floorY - 250], [x - 40, floorY - 262], [x - 12, floorY - 262]], "#fff", 7);
}

export function clock(c, x, y, t) {
  disc(c, x, y, 62, 62, CREAM, { line: 6 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(c, [[x + Math.cos(a) * 46, y + Math.sin(a) * 46], [x + Math.cos(a) * 52, y + Math.sin(a) * 52]]); }
  line(c, [[x, y], [x + Math.cos(t * 0.5 - 1.6) * 38, y + Math.sin(t * 0.5 - 1.6) * 38]], EDGE, 5);
  line(c, [[x, y], [x + 22, y - 12]], EDGE, 7);
  disc(c, x, y, 7, 7, CORAL);
}

export function hangingLamp(c, x, y, t, air) {
  c.save(); c.translate(x, y - 330); c.rotate(Math.sin(t * 1.4) * 0.025 + (air ? 0.02 * air(t, x) : 0));
  line(c, [[0, -200], [0, 260]], EDGE, 6);
  shape(c, (g) => { g.moveTo(-90, 330); g.quadraticCurveTo(-80, 240, 0, 240); g.quadraticCurveTo(80, 240, 90, 330); g.closePath(); }, TEAL, { size: 90 });
  disc(c, 0, 336, 24, 18, "#fff0b8");
  c.restore();
}

export function potPlant(c, x, floorY, s = 1, t = 0, air) {
  c.save(); c.translate(x, floorY); c.scale(s, s);
  for (const [dx, dy, a] of [[-40, -150, -0.7], [44, -164, 0.6], [0, -196, 0], [-62, -108, -1.2], [66, -116, 1.1]]) {
    const sway = air ? 11 * air(t, x + dx) + Math.sin(t * 2.6 + dx) * 1.5 : Math.sin(t * 1.5 + dx) * 4;
    line(c, [[0, -70], [dx * 0.5, -110], [dx + sway, dy]], LEAF_DARK, 7);
    c.save(); c.translate(dx + sway, dy); c.rotate(a);
    disc(c, 0, -18, 26, 46, "#8dbb6c"); line(c, [[0, 16], [0, -52]], LEAF_DARK, 3);
    c.restore();
  }
  shape(c, (g) => { g.moveTo(-58, -82); g.lineTo(58, -82); g.lineTo(42, 0); g.lineTo(-42, 0); g.closePath(); }, CORAL, { size: 80 });
  box(c, -66, -96, 132, 24, "#ef9d80", { r: 9 });
  c.restore();
}

export function workbench(c, x, floorY = 880) {
  table(c, x, floorY - 210, 520, floorY);
  box(c, x - 240, floorY - 120, 480, 26, WOOD_DARK, { r: 9 });
}
