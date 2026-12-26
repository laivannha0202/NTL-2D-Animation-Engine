// The performance layer behind every directed scene: fixed-length arms, eased state blends
// with anticipation, overshoot and settle, living idles, eye tracking, soft expression
// changes, and sound events produced by the same data that moves the body.
// `motion: 3` adds planted feet with knees, the eyes → head → body gaze chain and body
// accents from the legs. Everything is a pure function of time.
import { kf, clamp, lerp, ease, progress, rand } from "../engine/math.js";
import { smooth, travel, ring, blinking, step, window01 } from "../engine/anim.js";
import { solveArm } from "../engine/ik.js";
import { CAST } from "../assets/characters/cast.js";
import { STYLE, locomote } from "../assets/characters/act.js";
import { EXPRESSIONS, shoulderAt } from "../assets/characters/toon.js";
import { LIMITS, shape } from "./comedy.js";
import { applyContacts } from "./contact.js";
import { LEGS, planSteps, stepsAt, lockFeet, lastFootfall, locomotionState, bodyAccent, toRig, toWorld } from "./locomotion.js";
import { gripWeight } from "./props.js";
import { project } from "../engine/projection.js";
import { wind } from "../engine/wind.js";

const CHARACTERS = Object.fromEntries(CAST.map((c) => [c.id, c]));
const FLOOR = 880;
export const FPS = 30;
export const snap = (t) => Math.round(t * FPS) / FPS;

// Shoulders in rig space and the total arm length (upper + forearm). Birds have wings:
// their length is the farthest a wing tip may sit from the wing root.
export const ARMS = {
  bruno: { shoulder: [78, -166], length: 104 },
  bibi: { shoulder: [38, -100], length: 62 },
  mimi: { shoulder: [44, -134], length: 78 },
  toro: { shoulder: [56, -98], length: 66 },
  zipp: { shoulder: [66, -108], length: 66 },
  koko: { shoulder: [54, -226], length: 135, wing: true },
  pipo: { shoulder: [33, -39], length: 46, wing: true },
};

// --- Easing ------------------------------------------------------------------

/**
 * Weight of a move over time: dips below zero (anticipation), rushes past one
 * (overshoot), holds, eases out and rings once (settle). Position and speed are both
 * continuous, so nothing starts or stops with a jolt.
 */
export function envelope(t, t0, t1, { rise = 0.3, fall = 0.36, anticipate = 0.14, overshoot = 1.5 } = {}) {
  const lead = anticipate ? 0.18 : 0;
  if (t < t0 - lead) return 0;
  if (t < t0) return -anticipate * ease.inOutSine((t - t0 + lead) / lead);
  if (t < t1) {
    const p = clamp((t - t0) / rise), s = p * p * p * (p * (p * 6 - 15) + 10);
    return -anticipate + (1 + anticipate) * (s + overshoot * 0.3 * p * Math.sin(Math.PI * p) ** 2);
  }
  if (t < t1 + fall) return 1 - ease.inOutSine((t - t1) / fall);
  const p = (t - t1 - fall) / 0.3;
  return p < 1 ? -0.06 * Math.sin(Math.PI * p) ** 2 : 0;
}

// Smooth deterministic noise in [-1, 1]: nothing repeats on a fixed beat.
export function noise(t, seed) {
  const i = Math.floor(t), f = smooth(t - i);
  return lerp(rand(i + seed * 131.7), rand(i + 1 + seed * 131.7), f) * 2 - 1;
}

// Hands travel on arcs around the shoulder instead of straight through the body. When
// the two directions nearly oppose, the arc swings out to the side, so it never flips.
function arc(shoulder, from, to, w) {
  const a = from.map((v, i) => v - shoulder[i]), b = to.map((v, i) => v - shoulder[i]);
  const la = Math.hypot(...a) || 1, lb = Math.hypot(...b) || 1;
  const ua = a.map((v) => v / la), ub = b.map((v) => v / lb);
  const apart = (1 - ua.reduce((sum, v, i) => sum + v * ub[i], 0)) / 2;
  const out = [Math.sign(shoulder[0]) * 1.3 * apart, 0, 0.7 * apart];
  const mixed = ua.map((v, i) => (1 - w) * v + w * ub[i] + 2 * w * (1 - w) * out[i]);
  const lm = Math.hypot(...mixed) || 1, radius = lerp(la, lb, clamp(w, -0.2, 1.15));
  return mixed.map((v, i) => shoulder[i] + (v / lm) * radius);
}

// --- Hands on props ------------------------------------------------------------

// Where the shoulder of hand `i` is on screen.
const shoulderWorld = (state, i) => {
  const { shoulder: [lat, sy] } = ARMS[state.who], [u, y, f] = shoulderAt(state.pose, i, [(i ? 1 : -1) * lat, sy, 0]);
  return toWorld(state, u * Math.cos(state.yaw) + f * Math.sin(state.yaw), y);
};

/**
 * Bend toward what the hands are about to touch: lean over, and go down for what is low. The
 * least that brings every grip within arm's length, or whatever comes nearest. Feet are planted
 * afterwards, so the knees take it up.
 */
