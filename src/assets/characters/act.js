// The series animation library: each character's own idle, gait and actions, built on the
// locked rigs. Every function returns pose fragments; nothing keeps state between frames.
import { clamp, ease, progress } from "../../engine/math.js";
import { gait, blinking, ring, window01 } from "../../engine/anim.js";
import { drawRig } from "../../engine/rig.js";
import { shadow } from "../../engine/draw.js";
import { EXPRESSIONS } from "./toon.js";
import { wings } from "./koko.js";

// Gait character: cycle length and foot lift in local px, body bounce, lean, arm swing.
export const STYLE = {
  bruno: { seed: 1, weight: 1.6, walk: { stride: 150, lift: 26, bounce: 10, lean: 0.05, swing: 46, squash: 0.05 }, run: { stride: 230, lift: 48, bounce: 30, lean: 0.2, swing: 84, squash: 0.11 } },
  bibi: { seed: 2, weight: 0.6, walk: { stride: 90, lift: 22, bounce: 10, lean: 0.08, swing: 30, squash: 0.04 }, run: { stride: 150, lift: 38, bounce: 22, lean: 0.34, swing: 52, squash: 0.08 } },
  koko: { seed: 3, weight: 0.9, walk: { stride: 140, lift: 44, bounce: 6, lean: 0.02, swing: 10, squash: 0.02 }, run: { stride: 230, lift: 74, bounce: 18, lean: 0.18, swing: 0, squash: 0.06 } },
  mimi: { seed: 4, weight: 0.7, walk: { stride: 100, lift: 24, bounce: 18, lean: 0.04, swing: 24, squash: 0.06 }, run: { stride: 170, lift: 34, bounce: 56, lean: 0.14, swing: 44, squash: 0.14 } },
  toro: { seed: 5, weight: 1.2, walk: { stride: 62, lift: 10, bounce: 3, lean: 0.03, swing: 16, squash: 0.015 }, run: { stride: 90, lift: 18, bounce: 8, lean: 0.1, swing: 30, squash: 0.04 } },
  pipo: { seed: 6, weight: 0.3, walk: { stride: 36, lift: 9, bounce: 7, lean: 0.1, swing: 6, squash: 0.08 }, run: { stride: 60, lift: 14, bounce: 14, lean: 0.3, swing: 16, squash: 0.12 } },
  zipp: { seed: 7, weight: 1.0, walk: { stride: 100, lift: 0, bounce: 2, lean: 0.08, swing: 8, squash: 0.01 }, run: { stride: 100, lift: 0, bounce: 4, lean: 0.3, swing: -40, squash: 0.03 } },
};

const sq = (sy) => ({ sx: 1 / Math.sqrt(sy), sy });
const hands = (ch, change) => ch.pose.hands.map((h, i) => change(h, i, i ? 1 : -1));

// Breathing, blinking and each character's own restless part.
export function idle(ch, t) {
  const { seed, weight } = STYLE[ch.id];
  const breathe = 1 + 0.014 * Math.sin((t * 2.6) / weight + seed);
  const pose = { ...sq(breathe), blink: blinking(t, seed), tilt: 0.03 * Math.sin(t * 0.9 + seed) };
  if (ch.id === "bibi") Object.assign(pose, { tail: 0.07 * Math.sin(t * 3.1), tailCurl: 0.2 * Math.sin(t * 1.9) });
  if (ch.id === "mimi") pose.ears = 0.06 + 0.06 * Math.sin(t * 2.2);
  if (ch.id === "koko") pose.hairs = 0.2 * Math.sin(t * 2.4);
  if (ch.id === "pipo") Object.assign(pose, { tilt: Math.floor(t * 1.3 + seed) % 2 ? 0.22 : -0.1, crest: 0.3 * Math.sin(t * 5) });
  if (ch.id === "zipp") pose.antenna = 0.15 * Math.sin(t * 4);
  return pose;
}

/**
 * Walk or run pose after `distance` local px of ground. yaw is the facing; the screen
 * stride is kept exact by compensating for the foreshortening of the turned body.
 */
