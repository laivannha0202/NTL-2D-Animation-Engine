// Canvas drawing primitives, particles, sprites and screen transitions.
import { TAU, clamp, ease, ik2, rand } from "./math.js";

export const INK = "#1d2547";
export const LINE = 7;

export function ellipse(c, x, y, rx, ry, fill, { stroke = INK, width = LINE, rot = 0 } = {}) {
  c.beginPath();
  c.ellipse(x, y, Math.max(rx, 0.1), Math.max(ry, 0.1), rot, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
}

export function path(c, points, color, width, cap = "round") {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.lineCap = cap; c.lineJoin = "round"; c.lineWidth = width; c.strokeStyle = color; c.stroke();
}

// Outlined two-bone limb from shoulder/hip towards a target.
export function limb(c, a, target, l1, l2, width, color, bend) {
  const { joint, end } = ik2(a[0], a[1], target[0], target[1], l1, l2, bend);
  path(c, [a, joint, end], INK, width + LINE * 2 - 2);
  path(c, [a, joint, end], color, width);
  return end;
}

export function shadow(c, x, groundY, width, lift) {
  const k = clamp(1 - lift / 500, 0.35, 1.1);
  ellipse(c, x, groundY + 4, width * k, width * 0.17 * k, `rgba(20,40,30,${0.28 * k})`, { stroke: null });
}

const spriteCache = new Map();
// Pre-render a sprite sheet once per page, then blit frames (cheap for many particles).
export function sprite(c, key, frames, size, paint, frame, x, y, scale = 1) {
  let sheet = spriteCache.get(key);
  if (!sheet) {
    sheet = new OffscreenCanvas(size * frames, size);
    // A CPU sheet like the stage: blitting a GPU one would switch how the stage is rasterised
    // from then on, so a frame would depend on which frames were drawn before it.
    const s = sheet.getContext("2d", { willReadFrequently: true });
    for (let i = 0; i < frames; i++) {
      s.save(); s.translate(size * i + size / 2, size / 2); paint(s, i / frames); s.restore();
    }
    spriteCache.set(key, sheet);
  }
  const i = ((Math.floor(frame) % frames) + frames) % frames;
  const d = size * scale;
  c.drawImage(sheet, size * i, 0, size, size, x - d / 2, y - d / 2, d, d);
}

function starPath(s, r) {
  s.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
}

export function dizzyStars(c, x, y, t) {
  for (let i = 0; i < 4; i++) {
    const a = t * 4 + (i * TAU) / 4;
    sprite(c, "star", 8, 64, (s, p) => {
      s.rotate(p * TAU / 5); starPath(s, 26);
      s.fillStyle = "#ffe066"; s.fill(); s.lineWidth = 4; s.strokeStyle = INK; s.stroke();
    }, t * 12 + i * 2, x + Math.cos(a) * 110, y + Math.sin(a) * 28, 0.8 + 0.2 * Math.sin(a));
  }
}

export function dust(c, x, y, t, t0) {
  const p = (t - t0) / 0.6;
  if (p < 0 || p > 1) return;
  c.globalAlpha = 1 - p;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const d = 60 + rand(i) * 150;
    ellipse(c, x + side * (70 + d * ease.outQuad(p)), y - rand(i + 9) * 70 * p, 14 + 26 * p * rand(i + 3), 12 + 22 * p, "#efe3c6", { width: 3 });
  }
  c.globalAlpha = 1;
}

export function leaves(c, x, y, t, t0, count = 22) {
  const d = t - t0;
  if (d < 0) return;
  for (let i = 0; i < count; i++) {
    const vx = (rand(i + 1) - 0.5) * 420, vy = -120 - rand(i + 2) * 220;
    const px = x + vx * d * Math.exp(-d * 0.8) + Math.sin(d * 5 + i) * 25;
    const py = Math.min(y + vy * d * Math.exp(-d) + 190 * d * d, 872 + rand(i + 4) * 20);
    ellipse(c, px, py, 17, 8, i % 3 ? "#5fae4e" : "#8cc63f", { width: 3, rot: py > 860 ? rand(i) : d * 4 + i });
  }
}

export function exclaim(c, x, y, t, t0, t1) {
  if (t < t0 || t > t1) return;
  const s = ease.outBack(clamp((t - t0) / 0.25));
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(0.15);
  c.fillStyle = "#ff5a5f"; c.strokeStyle = INK; c.lineWidth = 6;
  c.beginPath(); c.moveTo(-16, -80); c.lineTo(20, -80); c.lineTo(8, -12); c.lineTo(-6, -12); c.closePath(); c.fill(); c.stroke();
  ellipse(c, 1, 16, 13, 13, "#ff5a5f", { width: 6 });
  c.restore();
}

export function hearts(c, x, y, t, t0) {
  for (let i = 0; i < 6; i++) {
    const d = t - t0 - i * 0.22;
    if (d < 0 || d > 1.4) continue;
    c.save();
    c.translate(x + (rand(i + 20) - 0.5) * 260 + Math.sin(d * 6 + i) * 14, y - d * 170);
    const s = ease.outBack(clamp(d / 0.3)) * (0.7 + rand(i) * 0.5);
    c.scale(s, s); c.globalAlpha = clamp((1.4 - d) / 0.4);
    c.beginPath(); c.moveTo(0, 18);
    c.bezierCurveTo(-42, -10, -18, -42, 0, -18);
    c.bezierCurveTo(18, -42, 42, -10, 0, 18);
    c.fillStyle = "#ff6b8b"; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.restore();
  }
}