function stoop(state, grips) {
  const { who, pose, scale, ch, yaw } = state, reach = ARMS[who].length * 0.985 * scale;
  const sin = Math.sin(yaw), base = { lift: pose.lift ?? 0, lean: pose.lean ?? 0 };
  const low = Math.max(...grips.map((g) => g.at[1] - shoulderWorld(state, g.i)[1])) / reach;
  const down = ch.height * 0.62 * smooth(clamp(low)), way = clamp(grips.reduce((sum, g) => sum + g.at[0] - state.x, 0) / (40 * scale), -1, 1);
  const bend = (k) => {
    pose.lift = base.lift - down * k;
    pose.lean = Math.abs(sin) > 0.25 ? clamp(base.lean + (0.24 * k * way) / sin, Math.min(base.lean, ch.limits.lean[0]), Math.max(base.lean, ch.limits.lean[1])) : base.lean;
  };
  // Each hand asks for its own share, by how much it is already holding on.
  let most = 0;
  for (const { i, w, at } of grips) {
    const short = (k) => { bend(k); const [x, y] = shoulderWorld(state, i); return Math.hypot(at[0] - x, at[1] - y) - reach; };
    let k = 0, miss = short(0);
    for (let n = 1; n <= 16 && miss > 0; n++) {
      const next = short(n / 16);
      if (next >= miss) break;
      // Between two tries the shortfall is all but straight.
      k = next <= 0 ? (n - 1 + miss / (miss - next)) / 16 : n / 16;
      miss = next;
    }
    most = Math.max(most, k * w);
  }
  bend(most);
  return most;
}

// Put each hand on its grip: exactly where the arm is long enough, as near as it can otherwise.
function grasp(state, grips) {
  const { who, pose, yaw, scale } = state, { shoulder: [lat, sy], length: bones } = ARMS[who], cos = Math.cos(yaw), sin = Math.sin(yaw);
  pose.hands = pose.hands.map((h) => [...h]);
  for (const { i, w, at } of grips) {
    // ZIPP's arms telescope as far as the act lets them.
    const length = bones + (pose.stretch?.[i] ?? 0), root = shoulderAt(pose, i, [(i ? 1 : -1) * lat, sy, 0]), [u, v] = toRig(state, ...at);
    const ru = root[0] * cos + root[2] * sin, rd = root[2] * cos - root[0] * sin, flat = Math.hypot(u - ru, v - root[1]);
    // The view fixes two coordinates of the hand; depth is free, so keep the arm in front.
    const most = length * 0.995, least = ARMS[who].wing ? 0 : length * 0.36;
    const far = Math.sqrt(Math.max(0, most ** 2 - flat ** 2)), close = Math.sqrt(Math.max(0, least ** 2 - flat ** 2));
    const wanted = pose.hands[i][2] * cos - pose.hands[i][0] * sin - rd;
    const depth = rd + clamp(Math.max(wanted, close), -far * 0.5, far);
    pose.hands[i] = arc(root, pose.hands[i], [u * cos - depth * sin, v, u * sin + depth * cos], w);
  }
  state.grips = grips.map(({ i, w, at, prop }) => { const [x, y] = handWorld(state, i); return { prop, hand: i, w, miss: Math.hypot(x - at[0], y - at[1]) / scale }; });
}

// Seconds a face takes to change its mind, how quickly the arms get going (1 = average) and
// how the body rings after a stop [swings a second, damping]. `motion: 3` only.
export const MANNER = {
  bruno: { face: 0.32, tempo: 1.18, ring: [1.9, 3.8] },
  bibi: { face: 0.17, tempo: 0.8, ring: [3.3, 5.5] },
  koko: { face: 0.2, tempo: 0.88, ring: [3, 8] },
  mimi: { face: 0.28, tempo: 1, ring: [2.4, 4.5] },
  toro: { face: 0.44, tempo: 1.35, ring: [1.6, 6] },
  pipo: { face: 0.13, tempo: 0.75, ring: [4, 6] },
  zipp: { face: 0.1, tempo: 0.8, ring: [4.5, 9] },
};

const DEFAULTS = { sx: 1, sy: 1 };
const lerpAny = (a, b, w) => (Array.isArray(b) ? b.map((v, i) => lerpAny(a?.[i] ?? 0, v, w)) : lerp(a ?? 0, b, w));

// Move `pose` toward `fragment` by weight w. lift adds and sx/sy multiply so layers stack.
function blend(who, pose, fragment, w) {
  if (w === 0) return pose;
  const out = { ...pose }, arms = ARMS[who], [lat, y] = arms.shoulder;
  for (const [key, value] of Object.entries(fragment)) {
    if (value === undefined) continue;
    if (key === "contacts") out.contacts = [...(out.contacts ?? []), ...value.flatMap((c, i) => (c && w > 0 ? [{ ...c, i, w: clamp(w) }] : []))];
    else if (key === "lift") out.lift = (out.lift ?? 0) + value * w;
    else if (key === "sx" || key === "sy") out[key] = (out[key] ?? 1) * lerp(1, value, w);
    else if (key === "blink") out.blink = Math.max(out.blink ?? 0, value * clamp(w));
    else if (key === "hands") out.hands = value.map((h, i) => arc([(i ? 1 : -1) * lat, y, 0], pose.hands[i], h, w));
    else if (typeof value === "number" || Array.isArray(value)) out[key] = lerpAny(pose[key] ?? DEFAULTS[key], value, w);
    else if (w > 0.5) out[key] = value;
  }
  return out;
}

// --- Idle, walking, flying ---------------------------------------------------

const PERSONA = {
  bruno: { rate: 0.45, sway: 5, head: 0.05 },
  bibi: { rate: 1.5, sway: 4, head: 0.09 },
  koko: { rate: 0.55, sway: 3, head: 0.035 },
  mimi: { rate: 0.9, sway: 5, head: 0.08 },
  toro: { rate: 0.3, sway: 3, head: 0.035 },
  pipo: { rate: 1.3, sway: 2, head: 0.24 },
  zipp: { rate: 0.8, sway: 2.5, head: 0.05 },
};