export function locomote(ch, distance, { run = false, yaw = 1.3, t = 0 } = {}) {
  const s = STYLE[ch.id][run ? "run" : "walk"];
  const cycle = (distance / s.stride) * Math.PI * 2;
  const feet = gait(distance, s.stride, s.lift);
  const side = Math.max(Math.abs(Math.sin(yaw)), 0.55);
  const bob = Math.abs(Math.sin(cycle));
  const pose = {
    feet: ch.pose.feet.map(([lat, y], i) => [lat * 0.8, y - feet[i].up, feet[i].forward / side]),
    lift: ch.id === "zipp" ? 0 : s.bounce * bob,
    lean: s.lean,
    ...sq(1 + s.squash * (bob - 0.6)),
    hands: hands(ch, ([lat, y, fwd], i) => [lat * (run ? 0.86 : 0.94), y - (run ? 16 : 0), fwd + (i ? 1 : -1) * s.swing * Math.cos(cycle)]),
    blink: blinking(t, STYLE[ch.id].seed),
  };
  if (ch.id === "bruno") Object.assign(pose, { flap: run ? 26 + 20 * Math.sin(cycle * 2) : 6 * Math.sin(cycle), tilt: 0.05 * Math.sin(cycle) });
  if (ch.id === "bibi") Object.assign(pose, { tail: (run ? 0.3 : 0.08) + 0.14 * Math.sin(cycle - 1.1), tailCurl: 0.45 * Math.sin(cycle - 1.9), ears: run ? 0.55 : 0.1 });
  if (ch.id === "koko") {
    // Stiff strut when walking; wings beat when running.
    const beat = 0.5 + 0.5 * Math.sin(cycle * 2);
    const state = run ? wings("spread") : wings("fold");
    if (run) state.hands = state.hands.map(([x, y, z]) => [x * (0.86 + 0.14 * beat), y - 70 * beat + 26, z]);
    Object.assign(pose, { ...state, hairs: run ? 0.8 : 0.1, tilt: 0.05 * Math.sin(cycle) });
  }
  if (ch.id === "mimi") pose.ears = (run ? 0.45 : 0.1) + 0.3 * Math.sin(cycle * 2 - 1.4) * (run ? 1 : 0.4);
  if (ch.id === "pipo") Object.assign(pose, { crest: Math.sin(cycle), beak: 0 });
  if (ch.id === "zipp") Object.assign(pose, { feet: ch.pose.feet, spin: distance / 23, antenna: run ? -0.8 + 0.2 * Math.sin(t * 30) : -0.3 });
  return pose;
}

// Flying (PIPO): wings beat about 9 times a second.
export function fly(ch, t) {
  const beat = Math.sin(t * 57);
  return { hands: hands(ch, ([lat, y], i, side) => [side * (68 - Math.abs(beat) * 6), -52 - 34 * beat, 0]), feet: ch.pose.feet.map(([x, y]) => [x * 0.7, y - 8, -8]), crest: -0.4, blink: blinking(t, 6) };
}

// Crouch, launch, fly, land with a squash. Returns lift plus body shape.
// `soft` spreads the release of the crouch over a few frames instead of one.
export function jump(t, t0, airtime, height, soft = false) {
  const air = progress(t, t0, t0 + airtime);
  if (t < t0 - 0.22) return {};
  if (t < t0) return sq(1 - 0.2 * ease.outQuad(progress(t, t0 - 0.22, t0)));
  if (air < 1) {
    const stretch = 1 + 0.16 * Math.abs(1 - 2 * air), release = soft ? progress(t, t0, t0 + 0.1) : 1;
    return { lift: 4 * height * air * (1 - air), ...sq(0.8 + (stretch - 0.8) * release) };
  }
  // `soft`: the body gives over two frames instead of being flat on the first.
  const since = t - t0 - airtime, give = soft ? progress(since, 0, 0.075) : 1;
  return sq(1 + 0.16 * (1 - give) - 0.24 * give * Math.exp(-7 * since) * Math.cos(since * 20));
}

// The little pop-up "what?!": quick squash, hop and a settle.
export function surprise(ch, t, t0, soft = false) {
  const d = t - t0;
  if (d < 0) return {};
  const pose = { ...jump(t, t0 + 0.1, 0.34, 46, soft) };
  const open = window01(t, t0, t0 + 1.4, 0.12, 0.4);
  pose.hands = hands(ch, ([lat, y, fwd], i, side) => [lat + side * 26 * open, y - 86 * open, fwd + 20 * open]);
  if (ch.id === "bibi") Object.assign(pose, { tail: -0.3 * open, ears: -0.2 * open });
  if (ch.id === "mimi") pose.ears = -0.2 * open;
  if (ch.id === "koko") Object.assign(pose, wings("up"), { glasses: 12 * open, hairs: open });
  if (ch.id === "zipp") pose.antenna = ring(t, t0, 5, 3);
  return pose;
}

export function laugh(ch, t) {
  const shake = Math.abs(Math.sin(t * 13));
  const pose = { ...sq(1 + 0.05 * (shake - 0.5)), lift: 6 * shake, tilt: -0.12 + 0.07 * Math.sin(t * 6.5) };
  if (ch.id === "bibi") Object.assign(pose, { tail: 0.18 * Math.sin(t * 13), hands: [[-14, -134, 84], [46, -80, 40]] });
  if (ch.id === "pipo") pose.beak = 0.25 + 0.55 * shake;
  if (ch.id === "koko") pose.hairs = shake;
  return pose;
}

