// Turnaround rig: a character is a list of named parts placed in (lateral, y, forward)
// space. One yaw angle gives front, three-quarter, side and back views from the same parts.
// Character space: feet at y = 0, negative y is up, +lateral is screen right in front view.
import { TAU, clamp } from "./math.js";

export function view(yaw) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return {
    yaw, cos, sin,
    at: (lat, y, fwd = 0) => [lat * cos + fwd * sin, y],
    // > 0 is nearer to the camera than the body axis.
    depth: (lat, fwd) => fwd * cos - lat * sin,
    // Silhouette half-width of a form that is `front` wide and `side` deep.
    width: (front, side) => Math.hypot(front * cos, side * sin),
    // Feature at azimuth phi (0 = nose) on a form with half-width rx and half-depth rz.
    surface(phi, rx, rz, y) {
      const facing = Math.cos(phi + yaw);
      return { x: rx * Math.sin(phi) * cos + rz * Math.cos(phi) * sin, y, facing, squeeze: clamp(facing, 0.3, 1) };
    },
  };
}

// Path tracers add to the current path so they can be filled, clipped and shaded.
export const oval = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.max(rx, 0.1) * Math.cos(rot), y + Math.max(rx, 0.1) * Math.sin(rot));
  c.ellipse(x, y, Math.max(rx, 0.1), Math.max(ry, 0.1), rot, 0, TAU);
};

// Filled form with a soft cel shadow on the lower right and an outline.
export function blob(c, trace, fill, { line = 6, ink, size = 80, shade = true } = {}) {
  c.beginPath(); trace(c);
  c.fillStyle = fill; c.fill();
  if (shade) {
    c.save();
    c.clip();
    c.beginPath();
    c.rect(-3000, -3000, 6000, 6000);
    c.translate(-size * 0.14, -size * 0.18);
    trace(c);
    c.fillStyle = "rgba(96,40,82,0.13)";
    c.fill("evenodd");
    c.restore();
  }
  if (line) {
    c.beginPath(); trace(c);
    c.lineWidth = line; c.strokeStyle = ink; c.lineJoin = "round"; c.lineCap = "round"; c.stroke();
  }
}

export function stroke(c, points, color, width) {
  c.beginPath();
  c.moveTo(...points[0]);
  if (points.length === 3) c.quadraticCurveTo(...points[1], ...points[2]);
  else if (points.length === 4) c.bezierCurveTo(...points[1], ...points[2], ...points[3]);
  else c.lineTo(...points[1]);
  c.lineWidth = width; c.strokeStyle = color; c.lineCap = "round"; c.lineJoin = "round"; c.stroke();
}

// Point on a quadratic or cubic Bezier.
export function bezier(points, u) {
  let p = points;
  while (p.length > 1) p = p.slice(1).map((b, i) => [p[i][0] + (b[0] - p[i][0]) * u, p[i][1] + (b[1] - p[i][1]) * u]);
  return p[0];
}

// Outlined shape of varying thickness along a curve (limbs, tails, ears).
export function taper(c, points, radius, color, { line = 6, ink, steps = 44 } = {}) {
  for (const [extra, fill] of [[line / 2, ink], [-line / 2, color]]) {
    c.fillStyle = fill;
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const [x, y] = bezier(points, u);
      const r = Math.max(radius(u) + extra, 0.5);
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU);
    }
    c.fill();
  }
}

/**
 * Draw `character` with feet at (x, y). `pose` overrides character.pose; `only` draws a
 * single named part. Parts flagged `head` turn with pose.headYaw and tilt around the neck.
 */
export function drawRig(c, character, { x = 0, y = 0, scale = 1, yaw = 0, pose, expression, t = 0, only } = {}) {
  const p = { lean: 0, lift: 0, sx: 1, sy: 1, roll: 0, tilt: 0, headYaw: 0, look: [0, 0], ...character.pose, ...pose };
  const body = view(yaw), head = view(yaw + p.headYaw);
  const parts = character.parts
    .map((part) => {
      const v = part.head ? head : body;
      return { part, v, z: part.depth(v, p) };
    })
    .sort((a, b) => a.z - b.z);
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.translate(0, -p.lift);
  c.translate(0, -character.center); c.rotate(p.roll); c.translate(0, character.center);
  c.rotate(p.lean * body.sin);
  c.scale(p.sx, p.sy);
  for (const { part, v } of parts) {
    if (only && part.name !== only) continue;
    c.save();
    if (part.head) {
      // `pose.nod` [lateral, y, forward] carries the whole head: a bow or a pull back.
      if (p.nod) c.translate(...body.at(...p.nod));
      const [nx, ny] = body.at(...character.neck);
      c.translate(nx, ny); c.rotate(p.tilt); c.translate(-nx, -ny);
    }
    part.draw(c, { v, p, ex: expression, t });
    c.restore();
  }
  c.restore();
}
