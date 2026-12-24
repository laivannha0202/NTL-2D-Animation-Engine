import { ellipse, path, INK } from "../../engine/draw.js";

// half: -1 left half, 1 right half, 0 whole.
export function drawApple(c, x, y, rot = 0, half = 0, r = 38) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  if (half) {
    c.beginPath(); c.arc(0, 0, r, Math.PI / 2, -Math.PI / 2, half > 0); c.closePath();
    c.fillStyle = "#ef4444"; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke();
    ellipse(c, half * r * 0.34, 0, r * 0.34, r * 0.74, "#fff4d6", { stroke: null });
    ellipse(c, half * r * 0.3, 0, 4, 8, INK, { stroke: null });
  } else {
    ellipse(c, 0, 0, r, r * 0.95, "#ef4444");
    ellipse(c, -r * 0.35, -r * 0.35, r * 0.2, r * 0.3, "rgba(255,255,255,0.65)", { stroke: null, rot: 0.6 });
    path(c, [[0, -r * 0.8], [6, -r * 1.35]], INK, 9);
    ellipse(c, 22, -r * 1.2, 19, 10, "#6fbf44", { width: 5, rot: -0.5 });
  }
  c.restore();
}