function idle(ch, t) {
  const { seed, weight } = STYLE[ch.id], { rate, sway, head } = PERSONA[ch.id];
  const n = (k, speed = 1) => noise(t * rate * speed + k * 7.3, seed + k);
  const breathe = 1 + 0.017 * Math.sin((t * 2.5) / weight + n(1, 0.5));
  // PIPO's head snaps from angle to angle; everyone else drifts.
  const tilt = ch.id === "pipo" ? lerp(noise(Math.floor(t * 1.4), 9), noise(Math.floor(t * 1.4) + 1, 9), smooth(clamp(((t * 1.4) % 1) * 5 - 4))) : n(2, 0.8);
  const pose = {
    ...ch.pose,
    sx: 1 / Math.sqrt(breathe), sy: breathe, lift: 0, lean: 0.012 * n(3, 0.7), roll: 0, tilt: head * tilt,
    blink: blinking(t, seed), look: [0, 0], headYaw: 0,
    hands: ch.pose.hands.map(([x, y, z], i) => [x + sway * n(4 + i, 1.2), y + sway * n(6 + i, 1.4), z]),
  };
  if (ch.id === "bibi") Object.assign(pose, { tail: 0.13 * n(8, 1.1), tailCurl: 0.3 * n(9, 0.8), ears: 0.2 * Math.max(0, n(10, 1.6)) });
  if (ch.id === "mimi") pose.ears = 0.08 + 0.1 * n(8, 1.3);
  if (ch.id === "koko") Object.assign(pose, { hairs: 0.25 * n(8, 1.5), spread: [0, 0], bend: [16, 16] });
  if (ch.id === "pipo") pose.crest = 0.35 * n(8, 2);
  if (ch.id === "zipp") pose.antenna = 0.2 * n(8, 1.6);
  return pose;
}

// Relaxed arms hang nearly straight: idle and walking hands sit at almost full length.
function relax(who, pose) {
  const { shoulder: [lat, y], length, wing } = ARMS[who];
  if (wing) return pose;
  return {
    ...pose,
    hands: pose.hands.map((h, i) => {
      const root = [(i ? 1 : -1) * lat, y, 0], d = h.map((v, j) => v - root[j]), l = Math.hypot(...d) || 1;
      return d.map((v, j) => root[j] + (v / l) * length * 0.93);
    }),
  };
}

const speedAt = (keys, t) => travel(t, keys).speed;
// How much of the walk pose applies: eases in and out instead of switching.
function walking(keys, t, gently) {
  let sum = 0;
  if (gently) {
    // A move that starts at full speed still takes the arms seven frames to join.
    for (let i = -3; i <= 3; i++) sum += clamp(Math.abs(speedAt(keys, t + i * 0.035)) / 150);
    return smooth(sum / 7);
  }
  for (let i = -3; i <= 3; i++) sum += Math.abs(speedAt(keys, t + i * 0.035));
  return smooth(clamp(sum / 7 / 150));
}
// Moments the actor comes to rest, for the follow-through after a stop.
const stops = (keys) => keys.slice(1).filter(([, x], i) => Math.abs(x - keys[i][1]) > 30 && (keys[i + 2] === undefined || Math.abs(keys[i + 2][1] - x) < 8)).map(([t]) => t);

const airAt = (actor, t) => (actor.air ? kf(t, actor.air) : 0);
export const FLAP_HZ = 4;

// 1 while PIPO sits on something above the floor (`perch: [[from, to]]`).
const perched = (actor, t) => (actor.perch ?? []).reduce((most, [a, b]) => Math.max(most, window01(t, a, b - 0.2, 0.2, 0.2)), 0);

// PIPO in the air: readable 4 Hz beats, body bobbing against the wings, a flare to land.
function flight(pose, actor, t) {
  const air = airAt(actor, t), w = smooth(clamp(air / 90)) * (1 - perched(actor, t));
  if (!w) return pose;
  const falling = clamp((airAt(actor, t - 0.06) - airAt(actor, t + 0.06)) / 24);
  const flare = falling * (1 - smooth(clamp((air - 40) / 160)));
  const beat = Math.sin(t * Math.PI * 2 * FLAP_HZ);
  const angle = lerp(0.15 + 0.85 * beat, 1.05 + 0.2 * beat, flare);
  const [lat, y] = ARMS.pipo.shoulder;
  return blend("pipo", pose, {
    hands: [-1, 1].map((side) => [side * (lat + 42 * Math.cos(angle)), y - 42 * Math.sin(angle), 0]),
    feet: [[-10, -12, -8 + 22 * flare], [10, -12, -8 + 22 * flare]],
    lift: -7 * Math.sin(t * Math.PI * 2 * FLAP_HZ - 0.7),
    lean: 0.18 * (1 - flare) - 0.14 * flare,
    crest: -0.5,
  }, w);
}

// --- One actor at time t -----------------------------------------------------

function expression(keys, t, seconds = 0.26) {
  const list = typeof keys === "string" || keys === undefined ? [[0, keys ?? "normal"]] : keys;
  let i = 0;
  while (i + 1 < list.length && list[i + 1][0] <= t) i++;
  const next = EXPRESSIONS[list[i][1]], p = i ? progress(t, list[i][0], list[i][0] + seconds) : 1;
  if (p >= 1) return { face: next, blink: 0 };
  const prev = EXPRESSIONS[list[i - 1][1]], w = ease.inOutSine(p);
  const face = { ...(p < 0.5 ? prev : next) };
  for (const key of ["size", "pupil", "lid", "brow", "raise"]) face[key] = lerpAny(prev[key], next[key], w);
  // A half blink hides the moment the mouth and eyelid shape change.
  return { face, blink: clamp(1 - Math.abs(p - 0.5) / 0.3) };
}

