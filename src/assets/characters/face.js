// Shared eyes/brows/mouth so every character has the same expression vocabulary.
import { ellipse, path, INK } from "../../engine/draw.js";
import { TAU } from "../../engine/math.js";

export function eyes(c, { spacing, y, rx, ry, pupil, look, open, size = 1, brow = 0, dizzy = false, t }) {
  for (const side of [-1, 1]) {
    const x = side * spacing, w = rx * size, h = ry * size * open;
    if (dizzy) {
      ellipse(c, x, y, rx, ry, "#fff");
      c.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = i * 0.45 + t * 9 * side, r = (i / 40) * rx * 0.75;
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
      continue;
    }
    if (open < 0.2) {
      path(c, [[x - w * 0.8, y], [x, y + 6], [x + w * 0.8, y]], INK, 6);
    } else {
      ellipse(c, x, y, w, h, "#fff");
      const px = x + look[0] * w * 0.35, py = y + look[1] * h * 0.3;
      ellipse(c, px, py, pupil * size, Math.min(pupil * size, h * 0.75), INK, { stroke: null });
      ellipse(c, px - pupil * 0.3, py - pupil * 0.35 * open, pupil * 0.3, pupil * 0.3 * open, "#fff", { stroke: null });
    }
    // brow > 0 angry (inner end down), < 0 pleading (inner end up)
    const by = y - ry * size - 14;
    path(c, [[x + side * rx * 0.8, by - brow * 14], [x - side * rx * 0.7, by + brow * 18]], INK, 7);
  }
}

export function mouth(c, type, y, w, t) {
  c.lineWidth = 7; c.strokeStyle = INK; c.lineCap = "round";
  const fillShape = (fill) => { c.fillStyle = fill; c.fill(); c.stroke(); };
  c.beginPath();
  switch (type) {
    case "grin":
    case "laugh": {
      const h = type === "laugh" ? w * (0.75 + 0.25 * Math.sin(t * 26)) : w * 0.7;
      c.moveTo(-w, y); c.quadraticCurveTo(0, y + 8, w, y); c.quadraticCurveTo(0, y + h * 2, -w, y);
      fillShape("#8c2f4a");
      ellipse(c, 0, y + h * 0.66, w * 0.42, h * 0.24, "#ff8fa3", { stroke: null });
      break;
    }
    case "O": c.ellipse(0, y + 14, w * 0.38, w * 0.5, 0, 0, TAU); fillShape("#8c2f4a"); break;
    case "frown": c.moveTo(-w * 0.6, y + 20); c.quadraticCurveTo(0, y - 8, w * 0.6, y + 20); c.stroke(); break;
    case "flat": c.moveTo(-w * 0.55, y + 10); c.lineTo(w * 0.55, y + 8); c.stroke(); break;
    case "chew": {
      const o = Math.abs(Math.sin(t * 16));
      c.ellipse(0, y + 10, w * 0.45, 4 + o * w * 0.28, 0, 0, TAU); fillShape("#8c2f4a");
      break;
    }
    default: c.moveTo(-w * 0.7, y + 4); c.quadraticCurveTo(0, y + 30, w * 0.7, y + 4); c.stroke();
  }
}
