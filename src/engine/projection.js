// The one place that turns positions into pictures. Everything that draws, frames, places a
// sound or checks a film goes through these functions, so a check can never look somewhere the
// renderer does not draw.
//
// Spaces, from the inside out:
//   rig      [lateral, up, forward] of one character (rig.js view(), locomotion.js toWorld)
//   prop     [x, y] from the prop's own origin (props.js grips and points)
//   ground   [X, Z] on the floor: X as in the world, Z px away from the stage line (0), + is far
//   world    1920 x 1080 picture plane as seen from its middle; what scenes are written in
//   screen   pixels of the output, after the camera
// Draw order (`z` of actors and props) is none of these: it only sorts.
import { clamp } from "./math.js";

export const WORLD = { width: 1920, height: 1080, x: 960, y: 540 };
export const STAGE_LINE = 880; // the ground at Z = 0
export const HORIZON = 730; // height the ground runs toward
const DISTANCE = 900; // from the eye to the stage line: that far away again is half the size

/** Size of things Z px behind the stage line: 1 on it, larger in front of it. */
export const nearness = (Z) => DISTANCE / (DISTANCE + Math.max(Z, -DISTANCE * 0.45));

/** Ground [X, Z] and height `up` above it → world { x, y, k }; `line` is the ground at Z = 0. */
export function project(X, Z = 0, up = 0, line = STAGE_LINE) {
  const k = nearness(Z);
  return { x: WORLD.x + (X - WORLD.x) * k, y: HORIZON + (line - HORIZON) * k - up * k, k };
}
/** World point on the ground → { X, Z, k }: the inverse of `project` at up = 0. */
export function unproject(x, y, line = STAGE_LINE) {
  const k = Math.max((y - HORIZON) / (line - HORIZON), 0.05);
  return { X: WORLD.x + (x - WORLD.x) / k, Z: DISTANCE / k - DISTANCE, k };
}

/** World → screen for a camera from `cameraFor`, rotation included. */
export function toScreen(cam, W, H, x, y) {
  const dx = (x - cam.x) * cam.scale, dy = (y - cam.y) * cam.scale, rot = cam.rot ?? 0;
  if (!rot) return [dx + W / 2, dy + H / 2];
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return [dx * cos - dy * sin + W / 2, dx * sin + dy * cos + H / 2];
}
export function fromScreen(cam, W, H, u, v) {
  const rot = -(cam.rot ?? 0), dx = (u - W / 2) / cam.scale, dy = (v - H / 2) / cam.scale;
  return [cam.x + dx * Math.cos(rot) - dy * Math.sin(rot), cam.y + dx * Math.sin(rot) + dy * Math.cos(rot)];
}

/** How far a camera is zoomed in, against the format's establishing shot. */
export const zoomOf = (cam, W, H) => cam.scale / (H > W ? W / 1100 : W / WORLD.width);

const PIVOT = 790; // where floor meets wall: layers grow from here, so that seam stays shut
/**
 * Where a painted layer sits. `depth` 1 is the stage, 0 infinitely far, above 1 nearer than the
 * stage. A camera that moves carries near layers further; one that moves in enlarges near
 * layers more than far ones, by the share `response` of a true dolly (0: a flat zoom).
 */
export function layerAt(cam, depth, zoom = 1, response = 0) {
  const at = { x: (cam.x - WORLD.x) * (1 - depth), y: (cam.y - WORLD.y) * (1 - depth), k: 1, px: cam.x, py: PIVOT };
  if (!response || depth === 1) return at;
  const far = 1 / Math.max(depth, 0.05), room = Math.max(1 / zoom + far - 1, far * 0.25);
  at.k = clamp(1 + response * (far / room / zoom - 1), 0.72, 1.6);
  return at;
}
/** Sideways slip of the floor per px of depth below or above the stage line, for a camera x. */
export const floorSlip = (cam, share = 1) => (-share * (cam.x - WORLD.x)) / 1500;
