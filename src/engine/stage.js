// Camera, parallax, lighting and transitions. Scenes draw in a 1920x1080 world.
import { rand, clamp } from "./math.js";
import { transition } from "./draw.js";
import { floorSlip, layerAt, zoomOf } from "./projection.js";
import { wind } from "./wind.js";

export const GROUND = 880;

function shakeOffset(t, events = []) {
  let x = 0, y = 0;
  for (const [t0, strength] of events) {
    const d = t - t0;
    if (d < 0 || d > 0.6) continue;
    const k = strength * Math.exp(-7 * d), n = Math.floor(t * 30);
    x += (rand(n) - 0.5) * 2 * k;
    y += (rand(n + 57) - 0.5) * 2 * k;
  }
  return [x, y];
}

/** How long a scene's transitions take (seconds): `transitionIn: "iris"` or { type, duration, ... }. */
export const TRANSITION = 0.6;
export const transitionOf = (spec) => (!spec ? null : { duration: TRANSITION, ...(typeof spec === "string" ? { type: spec } : spec) });

// `scene.tuning`: [{ from, to, portrait, dx, dy, zoom }], small corrections measured by
// `npm run improve`; each covers whole shots, so it never moves the picture by itself. `smooth`
// (seconds) calms a shot that trembles: the camera becomes its own average over that long.
export function cameraFor(scene, t, W, H) {
  const portrait = H > W, fix = scene.tuning?.find((f) => f.portrait === portrait && t >= f.from && t < f.to), [sx, sy] = shakeOffset(t, scene.shake);
  let view = plainCamera(scene, t, W, H);
  if (fix?.smooth) {
    const sum = { x: 0, y: 0, scale: 0 }, n = 12;
    for (let i = -n; i <= n; i++) { const v = plainCamera(scene, clamp(t + (i / n) * fix.smooth, fix.from, Math.min(fix.to, scene.duration) - 1e-3), W, H); for (const key of Object.keys(sum)) sum[key] += v[key] / (2 * n + 1); }
    view = { ...view, ...sum };
  }
  view = { ...view, x: view.x + sx, y: view.y + sy };
  return fix ? { ...view, x: view.x + (fix.dx ?? 0), y: view.y + (fix.dy ?? 0), scale: view.scale * (fix.zoom ?? 1) } : view;
}

function plainCamera(scene, t, W, H) {
  const cam = { x: 960, y: 540, zoom: 1, rot: 0, ...scene.camera?.(t) };
  if (H > W) {
    // Portrait: frame a world column around the action; `anchor` is the ground's height.
    const v = { x: cam.x, w: 1100, anchor: 0.7, ...scene.vertical?.(t) };
    const scale = W / v.w;
    // `y`, when a shot gives one, is the height in the middle of the frame.
    return { x: v.x, y: v.y ?? GROUND - (H * (v.anchor - 0.5)) / scale, scale, rot: cam.rot };
  }
  return { x: cam.x, y: cam.y, scale: (W / 1920) * cam.zoom, rot: cam.rot };
}

// Offscreen pictures the size of the output or a share of it, one per nesting level. They are
// cleared before every use, so nothing of one frame reaches another.
const buffers = [];
let nested = 0;
function buffer(W, H) {
  let b = buffers[nested];
  if (!b || b.width !== W || b.height !== H) b = buffers[nested] = new OffscreenCanvas(W, H);
  // A CPU canvas like the stage itself, so every frame is rasterised the same way.
  const s = b.getContext("2d", { willReadFrequently: true });
  s.reset();
  return s;
}

// Blur (px at 1080) of a plane at `depth` for a lens focused on the stage.
const lens = (depth, { back, front }) => (depth < 1 ? back * Math.min(1, (1 - depth) * 2.5) : depth > 1 ? front * Math.min(1, (depth - 1) * 5) : 0);
const depthColor = (depth) => `hsl(${Math.round(260 - 200 * clamp(depth / 1.3))} 80% ${Math.round(25 + 45 * clamp(depth / 1.3))}%)`;

