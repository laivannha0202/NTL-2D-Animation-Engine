// Chestnut Valley Pals art system: outline colour, the ten expressions, eyes, mouths, limbs.
import { TAU } from "../../engine/math.js";
import { solveArm, solveKnee } from "../../engine/ik.js";
import { drawRig, blob, oval, stroke, taper } from "../../engine/rig.js";

export const INK = "#4a3040";
const MOUTH = "#8d3552", TONGUE = "#f58c9f";

// brow: +1 inner end down (cross), -1 inner end up (worried). [screen-left, screen-right]
export const EXPRESSIONS = {
  normal: { label: "Bình thường", size: 1, pupil: 1, lid: 0, brow: [0, 0], raise: [0, 0], mouth: "smile" },
  happy: { label: "Vui vẻ", size: 1, pupil: 1, lid: 0, brow: [-0.2, -0.2], raise: [8, 8], mouth: "grin", arc: true },
  sad: { label: "Buồn", size: 1, pupil: 1.15, lid: 0.22, brow: [-1, -1], raise: [2, 2], mouth: "frown", mark: "tear" },
  angry: { label: "Tức giận", size: 0.95, pupil: 0.8, lid: 0.26, brow: [1, 1], raise: [-7, -7], mouth: "grit" },
  surprised: { label: "Ngạc nhiên", size: 1.16, pupil: 0.75, lid: 0, brow: [-0.2, -0.2], raise: [16, 16], mouth: "O" },
  scared: { label: "Sợ hãi", size: 1.1, pupil: 0.55, lid: 0, brow: [-0.8, -0.8], raise: [8, 8], mouth: "wobble", mark: "sweat" },
  confused: { label: "Bối rối", size: 1, pupil: 0.9, lid: 0.08, brow: [-0.5, 0.45], raise: [14, -4], mouth: "wavy", mark: "question" },
  smug: { label: "Đắc ý", size: 1, pupil: 1, lid: 0.45, brow: [0.55, -0.2], raise: [-3, 13], mouth: "smirk" },
  tired: { label: "Mệt mỏi", size: 1, pupil: 0.9, lid: 0.62, brow: [-0.35, -0.35], raise: [-2, -2], mouth: "flat" },
  panic: { label: "Hoảng hốt", size: 1.24, pupil: 0.42, lid: 0, brow: [-1, -1], raise: [20, 20], mouth: "wail", mark: "sweat" },
};

export const draw = (c, character, { face = "normal", ...options } = {}) =>
  drawRig(c, character, { ...options, expression: EXPRESSIONS[face] });

const SIDES = [-1, 1];

/**
 * Eyes, pupils and lids/brows as three separate parts on a head of half-size rx/rz.
 * y = eye height, phi = azimuth from the nose, ew/eh = eye half-size.
 */
