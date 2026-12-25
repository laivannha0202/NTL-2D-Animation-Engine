// Camera, parallax, lighting and transitions. Scenes draw in a 1920x1080 world.
import { rand, clamp } from "./math.js";
import { transition } from "./draw.js";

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
// `npm run improve`; each covers whole shots, so it never moves the picture by itself.
function tuned(view, scene, t, portrait) {
  const fix = scene.tuning?.find((f) => f.portrait === portrait && t >= f.from && t < f.to);
  return fix ? { ...view, x: view.x + (fix.dx ?? 0), y: view.y + (fix.dy ?? 0), scale: view.scale * (fix.zoom ?? 1) } : view;
}

export function cameraFor(scene, t, W, H) {
  const cam = { x: 960, y: 540, zoom: 1, rot: 0, ...scene.camera?.(t) };
  const [sx, sy] = shakeOffset(t, scene.shake);
  if (H > W) {
    // Portrait: frame a world column around the action; `anchor` is the ground's height.
    const v = { x: cam.x, w: 1100, anchor: 0.7, ...scene.vertical?.(t) };
    const scale = W / v.w;
    // `y`, when a shot gives one, is the height in the middle of the frame.
    return tuned({ x: v.x + sx, y: (v.y ?? GROUND - (H * (v.anchor - 0.5)) / scale) + sy, scale, rot: cam.rot }, scene, t, true);
  }
  return tuned({ x: cam.x + sx, y: cam.y + sy, scale: (W / 1920) * cam.zoom, rot: cam.rot }, scene, t, false);
}

let softCanvas;

// `step` is the length of one frame in seconds; `before` a picture of the end of the previous
// scene, for a dissolve.
export function renderFrame(ctx, scene, t, W, H, { step = 1 / 30, before } = {}) {
  const cam = cameraFor(scene, t, W, H);
  // Restored at the end so no line cap/join/alpha leaks into the next frame.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2);
  ctx.rotate(cam.rot);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  const painter = (c) => ({
    c,
    portrait: H > W,
    // depth 1 moves with the camera, depth 0 is infinitely far.
    layer(depth, paint) {
      c.save();
      c.translate((cam.x - 960) * (1 - depth), (cam.y - 540) * (1 - depth));
      paint(c);
      c.restore();
    },
    // Paint out of focus by `px` screen pixels at full size: the plane the lens is not on.
    soft(px, paint) {
      const radius = (px * Math.min(W, H)) / 1080;
      if (radius < 0.3) return paint(this);
      softCanvas ??= new OffscreenCanvas(1, 1);
      softCanvas.width = W; softCanvas.height = H;
      const s = softCanvas.getContext("2d", { willReadFrequently: true });
      s.setTransform(c.getTransform());
      paint(painter(s));
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.filter = `blur(${radius.toFixed(2)}px)`;
      // A little larger than the frame, so the blur has no pale border.
      c.drawImage(softCanvas, -radius, -radius, W + radius * 2, H + radius * 2);
      c.restore();
    },
  });
  scene.draw(painter(ctx), t);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (scene.light !== false) {
    const { glow = { color: "255,236,170", alpha: 0.16 }, shade = { color: "20,20,60", alpha: 0.22 } } = scene.light ?? {};
    const light = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.45, H * 0.45, Math.hypot(W, H) * 0.7);
    light.addColorStop(0, `rgba(${glow.color},${glow.alpha})`);
    light.addColorStop(0.55, `rgba(${glow.color},0)`);
    light.addColorStop(1, `rgba(${shade.color},${shade.alpha})`);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  }

  const start = transitionOf(scene.transitionIn), end = transitionOf(scene.transitionOut);
  if (start) transition(ctx, start.type, clamp(t / start.duration), W, H, scene.irisAt, { ...start, before });
  if (end) transition(ctx, end.type, clamp((scene.duration - step - t) / end.duration), W, H, scene.irisAt, { ...end, leaving: true });
  ctx.restore();
}
