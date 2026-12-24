// Parallax garden. Painted well beyond 1920x1080 so pans and portrait crops never show gaps.
import { ellipse, path, INK } from "../../engine/draw.js";
import { rand, TAU } from "../../engine/math.js";
import { GROUND } from "../../engine/stage.js";

const L = -1600, R = 3600, TOP = -1800, BOTTOM = 2600;

function cloud(c, x, y, s) {
  c.beginPath();
  for (const [dx, dy, r] of [[0, 0, 60], [65, -28, 74], [140, -4, 58], [70, 14, 66]]) {
    c.moveTo(x + (dx + r) * s, y + dy * s);
    c.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
  }
  c.fillStyle = "#ffffff"; c.fill();
}

export function drawGarden(g, t) {
  g.layer(0.1, (c) => {
    const sky = c.createLinearGradient(0, -200, 0, GROUND);
    sky.addColorStop(0, "#6ec6f5"); sky.addColorStop(1, "#d4f1ff");
    c.fillStyle = sky; c.fillRect(L, TOP, R - L, BOTTOM - TOP);
    ellipse(c, 260, 170, 130, 130, "rgba(255,240,150,0.35)", { stroke: null });
    ellipse(c, 260, 170, 82, 82, "#ffe66d", { stroke: null });
  });
  g.layer(0.25, (c) => {
    for (let i = 0; i < 7; i++) cloud(c, -700 + i * 480 + t * 14, 90 + rand(i) * 190 - (i % 2) * 40, 0.7 + rand(i + 5) * 0.5);
  });
  g.layer(0.45, (c) => {
    for (let i = 0; i < 9; i++) ellipse(c, -900 + i * 500, GROUND + 40, 390, 230 + rand(i) * 120, i % 2 ? "#9bd37a" : "#b4e08f", { stroke: null });
  });
  g.layer(0.75, (c) => {
    c.lineWidth = 6; c.strokeStyle = INK;
    c.fillStyle = "#e0a96d";
    for (const y of [745, 810]) { c.fillRect(L, y, R - L, 24); c.strokeRect(L, y, R - L, 24); }
    for (let x = L; x < R; x += 120) {
      c.fillStyle = "#f2c288";
      c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x, 720); c.lineTo(x + 30, 690); c.lineTo(x + 60, 720); c.lineTo(x + 60, GROUND); c.closePath(); c.fill(); c.stroke();
    }
  });
  g.layer(1, (c) => {
    c.fillStyle = "#6fbf55"; c.fillRect(L, GROUND - 25, R - L, BOTTOM - GROUND);
    path(c, [[L, GROUND - 25], [R, GROUND - 25]], INK, 8);
    c.fillStyle = "#62ad4a"; c.fillRect(L, GROUND + 90, R - L, BOTTOM - GROUND);
    for (let i = 0; i < 70; i++) {
      const x = -1000 + i * 62 + rand(i) * 40, y = GROUND + 20 + rand(i + 1) * 170, sway = Math.sin(t * 2 + i) * 5;
      path(c, [[x - 12, y - 18], [x, y], [x + sway, y - 26]], "#3f8f3a", 6);
      path(c, [[x, y], [x + 14, y - 16]], "#3f8f3a", 6);
      if (i % 7 === 0) ellipse(c, x + sway, y - 30, 11, 11, i % 2 ? "#ff8fab" : "#fff3b0", { width: 4 });
    }
  });
}

export const APPLE_HOME = [1090, 355];

// `shake` in [0,1] sways the canopy.
export function drawTree(g, t, shake = 0) {
  const c = g.c, s = Math.sin(t * 42) * 16 * shake + Math.sin(t * 1.4) * 3;
  c.lineWidth = 8; c.strokeStyle = INK; c.fillStyle = "#9b6a43";
  c.beginPath();
  c.moveTo(1300, GROUND); c.quadraticCurveTo(1350, 640, 1320 + s, 330);
  c.lineTo(1430 + s, 330); c.quadraticCurveTo(1400, 640, 1465, GROUND); c.closePath(); c.fill(); c.stroke();
  path(c, [[1352 + s, 410], [1200 + s, 312], [1055 + s, 296]], INK, 40);
  path(c, [[1352 + s, 410], [1200 + s, 312], [1055 + s, 296]], "#9b6a43", 26);
  const puffs = [[1220, 180, 150], [1390, 120, 180], [1560, 230, 160], [1400, 280, 150], [1130, 220, 100], [1280, 60, 130]];
  for (const [x, y, r] of puffs) ellipse(c, x + s, y, r + 8, r * 0.82 + 8, INK, { stroke: null });
  for (const [x, y, r] of puffs) ellipse(c, x + s, y, r, r * 0.82, "#4f9e45", { stroke: null });
  for (const [x, y, r] of puffs) ellipse(c, x + s - r * 0.2, y - r * 0.2, r * 0.6, r * 0.45, "#66b756", { stroke: null });
}