export const TRANSITIONS = ["iris", "wipe", "fade", "leaves", "whip", "dissolve", "pass"];

// A drift of leaves in front of the lens. Everything on the covered side of `edge` (0..1 of
// the width) is hidden; leaves stick out past it.
const DRIFT = ["#6b9c58", "#8dbb6c", "#e8913a", "#f3c969", "#a9cf7d"];
function drift(c, from, to, W, H, across = 13, flow = 0) {
  if (to <= from) return;
  const size = Math.max(W, H) / across;
  c.fillStyle = DRIFT[1];
  c.fillRect(from + size * 0.4, 0, Math.max(0, to - from - size * 0.8), H);
  for (let x = Math.floor((from - flow) / size), n = 0; x * size + flow <= to; x++) for (let y = -1; y * size < H + size; y++, n++) {
    const k = (x + 60) * 41 + y * 7, px = Math.min(Math.max((x + rand(k)) * size + flow, from), to), py = (y + rand(k + 1)) * size;
    c.save(); c.translate(px, py); c.rotate(rand(k + 2) * TAU); c.scale(size / 46, size / 46);
    c.beginPath(); c.moveTo(44, 0); c.quadraticCurveTo(4, -40, -30, -22); c.quadraticCurveTo(-48, 0, -30, 22); c.quadraticCurveTo(4, 40, 44, 0); c.closePath();
    c.fillStyle = DRIFT[Math.floor(rand(k + 3) * DRIFT.length)]; c.fill(); c.lineWidth = 3; c.strokeStyle = "#7a5560"; c.stroke();
    c.beginPath(); c.moveTo(-34, 0); c.lineTo(28, 0); c.stroke();
    c.restore();
  }
}

/**
 * Screen-space transition; p = 0 fully covered, 1 fully visible. `leaving` marks the end of a
 * scene. Options: `color` (iris, wipe, fade), `direction` 1 | -1 (wipe, leaves, whip),
 * `before`: the last picture of the previous scene (dissolve), `lens(paint)`: draws what goes by
 * right in front of the lens, out of focus and smeared by its speed (leaves in a 2.5D picture).
 * Sharp leaves of many colours that fill the frame are also more than 4:2:0 video can carry.
 */
export function transition(c, type, p, W, H, center = [0.5, 0.5], { color = "#14182e", direction = 1, leaving = false, before, lens } = {}) {
  if (p >= 1) return;
  const k = ease.inOutSine(clamp(p));
  c.save();
  c.fillStyle = color;
  if (type === "iris") {
    const x = W * center[0], y = H * center[1];
    c.beginPath(); c.rect(0, 0, W, H);
    c.arc(x, y, k * Math.hypot(W, H), 0, TAU, true);
    c.fill("evenodd");
  } else if (type === "wipe") {
    if (direction > 0) c.fillRect(W * k, 0, W, H);
    else c.fillRect(0, 0, W * (1 - k), H);
  } else if (type === "leaves") {
    // One gust: it covers the end of a scene and carries on across the start of the next.
    const wide = W * 0.12;
    if (direction < 0) { c.translate(W, 0); c.scale(-1, 1); }
    const [from, to] = leaving ? [-wide, (1 - k) * (W + 2 * wide) - wide] : [k * (W + 2 * wide) - wide, W + wide];
    // The gust itself keeps going at one speed through the cut.
    if (lens) lens((s) => drift(s, from, to, W, H, 9, (leaving ? -1 : 1) * clamp(p) * W * 0.3));
    else drift(c, from, to, W, H);
  } else if (type === "whip") {
    // The picture runs off sideways, smeared; the next one runs in the same way.
    const speed = ease.inQuad(1 - clamp(p)), shift = (leaving ? -1 : 1) * direction * speed * W, blur = speed * W * 0.22;
    const still = new OffscreenCanvas(W, H);
    still.getContext("2d", { willReadFrequently: true }).drawImage(c.canvas, 0, 0);
    for (let i = 0; i < 12; i++) {
      const x = shift + (i / 11 - 0.5) * blur;
      c.globalAlpha = 1 / (i + 1);
      for (const tile of [-1, 0, 1]) c.drawImage(still, Math.round(x + tile * W), 0);
    }
  } else if (type === "dissolve") {
    if (before) { c.globalAlpha = 1 - k; c.drawImage(before, 0, 0); }
  } else if (type === "pass") {
    // Something large goes by right in front of the lens: a soft dark trunk that fills the
    // picture at the cut. One movement across the end of a scene and the start of the next.
    const wide = W * 1.5, soft = W * 0.22, cover = -0.25 * W, at = leaving ? cover - (wide + soft + cover) * k : cover + (W + soft - cover) * k, x = direction > 0 ? at : W - at - wide;
    const g = c.createLinearGradient(x - soft, 0, x + wide + soft, 0), edge = soft / (wide + soft * 2);
    g.addColorStop(0, "rgba(58,44,58,0)"); g.addColorStop(edge, "rgba(58,44,58,1)"); g.addColorStop(1 - edge, "rgba(58,44,58,1)"); g.addColorStop(1, "rgba(58,44,58,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (type === "fade") {
    c.globalAlpha = 1 - clamp(p); c.fillRect(0, 0, W, H);
  } else throw new Error(`unknown transition "${type}" (${TRANSITIONS.join(", ")})`);
  c.restore();
}