export function eyeParts({ rx, rz, y, phi, ew, eh, pupil, skin, brow = INK, line = 6, lashes = false, browGap = 14, lid = 0, depth = 30, skull }) {
  // For acting faces (`motion: 3`) a brow point outside the head outline is pulled back in.
  const inside = (v, ex) => {
    if (!ex.acting || !skull) return (point) => point;
    const cx = v.at(0, 0, skull.fwd ?? 0)[0], margin = line * 0.6 + 4;
    const a = v.width(skull.rx, skull.rz) - margin, b = skull.ry - margin;
    return ([px, py]) => {
      const k = Math.max(1, Math.hypot((px - cx) / a, (py - skull.y) / b));
      return [cx + (px - cx) / k, skull.y + (py - skull.y) / k];
    };
  };
  const each = (v, ex, paint) => {
    for (const side of SIDES) {
      // Eyes sit slightly inside the skull so the far one never breaks the outline.
      const s = v.surface(side * phi, rx * 0.95, rz * 0.84, y);
      if (s.facing < 0.18) continue;
      paint(side, s.x, ew * ex.size * s.squeeze, eh * ex.size, s);
    }
  };
  return [
    {
      name: "eyes", head: true, pivot: [0, y, rz], depth: (v) => (v.cos > -0.45 ? depth : -90),
      draw: (c, { v, p, ex }) => ex.arc || p.blink > 0.85 || each(v, ex, (_, x, w, h) => blob(c, oval(x, y, w, h), "#fff", { line: line * 0.8, ink: INK, shade: false })),
    },
    {
      name: "pupils", head: true, pivot: [0, y, rz], depth: (v) => (v.cos > -0.45 ? depth + 1 : -89),
      draw: (c, { v, p, ex }) => ex.arc || p.blink > 0.85 || each(v, ex, (_, x, w, h, s) => {
        c.save();
        c.beginPath(); oval(x, y, w, h)(c); c.clip();
        const pr = pupil * ex.pupil;
        const px = x + p.look[0] * w * 0.4 + v.sin * w * 0.22, py = y + p.look[1] * h * 0.3 + h * 0.06;
        c.beginPath(); oval(px, py, pr * s.squeeze, pr)(c); c.fillStyle = INK; c.fill();
        c.beginPath(); oval(px - pr * 0.34 * s.squeeze, py - pr * 0.38, pr * 0.34 * s.squeeze, pr * 0.34)(c); c.fillStyle = "#fff"; c.fill();
        c.restore();
      }),
    },
    {
      name: "brows", head: true, pivot: [0, y - eh, rz], depth: (v) => (v.cos > -0.45 ? depth + 2 : -88),
      skull, color: brow,
      draw: (c, { v, p, ex }) => each(v, ex, (side, x, w, h, s) => {
        const shut = p.blink > 0.85;
        const amount = Math.max(Math.min(0.8, ex.lid + lid), p.blink ?? 0);
        if (ex.mark === "tear" && side > 0) {
          const k = eh / 24;
          c.save(); c.translate(x + w * 0.45, y + h + 9 * k); c.scale(k, k); drop(c, line * 0.7 / k); c.restore();
        }
        if (ex.arc) {
          stroke(c, [[x - w * 0.85, y + 5], [x, y - eh * 0.75], [x + w * 0.85, y + 5]], INK, line * 1.15);
        } else if (shut) {
          stroke(c, [[x - w * 0.85, y - 2], [x, y + eh * 0.42], [x + w * 0.85, y - 2]], INK, line);
        } else if (amount > 0) {
          const edge = y - h + 2 * h * amount;
          c.save();
          c.beginPath(); oval(x, y, w + 1, h + 1)(c); c.clip();
          c.fillStyle = skin; c.fillRect(x - w - 4, y - h - 6, 2 * w + 8, edge - (y - h - 6));
          stroke(c, [[x - w - 4, edge], [x + w + 4, edge]], INK, line * 0.8);
          c.restore();
          blob(c, oval(x, y, w, h), "rgba(0,0,0,0)", { line: line * 0.8, ink: INK, shade: false });
        }
        if (lashes && !ex.arc) stroke(c, [[x + side * w * 0.75, y - h * 0.62], [x + side * (w + 9 * s.squeeze), y - h * 0.95]], INK, line * 0.7);
        const i = side < 0 ? 0 : 1;
        // A brow never rides higher above its eye than in the widest approved expression,
        // so a popped eye cannot lift it off the face.
        const by = y - Math.min(eh * ex.size + browGap + ex.raise[i], eh * EXPRESSIONS.panic.size + browGap + EXPRESSIONS.panic.raise[i]);
        // outer end, inner end
        stroke(c, [
          [x + side * w * 0.85, by - ex.brow[i] * 10],
          [x, by - 6],
          [x - side * w * 0.75, by + ex.brow[i] * 13],
        ].map(inside(v, ex)), brow, line * 1.2);
      }),
    },
  ];
}