// Where the eyes go. `target(name, t)` gives the screen position of anything watchable.
function gaze(actor, ch, t, target, x, y) {
  if (!actor.watch) return [0, 0];
  let dx = 0, dy = 0;
  // Averaging the recent past makes the eyes lag and settle like real attention.
  for (let i = 0; i < 6; i++) {
    const at = Math.max(0, t - i * 0.05);
    const name = actor.watch.findLast(([from]) => from <= at)?.[1];
    if (!name) continue;
    const [tx, ty] = target(name, at);
    dx += clamp((tx - x) / 280, -1, 1);
    dy += clamp((ty - (y - ch.height * 2.6)) / 240, -1, 1);
  }
  return [dx / 6, dy / 6];
}

const keysOf = (value) => (Array.isArray(value) ? value : [[0, value]]);
const track = (t, value, fallback) => (value === undefined ? fallback : Array.isArray(value) ? kf(t, value) : value);

/**
 * Where an actor stands: { x, y, k } in the world. `depth` keys (px behind the stage line, + is
 * farther) put it on the receding floor, where it also gets smaller; without them `y` is the
 * height of its feet and k is 1.
 */
export function placeOf(actor, t) {
  const x = kf(t, keysOf(actor.x));
  if (actor.depth === undefined) return { x, y: track(t, actor.y, FLOOR), k: 1 };
  return project(x, track(t, actor.depth), 0, track(t, actor.y, FLOOR));
}

function facing(spec, keys, t) {
  if (spec.yaw !== undefined) return track(t, spec.yaw);
  if (spec.depth !== undefined) return heading(spec, keys, t);
  // Automatic: face the way you walk, turn through the front, rest half turned.
  let sum = 0;
  for (let i = -5; i <= 5; i++) {
    const at = Math.max(0, t + i * 0.06);
    const speed = speedAt(keys, at);
    if (Math.abs(speed) > 25) sum += Math.sign(speed) * 1.25;
    else {
      let way = spec.look ?? 1;
      const before = keys.filter(([k]) => k <= at);
      if (spec.look === undefined) for (let j = 1; j < before.length; j++) if (before[j][1] !== before[j - 1][1]) way = Math.sign(before[j][1] - before[j - 1][1]);
      sum += way * (spec.who === "bibi" ? 0.6 : 0.45);
    }
  }
  return sum / 11;
}

// On the receding floor a body faces the way it goes: toward the viewer, away, or across.
function heading(spec, keys, t) {
  const far = keysOf(spec.depth), way = (at) => [speedAt(keys, at), speedAt(far, at)];
  let u = 0, v = 0;
  for (let i = -5; i <= 5; i++) {
    const at = Math.max(0, t + i * 0.06), [dx, dz] = way(at), speed = Math.hypot(dx, dz);
    if (speed > 25) { u += (dx / speed) * 0.95; v += -dz / speed + 0.3; continue; }
    // At rest: half turned toward where it was going, never with its back to the viewer.
    const ends = [...keys, ...far].map(([k]) => k).filter((k) => k <= at + 0.01).sort((a, b) => b - a), last = ends.map((k) => way(Math.max(0, k - 0.12))[0]).find((dx) => Math.abs(dx) > 10);
    u += Math.sin(spec.look ?? (Math.sign(last ?? 1) * 0.5)); v += Math.cos(spec.look ?? 0.5);
  }
  return Math.atan2(u, v);
}

// Walk or run is decided per keyframe segment, and the gait phase accumulates across
// segments, so changing pace never makes the feet jump.
// Fastest gait cycles per second that still read as legs and arms rather than a blur.
const CADENCE = { walk: 2, run: 2.8 };
function stride(actor, keys, t) {
  const limit = (actor.runAt ?? (actor.who === "toro" ? 200 : 260)) * (actor.scale ?? 1) * 0.75;
  const scale = actor.scale ?? 1, style = STYLE[actor.who];
  let cycles = 0, run = Boolean(actor.run);
  for (let i = 1; i < keys.length; i++) {
    const [t0, x0] = keys[i - 1], [t1, x1, easing] = keys[i];
    // walking() looks 0.1 s ahead, so the gait has to be chosen that early too.
    if (t <= t0 - 0.11) break;
    if (easing === "hold") continue;
    const fast = actor.run ?? Math.abs(x1 - x0) / Math.max(t1 - t0, 0.001) > limit;
    // Looking ahead must not count ground the segment has not started covering.
    const moved = Math.abs((t >= t1 ? x1 : t <= t0 ? x0 : kf(t, keys)) - x0);
    const gait = fast ? "run" : "walk", length = style[gait].stride * scale;
    // A sprint takes longer strides instead of faster ones (eased moves peak at 1.6x).
    const whole = Math.abs(x1 - x0) / length, most = (CADENCE[gait] * (t1 - t0)) / 1.6;
    cycles += (moved / length) * (whole > most ? most / whole : 1);
    // A segment that goes nowhere keeps the gait it arrived with: walking() is still
    // fading the run out, and switching here snapped the arms in one frame.
    if (t <= t1 && Math.abs(x1 - x0) > 1) run = fast;
  }
  return { run, distance: cycles * style[run ? "run" : "walk"].stride };
}

const wrap = (angle) => angle - Math.PI * 2 * Math.round(angle / (Math.PI * 2));
const tidy = (fragment) => {
  const out = { ...fragment };
  if (out.roll !== undefined) out.roll = wrap(out.roll);
  if (out.headYaw !== undefined) out.headYaw = wrap(out.headYaw);
  return out;
};

// --- motion: 3 ---------------------------------------------------------------

// Seconds a character needs before the head follows the eyes.
export const REACTION = { bruno: 0.14, bibi: 0.05, koko: 0.09, mimi: 0.1, toro: 0.24, pipo: 0.03, zipp: 0.08 };

