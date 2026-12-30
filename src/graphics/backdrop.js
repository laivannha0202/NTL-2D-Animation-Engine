// Nền nhiều mặt phẳng: trời và quầng sáng theo hướng đèn, hoa văn riêng của phong cách, hai dãy
// đồi xa gần và mặt sàn. Các mặt trôi rất chậm, mỗi mặt một tốc độ, một lần trong suốt cảnh.
// Chỉ nền chuyển động; dữ liệu nằm phẳng ở lớp 1.
import { ease, progress } from "../engine/math.js";
import { alpha } from "./theme.js";

const TAU = Math.PI * 2;

const MOTIFS = {
  sun(c, W, H, a, b, side) {
    for (const [r, k] of [[150, 0.2], [230, 0.1], [330, 0.06]]) { c.beginPath(); c.arc(W * side, H * 0.1, r, 0, TAU); c.fillStyle = alpha(a, k); c.fill(); }
    for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(W * (0.08 + i * 0.22), H * (0.86 + (i % 2) * 0.04), 90, 130, 0, 0, TAU); c.fillStyle = alpha(b, 0.14); c.fill(); }
  },
  bubbles(c, W, H, a, b) {
    for (const [x, y, r, k] of [[0.04, 0.2, 120, 0], [0.97, 0.34, 170, 1], [0.1, 0.82, 200, 1], [0.86, 0.9, 130, 0], [0.55, 0.02, 90, 1]]) { c.beginPath(); c.arc(W * x, H * y, r, 0, TAU); c.fillStyle = alpha(k ? b : a, 0.11); c.fill(); }
  },
  bands(c, W, H, a, b) {
    for (const [x, k] of [[0.72, a], [0.82, b], [0.92, a]]) { c.beginPath(); c.moveTo(W * x, -200); c.lineTo(W * x + 90, -200); c.lineTo(W * x - 260, H + 200); c.lineTo(W * x - 350, H + 200); c.closePath(); c.fillStyle = alpha(k, 0.06); c.fill(); }
  },
  blocks(c, W, H, a, b) {
    for (const [x, y, w, h, k] of [[-60, 0.12, 260, 260, 0], [0.9, 0.04, 300, 180, 1], [0.86, 0.76, 320, 320, 0], [0.02, 0.84, 220, 160, 1]]) { c.beginPath(); c.roundRect(x < 0 ? x : W * x, H * y, w, h, 46); c.fillStyle = alpha(k ? b : a, 0.1); c.fill(); }
  },
  rings(c, W, H, a, b) {
    c.lineWidth = 16;
    for (const [x, y, base, colour] of [[0.96, 0.84, 90, a], [0.03, 0.12, 60, b]]) for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(W * x, H * y, base + i * 62, 0, TAU); c.strokeStyle = alpha(colour, 0.11 - i * 0.02); c.stroke(); }
  },
  arches(c, W, H, a, b) {
    for (let i = -1; i * 300 < W + 300; i++) { const x = i * 300 + 40; c.beginPath(); c.moveTo(x, H + 50); c.lineTo(x, H * 0.82); c.arc(x + 100, H * 0.82, 100, Math.PI, 0); c.lineTo(x + 200, H + 50); c.closePath(); c.fillStyle = alpha(i % 2 ? a : b, 0.11); c.fill(); }
  },
  contours(c, W, H, a, b) {
    c.lineWidth = 3;
    for (const [x, y, colour] of [[0.94, 0.16, a], [0.06, 0.88, b]]) for (let i = 1; i <= 6; i++) {
      c.beginPath();
      for (let k = 0; k <= 48; k++) { const q = (k / 48) * TAU, r = i * 52 * (1 + 0.14 * Math.sin(q * 3 + i * 0.7)); c[k ? "lineTo" : "moveTo"](W * x + Math.cos(q) * r * 1.3, H * y + Math.sin(q) * r); }
      c.strokeStyle = alpha(colour, 0.2); c.stroke();
    }
  },
  grid(c, W, H, a) {
    const horizon = H * 0.76;
    c.lineWidth = 2; c.strokeStyle = alpha(a, 0.2);
    c.beginPath();
    for (let i = -12; i <= 12; i++) { c.moveTo(W / 2 + i * 60, horizon); c.lineTo(W / 2 + i * 340, H + 200); }
    for (let i = 0, y = horizon; y < H + 200; i++, y += 14 + i * 12) { c.moveTo(-600, y); c.lineTo(W + 600, y); }
    c.stroke();
  },
  hills() {},
};

function ridge(c, W, H, top, wave, phase, fill) {
  c.beginPath(); c.moveTo(-600, H + 900); c.lineTo(-600, top);
  for (let x = -600, i = phase; x < W + 600; x += 520, i++) c.quadraticCurveTo(x + 260, top - wave * (i % 2 ? 1.5 : 0.5), x + 520, top);
  c.lineTo(W + 600, H + 900); c.closePath(); c.fillStyle = fill; c.fill();
}

export function backdrop(g, style, t, duration) {
  const { colors, light, accent2 = colors.accent } = style, portrait = g.portrait;
  const W = portrait ? 1080 : 1920, H = portrait ? 1920 : 1080, side = light.x < 0 ? 0.08 : 0.92;
  const drift = (ease.inOutSine(progress(t, 0, Math.max(duration, 1))) - 0.5) * 90;
  const plane = (depth, paint) => g.layer(depth, (c) => {
    c.save();
    if (portrait) c.translate(420, -420);
    c.translate(drift * depth, 0);
    paint(c);
    c.restore();
  });
  g.layer(0, (c) => {
    const sky = c.createLinearGradient(0, portrait ? -420 : 0, 0, portrait ? 1500 : 1080);
    sky.addColorStop(0, colors.bgTop); sky.addColorStop(1, colors.bgBottom);
    c.fillStyle = sky; c.fillRect(-600, -900, 3120, 3720);
  });
  plane(0.2, (c) => {
    for (const [x, y, r, k, colour] of [[W * side, H * 0.04, 800, 0.16, colors.accent], [W * (1 - side), H * 0.82, 660, 0.1, accent2]]) {
      const glow = c.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, alpha(colour, k)); glow.addColorStop(1, alpha(colour, 0));
      c.fillStyle = glow; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  plane(0.4, (c) => ridge(c, W, H, H * 0.8, 90, 0, alpha(accent2, 0.07)));
  plane(0.6, (c) => (MOTIFS[style.motif] ?? MOTIFS.hills)(c, W, H, colors.accent, accent2, side));
  plane(0.85, (c) => ridge(c, W, H, H * 0.9, 56, 1, alpha(colors.accent, 0.09)));
  plane(1, (c) => {
    const floor = c.createLinearGradient(0, H * 0.93, 0, H);
    floor.addColorStop(0, alpha(colors.accent, 0.05)); floor.addColorStop(1, alpha(colors.accent, 0.16));
    c.fillStyle = floor; c.fillRect(-600, H * 0.93, W + 1200, H);
  });
}
