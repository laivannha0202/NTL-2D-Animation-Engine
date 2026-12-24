// Pixel-level character checks, run inside the render page by tests/characters.test.mjs.
import { draw, EXPRESSIONS } from "../assets/characters/toon.js";
import { CAST } from "../assets/characters/cast.js";

const W = 1100, H = 900, OX = 550, OY = 760;
const YAWS = [0, 0.75, Math.PI / 2, Math.PI];

const canvas = new OffscreenCanvas(W, H);
const c = canvas.getContext("2d", { willReadFrequently: true });

// Record every solid colour the drawing code asks for.
const used = new Set();
for (const name of ["fillStyle", "strokeStyle"]) {
  const base = Object.getOwnPropertyDescriptor(OffscreenCanvasRenderingContext2D.prototype, name);
  Object.defineProperty(c, name, {
    get: () => base.get.call(c),
    set(value) {
      if (typeof value === "string" && value.startsWith("#")) used.add(value.toLowerCase());
      base.set.call(c, value);
    },
  });
}

function render(ch, options = {}) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  draw(c, ch, { x: OX, y: OY, ...options });
  return c.getImageData(0, 0, W, H).data;
}

function measure(data) {
  const mask = new Uint8Array(W * H);
  let count = 0, left = W, right = -1, top = H, bottom = -1;
  for (let i = 0; i < W * H; i++) {
    // Low enough to count translucent blush, high enough to ignore anti-alias fringes.
    if (data[i * 4 + 3] < 64) continue;
    mask[i] = 1; count++;
    const x = i % W, y = (i / W) | 0;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return { mask, count, left, right, top, bottom };
}

const iou = (a, b) => {
  let both = 0, any = 0;
  for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; any += a[i] | b[i]; }
  return any ? both / any : 1;
};

const hash = (data) => {
  const words = new Uint32Array(data.buffer);
  let h = 2166136261;
  for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words[i], 16777619);
  return h >>> 0;
};

// Shape fitted into a square, aspect preserved, so size does not count as a difference.
function normalised(m, size = 64) {
  const out = new Uint8Array(size * size);
  const span = Math.max(m.right - m.left, m.bottom - m.top) + 1;
  const x0 = (m.left + m.right) / 2 - span / 2, y0 = m.bottom + 1 - span;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = Math.round(x0 + ((x + 0.5) * span) / size), sy = Math.round(y0 + ((y + 0.5) * span) / size);
      if (sx >= 0 && sx < W && sy >= 0 && sy < H) out[y * size + x] = m.mask[sy * W + sx];
    }
  }
  return out;
}

function mirrored(mask) {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const mx = 2 * OX - x;
    if (mx >= 0 && mx < W) out[y * W + mx] = mask[y * W + x];
  }
  return out;
}

const countColor = (data, hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255 && data[i] === r && data[i + 1] === g && data[i + 2] === b) n++;
  return n;
};

// Names of the parts whose pixels differ between two option sets.
const changedParts = (ch, before, after) => ch.parts
  .filter(({ name }) => hash(render(ch, { ...before, only: name })) !== hash(render(ch, { ...after, only: name })))
  .map((part) => part.name)
  .sort();

