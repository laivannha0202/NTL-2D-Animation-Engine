// Cartoon effects. All take screen-world coordinates and the scene time.
import { TAU, rand, clamp, ease } from "../../engine/math.js";
import { disc, line, box, EDGE } from "../environments/kit.js";

function star(c, x, y, r, color = "#fff3a6") {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, rr = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = color; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#e0a63a"; c.stroke();
}

export function sparkles(c, x, y, t, spread = 120, count = 7) {
  for (let i = 0; i < count; i++) {
    const p = (t * 1.3 + i / count) % 1;
    const a = rand(i + 3) * TAU, d = spread * (0.4 + 0.6 * rand(i + 9));
    star(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 17 * Math.sin(p * Math.PI));
  }
}

// The idea: a bulb pops up (no words needed).
export function bulb(c, x, y, t, t0) {
  if (t < t0) return;
  const k = ease.outBack(clamp((t - t0) / 0.3));
  c.save(); c.translate(x, y); c.scale(k, k);
  for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI, r = 46 + 5 * Math.sin(t * 14); line(c, [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * (r + 18), Math.sin(a) * (r + 18)]], "#e0a63a", 7); }
  disc(c, 0, 0, 30, 32, "#ffe066");
  box(c, -15, 26, 30, 24, "#b7c0c9", { r: 6 });
  c.restore();
}

// Short burst of drops, feathers or leaves flying from a point.
export function burst(c, x, y, t, t0, { color = "#8fd3f4", count = 16, speed = 360, gravity = 620, rx = 7, ry = 11, life = 0.9 } = {}) {
  const d = t - t0;
  if (d < 0 || d > life) return;
  c.globalAlpha = clamp((life - d) / 0.3);
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * (0.1 + 0.8 * rand(i + 1)), v = speed * (0.45 + 0.55 * rand(i + 7));
    disc(c, x + Math.cos(a) * v * d, y + Math.sin(a) * v * d + gravity * d * d, rx, ry, color, { line: 2.5, shade: false });
  }
  c.globalAlpha = 1;
}

// A stack of books that flies apart when bumped at t0.
export function books(c, x, floorY, t, t0 = Infinity) {
  const colors = ["#9b83c9", "#5aa99b", "#e58a6d", "#f3c969", "#8dbb6c"];
  for (let i = 0; i < 5; i++) {
    const d = clamp(t - t0, 0, 0.7);
    const vx = (rand(i + 2) - 0.45) * 520, vy = -240 - rand(i + 5) * 260;
    const px = x + vx * d, py = Math.min(floorY - 12 - (d ? 0 : i * 24), floorY - 12 - i * 24 + vy * d + 900 * d * d);
    c.save(); c.translate(px, py); c.rotate(d ? (rand(i) - 0.5) * 9 * d : 0);
    box(c, -46, -12, 92, 24, colors[i], { r: 5 });
    line(c, [[-28, -12], [-28, 12]], EDGE, 3);
    c.restore();
  }
}

export function juiceBottle(c, x, y, tilt = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt);
  box(c, -26, -92, 52, 92, "#ffd27a", { r: 16 });
  box(c, -12, -114, 24, 24, "#ffd27a", { r: 6 });
  box(c, -15, -122, 30, 12, "#5aa99b", { r: 4 });
  disc(c, 0, -46, 16, 16, "#e58a6d");
  c.restore();
}

// A soap-film bubble blown in deep sleep, centred on (x, y).
export function sleepBubble(c, x, y, r, t = 0) {
  if (r < 1) return;
  const wobble = 0.025 * Math.sin(t * 5), rx = r * (1 + wobble), ry = r * (1 - wobble);
  c.save(); c.translate(x, y);
  const film = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.05);
  film.addColorStop(0, "rgba(255,255,255,0.12)"); film.addColorStop(0.7, "rgba(150,215,240,0.22)"); film.addColorStop(1, "rgba(200,160,235,0.6)");
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fillStyle = film; c.fill();
  c.lineWidth = Math.min(6, 2 + r * 0.05); c.strokeStyle = "#5f7fa8"; c.stroke();
  c.lineCap = "round"; c.lineWidth = Math.max(2, r * 0.09); c.strokeStyle = "rgba(255,255,255,0.95)";
  c.beginPath(); c.ellipse(0, 0, rx * 0.74, ry * 0.74, 0, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  c.lineWidth = Math.max(1.5, r * 0.05); c.beginPath(); c.ellipse(0, 0, rx * 0.76, ry * 0.76, 0, 0.25, 0.7); c.stroke();
  c.restore();
}
