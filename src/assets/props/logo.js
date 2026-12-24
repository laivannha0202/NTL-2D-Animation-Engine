// Series logo, used by the end card, thumbnail and poster.
import { disc } from "../environments/kit.js";

export function logo(c, x, y, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  disc(c, 0, 30, 620, 250, "#fff3dc", { line: 8 });
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  for (const [text, size, dy, color] of [["CHESTNUT VALLEY", 96, -20, "#a8693f"], ["PALS", 150, 130, "#48a99a"]]) {
    c.font = `900 ${size}px 'Segoe UI', sans-serif`;
    c.lineWidth = 18; c.strokeStyle = "#4a3040"; c.strokeText(text, 0, dy);
    c.fillStyle = color; c.fillText(text, 0, dy);
  }
  c.restore();
}