export function angry(ch, t) {
  const stomp = Math.max(0, Math.sin(t * 11));
  const pose = { ...sq(1 - 0.05 * (1 - stomp)), tilt: 0.05 * Math.sin(t * 22), lean: 0.06 };
  pose.feet = ch.pose.feet.map(([lat, y, fwd], i) => [lat, y - (i ? 36 * stomp : 0), fwd]);
  if (ch.id === "koko") Object.assign(pose, wings("hip"), { hairs: 1 });
  if (ch.id === "bruno") pose.puff = true;
  return pose;
}

export function fear(ch, t) {
  const tremble = Math.sin(t * 48);
  const pose = { ...sq(0.93 + 0.012 * tremble), tilt: 0.02 * tremble, hands: hands(ch, ([lat, y], i, side) => [side * 26, y - 30, 70]) };
  if (ch.id === "mimi") pose.ears = 0.85;
  if (ch.id === "bibi") Object.assign(pose, { ears: 0.9, tailCurl: 0.8 });
  if (ch.id === "toro") pose.retract = 0.85;
  return pose;
}

// Tumble and get straight back up (cartoon fall: nobody is hurt).
export function fall(ch, t, t0) {
  const d = t - t0;
  if (d < 0) return {};
  const spin = progress(d, 0, 0.55);
  const up = progress(d, 1.1, 1.5);
  return { roll: -1.5 * ease.inQuad(spin) * (1 - ease.outBack(up)), lift: 90 * Math.sin(Math.PI * spin), ...(d > 0.55 && d < 1.1 ? sq(1 - 0.18 * Math.exp(-6 * (d - 0.55))) : {}) };
}

// Braking skid: lean back, one foot forward.
export function slide(ch, t, t0, t1) {
  const k = window01(t, t0, t1, 0.15, 0.3);
  return { lean: -0.14 * k, ...sq(1 - 0.08 * k), feet: ch.pose.feet.map(([lat, y, fwd], i) => [lat, y, fwd + (i ? 46 : 16) * k]), hands: hands(ch, ([lat, y, fwd], i, side) => [lat + side * 30 * k, y - 60 * k, fwd - 20 * k]) };
}

/**
 * Hand position ([lateral, y, forward]) that lands on screen offset dx, height y (local px
 * from the feet) for a body turned by `yaw`. `near` pushes the hand toward the camera.
 */
export const reach = (yaw, dx, y, near = 20) => [dx * Math.cos(yaw) - near * Math.sin(yaw), y, dx * Math.sin(yaw) + near * Math.cos(yaw)];

// Draw a performing character: contact shadow, then the rig. y is the floor under it.
// `sun` { dx, length, alpha } also throws a soft shadow away from the light.
export function perform(c, ch, { x, y = 880, scale = 1, yaw = 0, face = "normal", pose = {}, t = 0, sun }) {
  const lift = (pose.lift ?? 0) * scale;
  if (sun?.alpha) {
    const tall = ch.height * 3.6 * scale, reach = tall * sun.length, near = (ch.id === "pipo" ? 30 : ch.id === "bibi" ? 62 : 86) * scale;
    const k = clamp(1 - lift / 600, 0.25, 1);
    c.save(); c.fillStyle = `rgba(34,52,96,${sun.alpha * k})`;
    c.beginPath(); c.ellipse(x + sun.dx * (reach / 2 + lift * 0.3), y + 6 + reach * 0.035, near * 0.85 * k + reach / 2, near * 0.2 + reach * 0.045, sun.dx * 0.05, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  shadow(c, x, y, (ch.id === "pipo" ? 34 : ch.id === "bibi" ? 70 : 96) * scale, lift);
  // `face` is an expression name, or an already blended expression.
  drawRig(c, ch, { x, y, scale, yaw, pose, expression: typeof face === "string" ? EXPRESSIONS[face] : face, t });
}

// Later fragments win; squash factors multiply so effects stack.
export function mix(...fragments) {
  const out = {};
  for (const f of fragments) {
    const { sx = 1, sy = 1, lift = 0, ...rest } = f;
    Object.assign(out, rest);
    out.sx = (out.sx ?? 1) * sx;
    out.sy = (out.sy ?? 1) * sy;
    out.lift = (out.lift ?? 0) + lift;
  }
  out.blink = clamp(out.blink ?? 0);
  return out;
}