// One footstep plan per actor and format: built from its keyframes, then only read.
const plans = new WeakMap();
function planFor(actor, spec, keys, portrait) {
  if (!(spec.motion >= 3) || !LEGS[spec.who] || spec.air || spec.gait === "none") return null;
  let formats = plans.get(actor);
  if (!formats) plans.set(actor, (formats = []));
  const key = Number(portrait && Boolean(actor.portrait));
  const dx = (portrait && actor.portrait?.dx) || 0;
  const tracks = [keys, spec.y, spec.yaw, spec.depth].filter(Array.isArray), deep = spec.depth !== undefined;
  const plan = (formats[key] ??= planSteps({
    who: spec.who,
    // Steps are as long as the ground covered, across the picture or into it.
    at: (t) => [kf(t, keys) + dx, deep ? track(t, spec.depth) : track(t, spec.y, FLOOR)],
    yaw: (t) => facing(spec, keys, t),
    scale: spec.scale ?? 1,
    feet: CHARACTERS[spec.who].pose.feet,
    style: STYLE[spec.who],
    runAbove: (spec.runAt ?? (spec.who === "toro" ? 200 : 260)) * 0.75,
    run: spec.run,
    end: Math.max(...tracks.map((list) => list.at(-1)[0]), 0) + 2,
  }));
  // The floor it walks on: with keys for `y`, the height it starts from.
  if (deep) plan.project ??= (X, Z) => project(X, Z, 0, track(0, spec.y, FLOOR));
  return plan;
}

// Average of a sampled plan value around t, so walk and run never switch in one frame.
const around = (read, t) => { let sum = 0; for (let i = -3; i <= 3; i++) sum += read(Math.max(0, t + i * 0.04)); return sum / 7; };

// The walk/run pose whose arms, bob and tail share the feet's phase. Feet are left to the plan.
function stepping(ch, plan, steps, yaw, t) {
  const run = smooth(around((at) => Number(stepsAt(plan, at).run), t));
  const of = (running) => locomote(ch, steps.phase * STYLE[ch.id][running ? "run" : "walk"].stride, { run: running, yaw, t });
  const walk = of(false), fast = of(true);
  const mixed = {};
  for (const key of Object.keys(walk)) {
    if (key === "feet" || key === "blink") continue;
    const a = walk[key], b = fast[key];
    mixed[key] = typeof a === "number" || Array.isArray(a) ? lerpAny(a, b ?? a, run) : run > 0.5 ? b : a;
  }
  for (const key of Object.keys(fast)) if (!(key in walk) && key !== "feet" && key !== "blink") mixed[key] = fast[key];
  return mixed;
}

// Dip before a dash, brace while braking, flatten at a sprint, and feel every footfall.
function accents(pose, who, plan, steps, yaw, t) {
  const { windup, brake, sprint } = bodyAccent(plan, t);
  const side = Math.sign(Math.sin(yaw)) || 1;
  pose.sy *= 1 - 0.13 * windup - 0.07 * brake;
  pose.sx *= 1 + 0.07 * windup + 0.035 * brake;
  pose.lean += 0.08 * windup + 0.07 * sprint;
  const since = t - lastFootfall(plan, t), weight = STYLE[who].weight;
  if (since >= 0 && since < 0.4) {
    const beat = 0.022 * weight * clamp(steps.speed / 300) * Math.exp(-11 * since) * Math.sin(since * 30);
    pose.sy *= 1 - beat;
    pose.sx *= 1 + beat * 0.6;
  }
  return { windup, brake, side };
}

// Eyes lead (in `gaze`), the head follows a moment later, the body last.
function attend(actor, ch, pose, t, target, x, y, yaw, walkWeight) {
  const wait = REACTION[ch.id];
  if (!actor.watch) {
    // Nothing to watch: now and then the eyes go looking.
    const { seed } = STYLE[ch.id], slot = Math.floor((t + seed * 0.9) / 2.6), local = t + seed * 0.9 - slot * 2.6;
    if (rand(slot + seed * 31) < 0.55) {
      const k = window01(local, 0.5, 1.2 + rand(slot + seed) * 0.6, 0.1, 0.18) * (1 - walkWeight);
      pose.look = [clamp(pose.look[0] + (rand(slot + seed * 7) - 0.5) * 1.6 * k, -1, 1), pose.look[1]];
      pose.tilt += (rand(slot + seed * 13) - 0.5) * 0.12 * k;
    }
    return;
  }
  const head = gaze(actor, ch, Math.max(0, t - wait - 0.1), target, x, y)[0];
  const turn = clamp((head * 0.8 - Math.sin(yaw)) * 0.55, -0.45, 0.45) * smooth(clamp(Math.abs(head) / 0.3));
  pose.headYaw += turn * (1 - 0.5 * walkWeight);
  const body = gaze(actor, ch, Math.max(0, t - wait * 2 - 0.22), target, x, y)[0];
  pose.lean += 0.05 * body * Math.sin(yaw) * (1 - walkWeight);
  // Attention jumping to something new comes with a blink.
  const since = t - (actor.watch.findLast(([from]) => from <= t)?.[0] ?? 0);
  if (since < 0.14 && t >= 0.14) pose.blink = Math.max(pose.blink ?? 0, Math.sin((since / 0.14) * Math.PI));
}