// Mouth drawn centred at (x, y); w = half width. teeth: "buck" adds two front teeth.
export function mouth(c, type, x, y, w, { line = 5.5, teeth } = {}) {
  const fill = (color) => { c.fillStyle = color; c.fill(); c.lineWidth = line; c.strokeStyle = INK; c.lineJoin = "round"; c.stroke(); };
  const curve = (pts) => stroke(c, pts, INK, line);
  let toothY = null;
  c.beginPath();
  switch (type) {
    case "grin": {
      c.moveTo(x - w, y - 2); c.quadraticCurveTo(x, y + 6, x + w, y - 2); c.bezierCurveTo(x + w * 0.7, y + w * 1.25, x - w * 0.7, y + w * 1.25, x - w, y - 2);
      fill(MOUTH);
      c.beginPath(); oval(x, y + w * 0.68, w * 0.45, w * 0.2)(c); c.fillStyle = TONGUE; c.fill();
      toothY = y + 2;
      break;
    }
    case "frown": curve([[x - w * 0.65, y + 13], [x, y - 7], [x + w * 0.65, y + 13]]); break;
    case "grit":
      c.roundRect(x - w * 0.75, y - 2, w * 1.5, w * 0.6, w * 0.22); fill("#fff");
      curve([[x - w * 0.7, y - 2 + w * 0.3], [x + w * 0.7, y - 2 + w * 0.3]]);
      break;
    case "O": oval(x, y + w * 0.35, w * 0.36, w * 0.5)(c); fill(MOUTH); toothY = y - w * 0.1; break;
    case "wobble":
      c.moveTo(x - w * 0.7, y + 12); c.quadraticCurveTo(x - w * 0.35, y - 4, x, y + 6); c.quadraticCurveTo(x + w * 0.35, y - 4, x + w * 0.7, y + 12);
      c.quadraticCurveTo(x, y + w * 0.75, x - w * 0.7, y + 12);
      fill(MOUTH);
      break;
    case "wavy": curve([[x - w * 0.7, y + 8], [x - w * 0.25, y - 8], [x + w * 0.25, y + 20], [x + w * 0.7, y + 2]]); break;
    case "smirk": curve([[x - w * 0.6, y + 8], [x + w * 0.15, y + 18], [x + w * 0.75, y - 7]]); toothY = y + 12; break;
    // A wide open yawn, and the lips rolling over a mouthful.
    case "yawn": oval(x, y + w * 0.55, w * 0.62, w * 0.82)(c); fill(MOUTH); toothY = y - w * 0.27; break;
    case "chew": curve([[x - w * 0.55, y + 8], [x - w * 0.1, y - 3], [x + w * 0.2, y + 16], [x + w * 0.6, y + 2]]); break;
    case "flat": curve([[x - w * 0.5, y + 6], [x + w * 0.5, y + 7]]); toothY = y + 7; break;
    case "wail":
      c.moveTo(x - w * 0.75, y + w * 0.75); c.bezierCurveTo(x - w * 0.8, y - w * 0.35, x + w * 0.8, y - w * 0.35, x + w * 0.75, y + w * 0.75);
      c.quadraticCurveTo(x, y + w * 0.45, x - w * 0.75, y + w * 0.75);
      fill(MOUTH);
      toothY = y - w * 0.04;
      break;
    default: curve([[x - w * 0.7, y], [x, y + w * 0.62], [x + w * 0.7, y]]); toothY = y + w * 0.3;
  }
  if (teeth === "buck" && toothY !== null) {
    for (const side of [-1, 0]) {
      c.beginPath(); c.roundRect(x + side * w * 0.3, toothY, w * 0.3, w * 0.38, [0, 0, w * 0.09, w * 0.09]);
      c.fillStyle = "#fff"; c.fill(); c.lineWidth = line * 0.6; c.strokeStyle = INK; c.stroke();
    }
  }
}

const drop = (c, line) => blob(c, (g) => { g.moveTo(0, -18); g.bezierCurveTo(17, 3, 12, 17, 0, 17); g.bezierCurveTo(-12, 17, -17, 3, 0, -18); }, "#9fdcf5", { line, ink: INK, shade: false });

// Sweat drop or question mark beside the head.
export function markPart({ x, y, scale = 1 }) {
  return {
    name: "mark", head: true, pivot: [x, y, 0], depth: () => 200,
    draw(c, { v, ex }) {
      if (!ex.mark || ex.mark === "tear" || v.cos < -0.2) return;
      c.translate(x * (v.cos < 0.4 ? 0.8 : 1), y); c.scale(scale, scale);
      if (ex.mark === "question") {
        c.font = "900 62px 'Segoe UI', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
        c.lineJoin = "round"; c.lineWidth = 9; c.strokeStyle = INK; c.strokeText("?", 0, 0);
        c.fillStyle = "#f3c969"; c.fillText("?", 0, 0);
        return;
      }
      c.scale(1.3, 1.3);
      drop(c, 3.5);
    },
  };
}

// `pose.shoulder[i]` shifts an arm's root (a shrug, or shoulders drawn forward); the
// bones keep their length.
export const shoulderAt = (p, i, base) => (p.shoulder ? base.map((v, j) => v + p.shoulder[i][j]) : base);

/**
 * Arm and hand parts for one side (-1 screen-left, +1 screen-right in front view).
 * pose.hands[i] = [lateral, y, forward].
 */
