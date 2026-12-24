// Story props for S01E01. The cake's silhouette (two tiers, pink drip icing, one big
// strawberry) stays identical in every shot.
import { TAU } from "../../engine/math.js";
import { blob, oval, stroke } from "../../engine/rig.js";

const INK = "#4a3040";
const shape = (c, trace, fill, size = 50, line = 5) => blob(c, trace, fill, { line, ink: INK, size });
const rect = (c, x, y, w, h, r, fill, line) => shape(c, (g) => g.roundRect(x, y, w, h, r), fill, Math.min(w, h), line);
const dot = (c, x, y, rx, ry, fill, line = 4) => shape(c, oval(x, y, rx, ry), fill, Math.min(rx, ry) * 2, line);

function strawberry(c, x, y, s) {
  shape(c, (g) => { g.moveTo(x, y + 20 * s); g.bezierCurveTo(x - 30 * s, y + 2 * s, x - 24 * s, y - 26 * s, x, y - 18 * s); g.bezierCurveTo(x + 24 * s, y - 26 * s, x + 30 * s, y + 2 * s, x, y + 20 * s); }, "#e8555f", 30 * s, 4);
  for (const [dx, dy] of [[-9, -6], [8, -3], [-2, 7]]) dot(c, x + dx * s, y + dy * s, 2.4 * s, 3 * s, "#ffd9a0", 0);
  for (const dx of [-12, 0, 12]) stroke(c, [[x, y - 18 * s], [x + dx * s, y - 28 * s]], "#5f9e55", 6 * s);
}

// (x, y) = bottom centre. `jiggle` (-1..1) leans the top like soft sponge; squash < 1 flattens.
export function cake(c, x, y, { scale = 1, jiggle = 0, squash = 1 } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(scale / Math.sqrt(squash), scale * squash);
  c.transform(1, 0, -jiggle * 0.2, 1, 0, 0);
  const tier = (w, top, bottom) => {
    rect(c, -w, top, w * 2, bottom - top, 16, "#f8d9a6");
    stroke(c, [[-w + 6, (top + bottom) / 2 + 8], [w - 6, (top + bottom) / 2 + 8]], "#fff3e0", 9);
    shape(c, (g) => {
      g.moveTo(-w, top + 4);
      g.quadraticCurveTo(-w, top - 14, -w + 18, top - 14);
      g.lineTo(w - 18, top - 14);
      g.quadraticCurveTo(w, top - 14, w, top + 4);
      const n = 5, step = (w * 2) / n;
      for (let i = 0; i < n; i++) {
        const from = w - i * step;
        g.quadraticCurveTo(from - step * 0.5, top + (i % 2 ? 36 : 22), from - step, top + 6);
      }
      g.closePath();
    }, "#f59ab0", 40);
  };
  tier(74, -60, 0);
  tier(48, -108, -60);
  for (const dx of [-30, 30]) dot(c, dx, -124, 13, 12, "#fff6ea");
  strawberry(c, 0, -142, 1.05);
  for (const dx of [-52, 0, 52]) strawberry(c, dx, -22, 0.42);
  c.restore();
}

export function plate(c, x, y, width = 110, color = "#dff0f2") {
  dot(c, x, y, width, width * 0.13, color);
  dot(c, x, y - 2, width * 0.72, width * 0.075, "#f7fdfd", 2.5);
}

// Mini remote-controlled car: a flat tray on wheels. y = floor or table top it drives on.
export function car(c, x, y, { dir = 1, spin = 0, antenna = 0, scale = 1 } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(scale * dir, scale);
  stroke(c, [[-66, -40], [-84 + antenna * 8, -68], [-90 + antenna * 18, -94]], INK, 5);
  dot(c, -90 + antenna * 18, -98, 8, 8, "#f3c969");
  rect(c, -86, -46, 172, 28, 13, "#e5675c");
  rect(c, -96, -54, 192, 14, 7, "#f3c969", 4);
  dot(c, 80, -32, 8, 7, "#fff6c9", 3);
  for (const wx of [-56, 56]) {
    dot(c, wx, -16, 17, 17, "#5a4a58");
    c.save(); c.translate(wx, -16); c.rotate(spin);
    stroke(c, [[-8, 0], [8, 0]], "#c9e9e3", 4); stroke(c, [[0, -8], [0, 8]], "#c9e9e3", 4);
    c.restore();
  }
  c.restore();
}