function inspectCharacter(ch) {
  used.clear();
  const variants = [{}, ...ch.poses, ...(ch.states?.items ?? [])];

  const views = YAWS.map((yaw) => {
    const data = render(ch, { yaw });
    const all = measure(data);
    const crown = measure(render(ch, { yaw, only: ch.crown }));
    return { yaw, pixels: all.count, feet: all.bottom - OY, crown: OY - crown.top, mainColour: countColor(data, ch.palette[0][0]), palette: ch.palette.map(([hex]) => countColor(data, hex)) };
  });

  const faces = Object.keys(EXPRESSIONS).map((face) => render(ch, { face }).slice());
  let closestExpressions = Infinity;
  for (let a = 0; a < faces.length; a++) {
    for (let b = a + 1; b < faces.length; b++) {
      let differing = 0;
      for (let i = 0; i < faces[a].length; i += 4) if (faces[a][i] !== faces[b][i] || faces[a][i + 1] !== faces[b][i + 1]) differing++;
      closestExpressions = Math.min(closestExpressions, differing);
    }
  }

  // Every part must show up somewhere, and its neutral pivot must sit on or near it.
  const neverDrawn = [], strayPivots = [];
  for (const part of ch.parts) {
    let drawn = false;
    for (const { yaw, pose, face } of variants) {
      for (const turn of yaw === undefined ? YAWS : [yaw]) {
        for (const expression of face ? [face] : ["normal", "confused"]) {
          if (!drawn) drawn = measure(render(ch, { yaw: turn, pose, face: expression, only: part.name })).count > 0;
        }
      }
    }
    if (!drawn) neverDrawn.push(part.name);
    const neutral = measure(render(ch, { only: part.name }));
    if (!neutral.count) continue;
    const pivot = typeof part.pivot === "function" ? part.pivot(ch.pose) : part.pivot;
    const x = OX + pivot[0], y = OY + pivot[1], margin = 40;
    if (x < neutral.left - margin || x > neutral.right + margin || y < neutral.top - margin || y > neutral.bottom + margin) strayPivots.push(part.name);
  }

  // Every pose and state at every angle, both to prove it draws and to collect colours.
  for (const { yaw, pose, face } of variants) {
    for (const turn of yaw === undefined ? YAWS : [yaw, -yaw]) render(ch, { yaw: turn, pose, face });
  }
  for (const face of Object.keys(EXPRESSIONS)) for (const yaw of [0, 0.75]) render(ch, { yaw, face });

  // Back to back in 3.75° steps, turning through the front. Fine steps separate a real
  // jump (which no step size hides) from a large part such as a tail sweeping across.
  let previous = measure(render(ch, { yaw: -Math.PI })).mask, worstTurn = 1;
  for (let i = 1; i <= 96; i++) {
    const next = measure(render(ch, { yaw: -Math.PI + (i / 96) * Math.PI * 2 })).mask;
    worstTurn = Math.min(worstTurn, iou(previous, next));
    previous = next;
  }
  // The seam straight behind, reported separately.
  const seam = iou(measure(render(ch, { yaw: Math.PI - 0.001 })).mask, measure(render(ch, { yaw: -Math.PI + 0.001 })).mask);

  const right = measure(render(ch, { yaw: Math.PI / 2 })).mask, leftward = measure(render(ch, { yaw: -Math.PI / 2 })).mask;
  const once = hash(render(ch, { yaw: 0.75 })), twice = hash(render(ch, { yaw: 0.75 }));

  return {
    views, closestExpressions, neverDrawn, strayPivots, worstTurn, seam,
    mirror: iou(right, mirrored(leftward)),
    deterministic: once === twice,
    colours: [...used].sort(),
  };
}

// Share of BIBI's head and body the tail paints over at a given angle (0 while the
// tail is drawn behind them).
function tailCover(bibi, yaw) {
  if (Math.cos(yaw) >= -0.2) return 0;
  const tail = measure(render(bibi, { yaw, only: "tail" })).mask;
  const head = measure(render(bibi, { yaw, only: "head" })).mask;
  const body = measure(render(bibi, { yaw, only: "body" })).mask;
  let covered = 0, total = 0;
  for (let i = 0; i < tail.length; i++) if (head[i] | body[i]) { total++; covered += tail[i]; }
  return covered / total;
}

// Pixels close to a colour, for small-size readability checks.
function near(data, hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 200 && Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) < 30) n++;
  }
  return n;
}

export function inspect() {
  const shapes = CAST.map((ch) => normalised(measure(render(ch))));
  const silhouettes = [];
  for (let a = 0; a < CAST.length; a++) {
    for (let b = a + 1; b < CAST.length; b++) silhouettes.push({ pair: `${CAST[a].id}/${CAST[b].id}`, iou: iou(shapes[a], shapes[b]) });
  }
  const byId = Object.fromEntries(CAST.map((ch) => [ch.id, ch]));
  return {
    characters: Object.fromEntries(CAST.map((ch) => [ch.id, inspectCharacter(ch)])),
    silhouettes,
    bibiTailCover: Array.from({ length: 49 }, (_, i) => tailCover(byId.bibi, (i / 48) * Math.PI * 2)),
    small: {
      // PIPO at half size: mouth-cavity pixels for closed, slightly open and wide.
      beak: [0, 0.35, 1].map((beak) => near(render(byId.pipo, { scale: 0.5, pose: { beak }, only: "beak" }), "#8d3552")),
      // KOKO from behind at about a third of full size: feather pixels of the tail.
      kokoTail: near(render(byId.koko, { scale: 0.35, yaw: Math.PI, only: "tail" }), "#f4e2bd"),
    },
    independent: {
      tail: changedParts(byId.bibi, {}, { pose: { tail: 0.5, tailCurl: 1 } }),
      wings: changedParts(byId.koko, {}, { pose: byId.koko.states.items[1].pose }),
      pipoWings: changedParts(byId.pipo, {}, { pose: { hands: [[-74, -84, 0], [74, -84, 0]] } }),
      beak: changedParts(byId.pipo, { pose: { beak: 0 } }, { pose: { beak: 1 } }),
    },
  };
}