export function armParts({ side, shoulder: [lat, y], r0, r1, color, hand, handColor = color, line = 6, bulge = 26 }) {
  const i = side < 0 ? 0 : 1, suffix = side < 0 ? "R" : "L";
  // With `pose.armLength` the arm is a two-bone chain; `pose.stretch` is ZIPP's telescope.
  const root = (p) => shoulderAt(p, i, [side * lat, y, 0]);
  const solve = (p) => p.armLength && solveArm(root(p), p.hands[i], p.armLength + (p.stretch?.[i] ?? 0), side, p.elbow?.[i]);
  const ends = (v, p) => [v.at(...root(p)), v.at(...(solve(p)?.wrist ?? p.hands[i]))];
  const depth = (v, p) => {
    const d = v.depth(side * lat, p.hands[i][2] + 14);
    return d > 0 ? d + 20 : d - 20;
  };
  return [
    {
      name: `arm${suffix}`, pivot: [side * lat, y, 0], depth,
      draw(c, { v, p }) {
        const [a, b] = ends(v, p);
        const arm = solve(p);
        let elbow = [(a[0] + b[0]) / 2 + side * bulge * v.cos, (a[1] + b[1]) / 2 + bulge * 0.25];
        if (arm) {
          // Soft limb bowed toward the elbow joint, without a sharp kink.
          const [ex, ey] = v.at(...arm.elbow), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          elbow = [mx + (ex - mx) * 1.25, my + (ey - my) * 1.25];
        }
        taper(c, [a, elbow, b], (u) => r0 + (r1 - r0) * u, color, { line, ink: INK });
      },
    },
    {
      name: `hand${suffix}`, pivot: (p) => p.hands[i], depth: (v, p) => depth(v, p) + 0.5,
      draw(c, { v, p }) {
        const [, b] = ends(v, p);
        const arm = solve(p);
        // Wrist: the hand turns with the forearm.
        let turn = 0;
        if (arm) {
          const [ex, ey] = v.at(...arm.elbow);
          turn = Math.atan2(b[1] - ey, b[0] - ex) - Math.PI / 2;
        }
        blob(c, oval(b[0], b[1], hand[0], arm ? hand[1] * 1.12 : hand[1], turn), handColor, { line, ink: INK, size: hand[0] });
        // `pose.fist`: a clenched hand shows its curled fingers.
        if (p.fist) {
          const r = hand[0];
          for (const k of [-0.42, 0, 0.42]) stroke(c, [[b[0] + k * r - r * 0.14, b[1] + r * 0.18], [b[0] + k * r, b[1] + r * 0.56], [b[0] + k * r + r * 0.14, b[1] + r * 0.18]], INK, line * 0.55);
        }
      },
    },
  ];
}

// Leg and foot parts. pose.feet[i] = [lateral, y, forward] of the ankle.
export function legParts({ side, hip: [lat, y], r, color, foot, footColor = color, line = 6, toe = 14 }) {
  const i = side < 0 ? 0 : 1, suffix = side < 0 ? "R" : "L";
  const depth = (v) => -60 + v.depth(side * lat, 0) * 0.1;
  return [
    {
      name: `leg${suffix}`, pivot: [side * lat, y, 0], depth,
      draw(c, { v, p }) {
        const a = v.at(side * lat, y), b = v.at(...p.feet[i]);
        if (!p.legLength) return taper(c, [a, b], () => r, color, { line, ink: INK });
        // With `pose.legLength` the leg has a knee; `pose.knee` (0..1) fades the bend in,
        // so the standing silhouette stays exactly as designed.
        const [kx, ky] = v.at(...solveKnee([side * lat, y, 0], p.feet[i], p.legLength, p.kneeBend));
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, k = 1.25 * (p.knee ?? 0);
        taper(c, [a, [mx + (kx - mx) * k, my + (ky - my) * k], b], () => r, color, { line, ink: INK });
      },
    },
    {
      name: `foot${suffix}`, pivot: [side * lat, -foot[1], 0], depth: (v) => depth(v) + 0.5,
      draw(c, { v, p }) {
        const [fx, fy, fz] = p.feet[i];
        const [x, py] = v.at(fx, fy, fz + toe);
        blob(c, oval(x, py, v.width(foot[0], foot[0] * 1.35), foot[1]), footColor, { line, ink: INK, size: foot[0] });
      },
    },
  ];
}

// One flight feather from root to a rounded point: the shared building block of the birds.
export function feather(c, [x0, y0], [x1, y1], width, color, line) {
  const length = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / length) * width, ny = ((x1 - x0) / length) * width;
  const ax = x0 + (x1 - x0) * 0.25, ay = y0 + (y1 - y0) * 0.25;
  const bx = x0 + (x1 - x0) * 0.85, by = y0 + (y1 - y0) * 0.85;
  blob(c, (g) => {
    g.moveTo(x0, y0);
    g.bezierCurveTo(ax + nx, ay + ny, bx + nx, by + ny, x1, y1);
    g.bezierCurveTo(bx - nx, by - ny, ax - nx, ay - ny, x0, y0);
  }, color, { ink: INK, line, size: width * 2 });
}

export const soft = (c, x, y, rx, ry, color) => {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = color; c.fill();
};

// Rosy cheeks on a head; `puff` in the pose inflates them.
export function cheekPart({ rx, rz, y, phi = 0.82, w = 17, color = "rgba(235,100,120,0.42)", fur }) {
  return {
    name: "cheeks", head: true, pivot: [0, y, rz], depth: (v) => (v.cos > -0.45 ? 27 : -91),
    draw(c, { v, p }) {
      for (const side of SIDES) {
        const s = v.surface(side * phi, rx, rz, y);
        if (s.facing < 0.1) continue;
        if (p.puff) blob(c, oval(s.x + side * 8 * v.cos, y + 8, (w + 16) * s.squeeze, w + 12), fur, { line: 5, ink: INK, size: w * 2 });
        soft(c, s.x, y, w * s.squeeze, w * 0.6, color);
      }
    },
  };
}