export function actorState2(actor, t, target, portrait = false) {
  const ch = CHARACTERS[actor.who], arms = ARMS[actor.who];
  const over = (portrait && actor.portrait) || {};
  const spec = { ...actor, ...over };
  const at = placeOf(spec, t), size = spec.scale ?? 1, scale = size * at.k;
  const keys = keysOf(spec.x);
  const speed = speedAt(keys, t);
  const x = at.x + (over.dx ?? 0), y = at.y;
  const yaw = facing(spec, keys, t);
  const context = { yaw, x, y, scale, motion: spec.motion, soft: spec.motion >= 3 || spec.limits };
  const manner = spec.motion >= 3 ? MANNER[spec.who] : undefined;
  let pose = idle(ch, t + (spec.phase ?? 0));

  const plan = planFor(actor, spec, keys, portrait);
  const steps = plan && stepsAt(plan, t);
  const w = plan ? smooth(clamp((around((at) => stepsAt(plan, at).speed, t) * size) / 150)) : spec.air || spec.gait === "none" ? 0 : walking(keys, t, spec.motion >= 3);
  if (w > 0) {
    const legacy = !plan && stride(spec, keys, t);
    const run = plan ? steps.run : legacy.run;
    const gait = plan ? stepping(ch, plan, steps, yaw, t) : locomote(ch, legacy.distance, { run, yaw, t });
    delete gait.blink;
    // A calmer arm swing: at full size on a short arm it reads as flicker.
    gait.hands = gait.hands.map((h, i) => [h[0], h[1], ch.pose.hands[i][2] + (h[2] - ch.pose.hands[i][2]) * 0.42]);
    if (spec.who === "koko" && !run) Object.assign(gait, { hands: undefined, spread: undefined, bend: undefined });
    pose = blend(spec.who, pose, gait, w);
  }
  pose = relax(spec.who, pose);
  // Timing: lean into a start, lean back into a stop, then bounce and let the loose parts
  // arrive late.
  if (spec.who !== "pipo") {
    const side = Math.sign(Math.sin(yaw)) || 1;
    const accel = (speedAt(keys, t + 0.09) - speedAt(keys, t - 0.09)) / 0.18;
    pose.lean += clamp((accel * side) / 8000, -0.13, 0.13);
  }
  const lag = Math.abs(speedAt(keys, t - 0.16));
  let settle = 0;
  for (const at of [...stops(keys), ...(Array.isArray(spec.depth) ? stops(spec.depth) : [])]) settle += ring(t, at, ...(manner?.ring ?? [2.4, 5]));
  pose.sy *= 1 - 0.09 * settle;
  pose.sx *= 1 + 0.06 * settle;
  if (spec.who === "bruno") pose.flap = (pose.flap ?? 0) + Math.min(lag / 18, 50) + 26 * settle;
  if (spec.who === "bibi") {
    const turning = facing(spec, keys, t - 0.14) - yaw;
    pose.tail += clamp(lag / 1400, 0, 0.3) + 0.35 * settle + 0.16 * clamp(turning, -1.5, 1.5);
    pose.tailCurl += 0.5 * settle - 0.2 * clamp(turning, -1.5, 1.5);
    pose.ears += clamp(lag / 900, 0, 0.45);
  }
  if (spec.who === "mimi") pose.ears += clamp(lag / 900, 0, 0.4) + 0.4 * settle;
  if (spec.who === "zipp") Object.assign(pose, { antenna: pose.antenna - clamp(lag / 800, 0, 0.8) * (Math.sign(speed) || 1) + 0.8 * settle, spin: stride(spec, keys, t).distance / 23 });
  if (spec.wind) {
    // The same gusts that move the trees reach whatever hangs loose on a body.
    const push = wind(t, x, spec.wind), flutter = push * Math.sin(t * 13 + x);
    if (spec.who === "bruno") pose.flap = (pose.flap ?? 0) + 13 * push + 5 * flutter;
    if (spec.who === "bibi") { pose.tail += 0.08 * push; pose.tailCurl += 0.05 * flutter; pose.ears += 0.1 * push; }
    if (spec.who === "mimi") pose.ears += 0.12 * push + 0.03 * flutter;
    if (spec.who === "koko") pose.hairs += 0.35 * push + 0.12 * flutter;
    if (spec.who === "pipo") pose.crest += 0.25 * push;
    if (spec.who === "zipp") pose.antenna += 0.14 * push;
  }
  if (spec.motion >= 3) {
    if (spec.who === "koko") pose.glasses = (pose.glasses ?? 0) + 6 * Math.abs(settle);
    if (spec.who === "toro") pose.retract = (pose.retract ?? 0) + 0.14 * Math.max(0, settle);
  }
  const accent = plan && accents(pose, spec.who, plan, steps, yaw, t);
  // What the body itself does to feet and hips, before any act has its say.
  const carried = plan && { lift: pose.lift ?? 0, feet: (pose.feet ?? ch.pose.feet).map((f) => [...f]) };
  pose.feet ??= ch.pose.feet;

  // Scene acts: [from, to, act] held for that window and eased in and out.
  for (const [t0, t1, act] of spec.acts ?? []) {
    const timing = { rise: Math.min(0.28 * (manner?.tempo ?? 1), (t1 - t0) / 3), fall: 0.3, anticipate: 0, overshoot: 0.6, ...act.timing };
    const k = envelope(t, t0, t1, timing);
    if (k !== 0) pose = blend(spec.who, pose, tidy(act(ch, clamp(t, t0, t1 - 0.001), t0, t1, context)), k);
  }
  for (const move of spec.moves ?? []) {
    const k = envelope(t, move.t0, move.t1, move);
    if (k !== 0) pose = blend(spec.who, pose, tidy(move.pose(t, context)), k);
  }
  if (spec.who === "pipo") pose = flight(pose, spec, t);
  // Height the acts and the flight added: a body that is off the ground takes its feet along.
  const air = (pose.lift ?? 0) - (carried?.lift ?? 0) + airAt(spec, t) / scale;
  pose.lift = (pose.lift ?? 0) + airAt(spec, t) / scale;

  const look = gaze(spec, ch, t, target, x, y);
  pose.look = [clamp(pose.look[0] + look[0], -1, 1), clamp(pose.look[1] + look[1], -1, 1)];
  pose.tilt += 0.05 * look[0];
  if (spec.motion >= 3 && spec.who !== "pipo") attend(spec, ch, pose, t, target, x, y, yaw, w);
  let { face, blink } = expression(spec.face, t, manner?.face);
  pose.blink = clamp(Math.max(pose.blink ?? 0, blink));
  // Eye pop widens the current expression for a moment; the locked design is untouched.
  if (pose.eyePop > 0) {
    const pop = Math.min(pose.eyePop, 1.15);
    face = { ...face, size: Math.min(LIMITS.eyeSize, face.size * (1 + 0.32 * pop)), pupil: face.pupil * (1 - 0.2 * Math.min(pop, 1)), raise: face.raise.map((r) => r + 10 * pop), arc: face.arc && pop < 0.3 };
  }
  // Stacked squash layers stay inside the character's limits.
  if (spec.acts?.some(([, , act]) => act.comedy)) {
    pose.sy = shape(ch, pose.sy).sy;
    pose.sx = clamp(pose.sx, ...ch.limits.squash);
  }

  // No act may press or stretch a body further than its design allows.
  if (spec.motion >= 3 || spec.limits) for (const key of ["sx", "sy"]) pose[key] = clamp(pose[key], ...ch.limits.squash);

  if (pose.contacts) applyContacts(pose, ch, arms, yaw, arc);
  // Faces of the acting layer: an act may name the mouth, and brows stay inside the head.
  if (spec.motion >= 3) face = { ...face, acting: true, ...(pose.mouth && { mouth: pose.mouth }) };

  if (arms.wing) {
    const [lat, sy] = arms.shoulder;
    pose.hands = pose.hands.map((h, i) => {
      const root = shoulderAt(pose, i, [(i ? 1 : -1) * lat, sy, 0]), d = h.map((v, j) => v - root[j]), l = Math.hypot(...d);
      return l > arms.length ? d.map((v, j) => root[j] + (v / l) * arms.length) : h;
    });
    if (pose.spread) pose.spread = pose.spread.map((v) => clamp(v));
    pose.wingRoot = spec.who === "koko";
  } else pose.armLength = arms.length;

  const state = { who: spec.who, ch, x, y, k: at.k, scale, yaw, pose, face, speed, air, support: supportOf(spec, t, air) };
  // The surface below, for shadows: the floor it was lifted from, or wherever its feet are.
  state.ground = spec.ground === undefined ? y : track(t, spec.ground);
  state.grounded = spec.ground !== undefined || spec.depth !== undefined;
  if (spec.perch) state.perched = perched(spec, t);
  const grips = (spec.holds ?? []).flatMap((h) => { const w = gripWeight(h, t); return w > 0 ? [{ i: h.hand, w, prop: h.prop, at: h.at(Math.min(t, h.off), portrait) }] : []; });
  if (grips.length && plan) state.stoop = stoop(state, grips);
  if (plan) {
    const release = smooth(clamp(Math.max((air - 8) / 18, Math.abs(pose.roll ?? 0) / 0.3)));
    const crouched = clamp(pose.crouch ?? 0);
    const own = pose.feet.map((f, i) => f.map((v, j) => v - carried.feet[i][j]));
    lockFeet(state, steps, { own, release });
    pose.knee = clamp(Math.max(w, accent.windup, accent.brake, crouched, (state.stoop ?? 0) * 3));
    // A foot lifted by an act (a stomp, a recoil) is not on the ground.
    state.contacts = steps.feet.map((foot, i) => ({ ...foot, planted: foot.planted && release === 0 && own[i][1] > -2 }));
    const turning = (facing(spec, keys, t + 0.05) - facing(spec, keys, Math.max(0, t - 0.05))) / 0.1;
    state.locomotion = locomotionState(plan, t, turning);
    state.plan = plan;
  }
  if (grips.length) grasp(state, grips);
  state.hand = (i) => handWorld(state, i);
  return state;
}

