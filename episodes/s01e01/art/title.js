// Episode title lettering for the thumbnail and poster.
export function title(c, x, y, size) {
  c.save();
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  c.font = `900 ${size}px 'Segoe UI', sans-serif`;
  c.lineWidth = size * 0.24;
  c.strokeStyle = "#4a3040";
  c.strokeText("THE RUNAWAY CAKE", x, y);
  c.fillStyle = "#ffd873";
  c.fillText("THE RUNAWAY CAKE", x, y);
  c.restore();
}
