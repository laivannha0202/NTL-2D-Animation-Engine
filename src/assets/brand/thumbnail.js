// The channel's shared thumbnail look: blue sunburst behind the cast and rimmed lettering.

/** Pale-to-blue glow with rays, centred on (x, y). Draw it in `under`. */
export function sunburst(c, x, y) {
  const g = c.createRadialGradient(x, y, 60, x, y, 620);
  g.addColorStop(0, "rgba(236,250,255,0.96)");
  g.addColorStop(1, "rgba(48,160,222,0.9)");
  c.fillStyle = g;
  c.fillRect(0, -200, 1920, 1700);
  c.fillStyle = "rgba(255,255,255,0.32)";
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    c.beginPath(); c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 1100, y + Math.sin(a) * 1100);
    c.lineTo(x + Math.cos(a + 0.22) * 1100, y + Math.sin(a + 0.22) * 1100);
    c.fill();
  }
}

/** One line of thumbnail lettering, centred on x. */
export function headline(c, text, x, y, size, color) {
  c.save();
  c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
  c.font = `900 ${size}px 'Segoe UI', sans-serif`;
  c.lineWidth = size * 0.3; c.strokeStyle = "#4a3040"; c.strokeText(text, x, y);
  c.lineWidth = size * 0.13; c.strokeStyle = "#fff"; c.strokeText(text, x, y);
  c.fillStyle = color; c.fillText(text, x, y);
  c.restore();
}