/** What carries a body. Only the first two rest on their feet. */
export const SUPPORTS = ["planted", "walking", "airborne", "seated", "sleeping", "dangling", "carried", "falling", "resting"];
/**
 * `support: "sleeping"` or [[t, "sleeping"], [t, "falling"], ...] on an actor says what holds it
 * when its feet do not. Undeclared: standing or walking, airborne while an act lifts it, and
 * "carried" for `gait: "none"`, a body somebody else moves.
 */
export function supportOf(spec, t, air = 0) {
  const said = Array.isArray(spec.support) ? spec.support.findLast(([at]) => at <= t)?.[1] : spec.support;
  if (said && !SUPPORTS.includes(said)) throw new Error(`${spec.who}: unknown support "${said}" (${SUPPORTS.join(", ")})`);
  if (said) return said;
  if (spec.gait === "none") return "carried";
  if (spec.air ? perched(spec, t) < 0.5 && airAt(spec, t) > 4 : air > 8) return "airborne";
  return Math.abs(speedAt(keysOf(spec.x), t)) > 25 ? "walking" : "planted";
}

/** The head as an ellipse in the world, after the neck, a bow and everything the body does. */
export function headOf(state) {
  const { ch, pose, yaw, scale } = state, [nl, ny, nf] = ch.neck, at = (lat, fwd) => lat * Math.cos(yaw) + fwd * Math.sin(yaw), nod = pose.nod ?? [0, 0, 0];
  const nx = at(nl, nf), dy = ch.head.y - ny, tilt = pose.tilt ?? 0;
  const [x, y] = toWorld(state, nx - dy * Math.sin(tilt) + at(nod[0], nod[2]), ny + dy * Math.cos(tilt) + nod[1]);
  // `head.r` allows for ears and hair; a face is about four fifths of it.
  return { x, y, rx: ch.head.r * 0.8 * scale, ry: ch.head.r * 0.8 * scale };
}
/** The trunk of a body as an ellipse in the world. */
export function trunkOf(state) {
  const { ch, scale } = state, low = -ch.pose.feet[0][1], top = -ch.neck[1], [x, y] = toWorld(state, 0, -(low + top) / 2);
  return { x, y, rx: Math.max(26, ARMS[state.who].shoulder[0] * 1.15) * scale, ry: ((top - low) / 2 + 12) * scale };
}

