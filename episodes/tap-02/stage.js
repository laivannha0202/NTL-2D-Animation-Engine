// Shot and drawing helpers of TAP-02.
import { drawRig } from "../../src/engine/rig.js";

// The shots of scene `id`, in the form `scene()` wants, from the storyboard's timeline.
export const shotsFrom = (timeline, id) => timeline().filter((s) => s.scene === id).map((s) => ({
  t: s.local, x: s.cam[0], y: s.cam[1], zoom: s.cam[2], see: s.see,
  ...(s.to && { to: { x: s.to[0], y: s.to[1], zoom: s.to[2] } }),
  ...(s.follow && { follow: s.follow }),
  v: { ...s.v, ...(s.vsee && { see: s.vsee }) },
}));

// Redraw an actor's arms over whatever it is holding.
export function armsOver(c, s, names, t) {
  for (const only of names) drawRig(c, s.ch, { ...s, expression: undefined, t, only });
}