// `step` is the length of one frame in seconds; `before` a picture of the end of the previous
// scene, for a dissolve; `render` the settings of modes.js for a 2.5D picture, undefined for
// 2D; `clear` a colour to start from, which shows wherever nothing is painted.
export function renderFrame(ctx, scene, t, W, H, { step = 1 / 30, before, render, clear } = {}) {
  const cam = cameraFor(scene, t, W, H), zoom = zoomOf(cam, W, H);
  // Restored at the end so no line cap/join/alpha leaks into the next frame.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (clear) { ctx.fillStyle = clear; ctx.fillRect(0, 0, W, H); }
  ctx.translate(W / 2, H / 2);
  ctx.rotate(cam.rot);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  nested = 0;
  const seen = [];
  const g = render ? deepPainter(ctx, scene, { cam, zoom, W, H, render, seen }) : flatPainter(ctx, { cam, W, H });
  scene.draw(g, t);
  g.flush?.();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const lit = scene.lightFor ? scene.lightFor(render) : scene.light;
  if (lit !== false && !render?.debug) {
    const { glow = { color: "255,236,170", alpha: 0.16 }, shade = { color: "20,20,60", alpha: 0.22 } } = lit ?? {};
    const light = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.45, H * 0.45, Math.hypot(W, H) * 0.7);
    light.addColorStop(0, `rgba(${glow.color},${glow.alpha})`);
    light.addColorStop(0.55, `rgba(${glow.color},0)`);
    light.addColorStop(1, `rgba(${shade.color},${shade.alpha})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  }

  const start = transitionOf(scene.transitionIn), end = transitionOf(scene.transitionOut), lens = render && ((paint) => nearLens(ctx, W, H, render, paint));
  if (start) transition(ctx, start.type, clamp(t / start.duration), W, H, scene.irisAt, { ...start, before, lens });
  if (end) transition(ctx, end.type, clamp((scene.duration - step - t) / end.duration), W, H, scene.irisAt, { ...end, leaving: true, lens });
  if (render?.debug === "layers") legend(ctx, seen, cam, zoom, W, H);
  ctx.restore();
}

// Something passing right in front of the lens: out of focus, and drawn along its way by speed.
function nearLens(c, W, H, render, paint) {
  const k = render.buffer, w = Math.round(W * k), h = Math.round(H * k), s = buffer(w, h);
  nested++;
  s.setTransform(new DOMMatrix([w / W, 0, 0, h / H, 0, 0]).multiply(c.getTransform()));
  paint(s);
  const smear = buffer(w, h), long = 0.022 * w;
  nested--;
  // An even average of copies along the way it moves.
  for (let i = 0; i < 5; i++) { smear.globalAlpha = 1 / (i + 1); smear.drawImage(s.canvas, (i / 4 - 0.5) * long, 0); }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = `blur(${((3 * Math.min(W, H)) / 1080).toFixed(2)}px)`;
  const pad = Math.ceil(long / k);
  c.drawImage(smear.canvas, -pad, -pad, W + pad * 2, H + pad * 2);
  c.restore();
}

function flatPainter(c, view) {
  const { cam, W, H } = view;
  const g = {
    c,
    portrait: H > W,
    // depth 1 moves with the camera, depth 0 is infinitely far.
    layer(depth, paint) {
      const at = layerAt(cam, depth);
      c.save();
      c.translate(at.x, at.y);
      paint(c);
      c.restore();
    },
    ground: (paint) => g.layer(1, paint),
    // Paint out of focus by `px` screen pixels at full size: the plane the lens is not on.
    soft(px, paint) {
      const radius = (px * Math.min(W, H)) / 1080;
      if (radius < 0.3) return paint(g);
      const s = buffer(W, H);
      nested++;
      s.setTransform(c.getTransform());
      paint(flatPainter(s, view));
      nested--;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.filter = `blur(${radius.toFixed(2)}px)`;
      // A little larger than the frame, so the blur has no pale border.
      c.drawImage(s.canvas, -radius, -radius, W + radius * 2, H + radius * 2);
      c.restore();
    },
  };
  return g;
}

function deepPainter(c, scene, { cam, zoom, W, H, render, seen }) {
  // Consecutive layers equally out of focus share one small buffer: { s, blur }.
  let far = null;
  const flush = () => {
    if (!far) return;
    const { s, blur, from: top } = far, radius = (blur * Math.min(W, H)) / 1080;
    far = null;
    let from = s.canvas;
    if (radius >= 0.3) {
      // Blurred while still small: a quarter of the pixels, and enlarging softens the rest.
      const small = buffer(from.width, from.height);
      const y = Math.floor(top * render.buffer);
      small.filter = `blur(${(radius * render.buffer * 0.85).toFixed(2)}px)`;
      small.drawImage(from, 0, y, from.width, from.height - y, 0, y, from.width, from.height - y);
      from = small.canvas;
    }
    nested--;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    // Only the rows it reaches; the last pixels go a little past the edge, so no pale border.
    const y = Math.floor(top * render.buffer), rows = from.height - y, sx = (W + radius * 2) / from.width, sy = (H + radius * 2) / from.height;
    c.drawImage(from, 0, y, from.width, rows, -radius, y * sy - radius, from.width * sx, rows * sy);
    c.restore();
  };
  const blurred = (blur, draw, from = 0) => {
    if (far && Math.abs(far.blur - blur) > 0.35) flush();
    if (!far) {
      const w = Math.round(W * render.buffer), h = Math.round(H * render.buffer), s = buffer(w, h);
      nested++;
      s.setTransform(new DOMMatrix([w / W, 0, 0, h / H, 0, 0]).multiply(c.getTransform()));
      far = { s, blur, from };
    }
    far.from = Math.min(far.from, from);
    draw(far.s);
  };
  const g = {
    c, cam, zoom,
    portrait: H > W,
    deep: render,
    air: render.air ? (t, x) => wind(t, x, render.air * (scene.wind ?? 1)) : undefined,
    // Close shots let the distance fall out of focus; what is right in front of the lens is
    // never quite sharp.
    focus: { back: render.focus * clamp((zoom - 1.2) * 2.4, 0, 3), front: render.focus * (2 + clamp((zoom - 1) * 2, 0, 3)) },
    // `top`: the highest world y anything in it reaches. A layer below the picture is skipped.
    layer(depth, paint, { top } = {}) {
      const at = layerAt(cam, depth, zoom, render.parallax), blur = lens(depth, g.focus);
      const from = top === undefined || cam.rot ? 0 : Math.max(0, ((top + at.y - at.py) * at.k + at.py - cam.y) * cam.scale + H / 2 - 12);
      seen.push({ depth, ...at, culled: from >= H });
      if (from >= H) return;
      const draw = (to) => {
        to.save();
        if (at.k !== 1) { to.translate(at.px, at.py); to.scale(at.k, at.k); to.translate(-at.px, -at.py); }
        to.translate(at.x, at.y);
        paint(to);
        to.restore();
      };
      if (render.debug === "depth") { flush(); blurred(0, (to) => { draw(to); flat(to, depthColor(depth)); }); return flush(); }
      if (blur < 0.6) { flush(); draw(c); } else blurred(blur, draw, from);
    },
    // The floor itself: it recedes, so what is near the viewer passes faster than what is far.
    ground(paint) {
      const slip = floorSlip(cam, render.ground);
      g.layer(1, (to) => { to.transform(1, 0, slip, 1, -slip * FLOOR_AXIS, 0); paint(to); });
    },
    // Depth decides how much of `px` each layer gets.
    soft(px, paint) {
      const kept = g.focus;
      g.focus = { back: Math.max(kept.back, px), front: Math.max(kept.front, px) };
      paint(g);
      flush();
      g.focus = kept;
    },
    flush,
  };
  return g;
}
// Where the receding floor stands still: between the rows characters walk in.
const FLOOR_AXIS = 890;

function flat(c, color) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-atop"; c.fillStyle = color; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
}
// What every layer did in this frame: depth, how far the camera carried it, its own zoom.
function legend(c, seen, cam, zoom, W, H) {
  const size = Math.round(Math.min(W, H) / 42), rows = seen.filter((l, i) => seen.findIndex((o) => o.depth === l.depth) === i);
  c.font = `${size}px monospace`; c.textBaseline = "top";
  const lines = [`camera ${cam.x.toFixed(0)},${cam.y.toFixed(0)} zoom ${zoom.toFixed(2)}`, ...rows.map((l) => `layer ${l.depth}  shift ${l.x.toFixed(0)},${l.y.toFixed(0)}  size ${l.k.toFixed(3)}${l.culled ? "  culled" : ""}`)];
  c.fillStyle = "rgba(20,16,40,0.7)"; c.fillRect(0, 0, size * 24, (lines.length + 1) * size * 1.3);
  lines.forEach((text, i) => {
    const y = size * (0.5 + i * 1.3);
    if (i) { c.fillStyle = depthColor(rows[i - 1].depth); c.fillRect(size * 0.4, y, size * 0.8, size * 0.8); }
    c.fillStyle = "#fff"; c.fillText(text, size * 1.6, y);
  });
}