// The cake on its plate, riding the car. `y` is the surface the wheels touch.
export function cakeOnCar(c, x, y, { dir = 1, spin = 0, jiggle = 0, squash = 1, antenna = 0, scale = 1 } = {}) {
  car(c, x, y, { dir, spin, antenna, scale });
  plate(c, x, y - 57 * scale, 98 * scale);
  cake(c, x, y - 60 * scale, { jiggle, squash, scale });
}

export function remote(c, x, y, { press = 0, scale = 1, lit = true, rot = 0 } = {}) {
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(scale, scale);
  stroke(c, [[20, -30], [34, -66]], INK, 6);
  dot(c, 34, -70, 7, 7, "#e5675c", 3);
  rect(c, -40, -30, 80, 60, 18, "#72bbaf");
  dot(c, -14, 2, 15, 15 - press * 4, "#e5675c");
  if (lit) { c.fillStyle = `rgba(255,120,110,${0.25 + 0.3 * press})`; c.beginPath(); c.arc(-14, 2, 25 + press * 8, 0, TAU); c.fill(); }
  dot(c, 18, -8, 7, 7, "#f3c969", 3);
  dot(c, 18, 12, 7, 7, "#9b83c9", 3);
  c.restore();
}

export function fork(c, x, y, { rot = 0, scale = 1 } = {}) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(scale, scale);
  // Rounded tines: a child-safe cartoon fork.
  stroke(c, [[0, 34], [0, -18]], INK, 16); stroke(c, [[0, 34], [0, -18]], "#cfd8e0", 8);
  rect(c, -17, -34, 34, 22, 9, "#cfd8e0", 4);
  for (const dx of [-11, 0, 11]) { stroke(c, [[dx, -30], [dx, -52]], INK, 11); stroke(c, [[dx, -30], [dx, -52]], "#cfd8e0", 4.5); }
  c.restore();
}

export function cup(c, x, y, t = 0) {
  stroke(c, [[x + 24, y - 44], [x + 48, y - 34], [x + 22, y - 14]], INK, 9);
  rect(c, x - 28, y - 58, 56, 58, 14, "#9fd3c7");
  for (let i = 0; i < 2; i++) {
    const sway = Math.sin(t * 2 + i * 2) * 6;
    stroke(c, [[x - 10 + i * 20, y - 68], [x - 10 + i * 20 + sway, y - 84], [x - 10 + i * 20 - sway, y - 100]], "rgba(255,255,255,0.75)", 5);
  }
}

export function ovenMitt(c, x, y, { dir = 1, scale = 1 } = {}) {
  c.save(); c.translate(x, y); c.scale(dir * scale, scale);
  dot(c, 24, -2, 14, 20, "#e5675c");
  rect(c, -26, -34, 52, 60, 24, "#e5675c");
  rect(c, -24, 16, 48, 20, 7, "#f8ecd2", 4);
  stroke(c, [[-14, -16], [14, -16]], "#f8ecd2", 5);
  c.restore();
}

export function slice(c, x, y, scale = 1) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  plate(c, 0, 0, 62);
  shape(c, (g) => { g.moveTo(-34, -6); g.lineTo(34, -6); g.lineTo(30, -48); g.lineTo(-22, -40); g.closePath(); }, "#f8d9a6", 30, 4);
  shape(c, (g) => g.roundRect(-26, -54, 60, 14, 7), "#f59ab0", 14, 4);
  strawberry(c, 4, -66, 0.5);
  c.restore();
}
