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

export function cameraFor(scene, t, W, H) {
  const cam = { x: 960, y: 540, zoom: 1, rot: 0, ...scene.camera?.(t) };
  const [sx, sy] = shakeOffset(t, scene.shake);
  if (H > W) {
    // Portrait: frame a world column around the action; `anchor` is the ground's height.
    const v = { x: cam.x, w: 1100, anchor: 0.7, ...scene.vertical?.(t) };
    const scale = W / v.w;
    return { x: v.x + sx, y: GROUND - (H * (v.anchor - 0.5)) / scale + sy, scale, rot: cam.rot };
  }
  return { x: cam.x + sx, y: cam.y + sy, scale: (W / 1920) * cam.zoom, rot: cam.rot };
}

export function renderFrame(ctx, scene, t, W, H) {
  const cam = cameraFor(scene, t, W, H);
  // Restored at the end so no line cap/join/alpha leaks into the next frame.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2);
  ctx.rotate(cam.rot);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  const g = {
    c: ctx,
    portrait: H > W,
    // depth 1 moves with the camera, depth 0 is infinitely far.
    layer(depth, paint) {
      ctx.save();
      ctx.translate((cam.x - 960) * (1 - depth), (cam.y - 540) * (1 - depth));
      paint(ctx);
      ctx.restore();
    },
  };
  scene.draw(g, t);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (scene.light !== false) {
    const light = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.45, H * 0.45, Math.hypot(W, H) * 0.7);
    light.addColorStop(0, "rgba(255,236,170,0.16)");
    light.addColorStop(0.55, "rgba(255,236,170,0)");
    light.addColorStop(1, "rgba(20,20,60,0.22)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
  }

  const TD = 0.6;
  if (scene.transitionIn) transition(ctx, scene.transitionIn, clamp(t / TD), W, H, scene.irisAt);
  if (scene.transitionOut) transition(ctx, scene.transitionOut, clamp((scene.duration - 1 / 30 - t) / TD), W, H, scene.irisAt);
  ctx.restore();
}