// Screen position of a hand after every transform the rig applies, so held props stay in it.
export function handWorld({ who, ch, x, y, scale, yaw, pose }, i) {
  const { shoulder: [lat, sy] } = ARMS[who], side = i ? 1 : -1;
  const root = shoulderAt(pose, i, [side * lat, sy, 0]);
  const wrist = pose.armLength ? solveArm(root, pose.hands[i], pose.armLength + (pose.stretch?.[i] ?? 0), side, pose.elbow?.[i]).wrist : pose.hands[i];
  let px = (wrist[0] * Math.cos(yaw) + wrist[2] * Math.sin(yaw)) * pose.sx, py = wrist[1] * pose.sy;
  const turn = (angle) => { [px, py] = [px * Math.cos(angle) - py * Math.sin(angle), px * Math.sin(angle) + py * Math.cos(angle)]; };
  turn((pose.lean ?? 0) * Math.sin(yaw));
  py += ch.center;
  turn(pose.roll ?? 0);
  py -= ch.center;
  return [x + px * scale, y + (py - (pose.lift ?? 0)) * scale];
}

// --- Sound events from the same motion ---------------------------------------

/**
 * Every sound the cast's bodies make, as [time, sound, options]. Footfalls and landings are
 * read from the pose that is drawn; acts and moves declare their own contacts. `options.x`
 * is where it happens, so the scene can place it left or right.
 */
export function soundEvents(cast, duration) {
  const events = [];
  for (const actor of cast) {
    const from = actor.from ?? 0, to = Math.min(duration, actor.to ?? duration);
    const bare = { ...actor, watch: undefined, holds: undefined };
    const keys = keysOf(actor.x), style = STYLE[actor.who];
    const add = (t, sound, opts = {}, round = snap) => {
      const at = round(t);
      if (at < from || at >= to) return;
      const { x, k } = placeOf(actor, at), own = actor.portrait && placeOf({ ...actor, ...actor.portrait }, at), tall = own && { x: own.x + (actor.portrait.dx ?? 0), k: own.k };
      events.push([at, sound, { x, ...(k !== 1 && { k }), ...(tall && (tall.x !== x || tall.k !== k) && { v: tall }), ...opts }]);
    };
    for (const [t0, t1, act] of actor.acts ?? []) for (const [t, sound, opts] of act.events?.(t0, t1, actor) ?? []) add(t, sound, opts);
    for (const move of actor.moves ?? []) for (const [t, sound, opts] of move.events ?? []) add(t, sound, opts);
    if (actor.who === "zipp") {
      for (let i = 1; i < keys.length; i++) {
        const [t0, x0] = keys[i - 1], [t1, x1, easing] = keys[i];
        if (easing !== "hold" && Math.abs(x1 - x0) > 40) add(t0, "n_motor", { dur: Math.min(t1 - t0, 3), rate: 0.8, gain: 0.3 });
      }
      continue;
    }
    const plan = planFor(bare, bare, keys, false);
    // Planned feet: a step sounds on the first frame that shows the foot down.
    for (const { t, foot, speed, settle } of plan?.landings ?? []) {
      const state = actorState2(bare, Math.ceil(t * FPS - 1e-6) / FPS);
      if (!state.contacts[foot].planted) continue;
      const force = settle ? 0.45 : clamp(0.55 + speed / 900, 0.55, 1.2);
      add(t, style.weight < 0.8 ? "n_step_soft" : "n_step", { gain: Math.round(clamp(0.45 * style.weight, 0.3, 0.7) * force * 100) / 100, weight: style.weight }, (v) => Math.ceil(v * FPS - 1e-6) / FPS);
    }
    let before, peak = [0, 0], air = 0, high = 0, flying = false;
    for (let f = Math.ceil(from * FPS); f < to * FPS; f++) {
      const t = f / FPS, state = actorState2(bare, t), { ch, pose } = state;
      if (actor.who === "pipo") {
        const up = airAt(actor, t) > 4 && !perched(actor, t);
        if (up && !flying && f > from * FPS) add(t, "n_takeoff", { gain: 0.3 });
        if (!up && flying) add(t, "n_step_soft", { gain: 0.3 });
        // A wing beat is heard where the wing starts its way down.
        const phase = (v) => Math.floor(v * FLAP_HZ - 0.25);
        if (up && flying && phase(t) !== phase(t - 1 / FPS)) add(t, "n_flap", { gain: 0.11 });
        flying = up;
        continue;
      }
      const lift = plan ? state.air : (pose.lift ?? 0);
      high = Math.max(high, lift);
      // Coming down from a real jump or tumble.
      if (lift < 6 && air >= 6 && high > 40) add(t, "n_thud", { gain: clamp(0.25 + high / 500, 0.25, 0.65) * clamp(style.weight, 0.6, 1.2) });
      if (lift < 6) high = 0;
      air = lift;
      if (plan) continue;
      const feet = pose.feet.map((foot) => ch.pose.feet[0][1] - foot[1]);
      feet.forEach((h, i) => {
        peak[i] = Math.max(peak[i], h);
        if (before && h < 0.5 && before[i] >= 0.5 && Math.abs(lift) < 40) {
          // As loud as the step was high.
          const size = clamp(peak[i] / style.walk.lift);
          add(t, style.weight < 0.8 ? "n_step_soft" : "n_step", { gain: clamp(0.45 * style.weight, 0.3, 0.7) * (0.4 + 0.6 * size), weight: style.weight });
          peak[i] = 0;
        }
      });
      before = feet;
    }
  }
  return events.sort((a, b) => a[0] - b[0]);
}
