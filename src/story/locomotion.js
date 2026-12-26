// `motion: 3` legs: footsteps are planned once from the whole path, so a planted foot keeps
// its world position exactly, whatever the body above it does. The plan is a pure function of
// the actor's keyframes (computed once, then only read), so frames still render in any order.
import { clamp, lerp } from "../engine/math.js";
import { smooth } from "../engine/anim.js";

// Per character, in rig px: hip [lateral, y], leg length (upper + lower), how far the foot may
// sit from under the body, the drawn toe offset of the foot, and the way the knee folds.
export const LEGS = {
  bruno: { hip: [52, -72], length: 76, range: 52, toe: 14, bend: 1 },
  bibi: { hip: [28, -48], length: 52, range: 36, toe: 14, bend: 1 },
  mimi: { hip: [30, -60], length: 66, range: 46, toe: 18, bend: 1 },
  toro: { hip: [40, -42], length: 40, range: 27, toe: 14, bend: 1 },
  koko: { hip: [27, -130], length: 138, range: 66, toe: 22, bend: -1 },
  pipo: { hip: [13, -18], length: 20, range: 13, toe: 9, bend: -1 },
};

export const DT = 1 / 240;
// A foot that lands stays down for two 30 fps frames: shorter than that reads as a slip, and
// a contact that falls between two frames is neither seen nor heard.
export const MIN_STANCE = 2 / 30 - 1e-9;
// The fastest a character (rig px/s) can go with every contact held that long. Beyond it the
// legs cannot span two frames of ground; contacts shorten and `npm run motion` says so.
export const topSpeed = (who) => (2.1 * LEGS[who].range) / MIN_STANCE;
const STILL = 14; // rig px/s under which the actor counts as standing
const SPRINT = 650; // rig px/s
const frac = (v) => v - Math.floor(v);

/**
 * Footsteps for one actor over [0, end].
 * at(t) → [x, ground y] in world px; yaw(t) → facing; feet = rest feet of the rig.
 * Returns the sampled phase/speed and, per foot, segments { t0, t1, from, to, swing, lift }.
 */
export function planSteps({ who, at, yaw, scale, feet, style, runAbove, run: forced, end }) {
  const legs = LEGS[who], count = Math.ceil(end / DT) + 1;
  const rest = (i, t) => {
    const [x, y] = at(t), a = yaw(t);
    return [x + (feet[i][0] * Math.cos(a) + legs.toe * Math.sin(a)) * scale, y];
  };
  const velocity = (t) => {
    const a = at(Math.max(0, t - 0.02)), b = at(t + 0.02);
    return [(b[0] - a[0]) / 0.04, (b[1] - a[1]) / 0.04];
  };
  const phase = new Float64Array(count), speed = new Float32Array(count), running = new Uint8Array(count);
  const segments = [0, 1].map((i) => [{ t0: 0, t1: Infinity, from: rest(i, 0), to: rest(i, 0), swing: false }]);
  const landings = [];
  // Heavier bodies take slower steps.
  const heft = clamp(1.15 - 0.14 * style.weight, 0.85, 1.1);
  let turn = 0, offset = 0, moving = false, stood = 0;

  // Keep a landing spot reachable while the foot has to stay there, however fast the body is
  // setting off: centred on where the body is at landing and at the first allowed lift.
  const held = (i, land, to) => {
    const a = rest(i, land), b = rest(i, land + MIN_STANCE), half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
    if (!holds(half / (MIN_STANCE / 2))) return { to, hold: 0.02 };
    // A running body leans, which carries the hips forward of the feet: shift the spot with them.
    const lean = style.run.lean * clamp((half / MIN_STANCE / scale - 300) / 600);
    const ahead = Math.sign(b[0] - a[0]) * Math.abs(feet[i][1] - legs.hip[1]) * Math.sin(lean) * scale;
    // 0.8 of the range: the body also leans and turns.
    return { to: within(to, [(a[0] + b[0]) / 2 + ahead, (a[1] + b[1]) / 2], Math.max(0, legs.range * scale * 0.8 - half)), hold: MIN_STANCE };
  };
  // Whether the leg can span the ground a body at `speed` (world px/s) covers in two frames.
  const holds = (speed) => speed <= (topSpeed(who) * scale);
  const swing = (i, t, dur, { to, hold }, lift, settle, pace) => {
    const list = segments[i], stance = list.at(-1), land = t + dur;
    stance.t1 = t;
    list.push({ t0: t, t1: land, from: stance.to, to, swing: true, lift });
    list.push({ t0: land, t1: Infinity, from: to, to, swing: false, hold });
    landings.push({ t: land, foot: i, settle, speed: pace });
  };

  for (let n = 0; n < count; n++) {
    const t = n * DT;
    const s = Math.hypot(...velocity(t)) / scale;
    const run = forced ?? s > runAbove;
    const cadence = heft * (run ? clamp(2.3 + s / 1100, 2.4, 3.4) : clamp(0.95 + s / 260, 1, 2.1));
    // Share of a cycle a foot stays down: shorter the faster the body, so the foot never
    // has to reach further than the leg can.
    const duty = Math.min(run ? 0.42 : 0.62, (1.6 * legs.range * cadence) / Math.max(s, 1));
    const now = s > STILL;
    // Set off with the first foot lifting at once.
    if (now && !moving) {
      offset = duty + 1e-4 - frac(turn);
      // The arms blend into the walk a moment before the feet go: they start in its phase, so
      // the change of phase falls where the body still stands.
      for (let m = n - 1; m >= Math.max(n - Math.round(0.3 / DT), (n + stood) >> 1); m--) phase[m] = turn + offset;
    }
    if (!now && moving) stood = n;
    moving = now;
    if (now && n) turn += cadence * DT;
    phase[n] = turn + offset;
    speed[n] = s;
    running[n] = run ? 1 : 0;

    for (const i of [0, 1]) {
      const stance = segments[i].at(-1);
      if (stance.swing || t < stance.t0) continue;
      const other = segments[1 - i].at(-2);
      const otherInAir = other?.swing && t < other.t1;
      if (now) {
        const u = frac(phase[n] + i * 0.5);
        const home = rest(i, t);
        const over = Math.hypot(stance.to[0] - home[0], stance.to[1] - home[1]) > legs.range * scale;
        // A held landing waits its two frames. Otherwise (the start, or too fast to hold) the
        // foot leaves when its turn comes or the leg runs out of reach.
        if (stance.hold === MIN_STANCE ? t - stance.t0 >= MIN_STANCE && (u >= duty || over) : (u >= duty && t - stance.t0 > 0.02) || over) {
          const dur = clamp((u >= duty ? 1 - u : 1 - duty) / cadence, 0.09, 0.45);
          // Land ahead, so that mid-stance is right under the body, but still within reach
          // for as long as the foot has to stay there, however fast the body speeds up.
          const land = t + dur, middle = land + duty / (2 * cadence);
          swing(i, t, dur, held(i, land, rest(i, middle)), style[run ? "run" : "walk"].lift * scale, false, s);
        }
      } else if (!otherInAir && t - stance.t0 >= (stance.hold ?? MIN_STANCE)) {
        // Standing: tidy the feet under the body after a stop or a turn on the spot.
        const home = rest(i, t + 0.16);
        if (Math.hypot(stance.to[0] - home[0], stance.to[1] - home[1]) > 9 * scale) swing(i, t, 0.16, held(i, t + 0.16, home), style.walk.lift * 0.45 * scale, true, s);
      }
    }
  }
  return { legs, phase, speed, running, segments, landings: landings.filter((l) => l.t <= end).sort((a, b) => a.t - b.t) };
}

// `point` pulled to within `range` of `home`.
function within(point, home, range) {
  const d = Math.hypot(point[0] - home[0], point[1] - home[1]);
  return d > range ? [home[0] + ((point[0] - home[0]) * range) / d, home[1] + ((point[1] - home[1]) * range) / d] : point;
}

const sample = (array, t) => {
  const x = clamp(t / DT, 0, array.length - 1), i = Math.floor(x);
  return lerp(array[i], array[Math.min(i + 1, array.length - 1)], x - i);
};

/** Phase, speed (rig px/s), run flag and each foot's world position at time t. */
export function stepsAt(plan, t) {
  const feet = plan.segments.map((list) => {
    let low = 0, high = list.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (list[mid].t0 <= t) low = mid; else high = mid - 1;
    }
    const seg = list[low];
    // A path planned on the ground (`plan.project`) is seen from the front: a foot stays where
    // it was put on the floor, whatever size the body above it has grown to.
    const seen = (at, up, more) => { const s = plan.project?.(...at); return { x: s?.x ?? at[0], y: s?.y ?? at[1], up: up * (s?.k ?? 1), ...more, plant: low }; };
    if (!seg.swing) return seen(seg.to, 0, { planted: true });
    const p = clamp((t - seg.t0) / (seg.t1 - seg.t0)), k = smooth(p);
    return seen([lerp(seg.from[0], seg.to[0], k), lerp(seg.from[1], seg.to[1], k)], seg.lift * Math.sin(Math.PI * p), { planted: false });
  });
  return { phase: sample(plan.phase, t), speed: sample(plan.speed, t), run: plan.running[Math.round(clamp(t / DT, 0, plan.running.length - 1))] === 1, feet };
}

/** Time of the last moving footfall at or before t, or -1. */
export function lastFootfall(plan, t) {
  for (let i = plan.landings.length - 1; i >= 0; i--) {
    const l = plan.landings[i];
    if (l.t <= t && !l.settle) return l.t;
  }
  return -1;
}

/** What the legs are doing: idle, walk, run, sprint, brake or pivot. */
export function locomotionState(plan, t, turning = 0) {
  const s = sample(plan.speed, t), change = (sample(plan.speed, t + 0.06) - sample(plan.speed, t - 0.06)) / 0.12;
  if (change < -900 && s > 120) return "brake";
  if (Math.abs(turning) > 2.2 && s < 120) return "pivot";
  if (s <= STILL) return "idle";
  if (s > SPRINT) return "sprint";
  return plan.running[Math.round(clamp(t / DT, 0, plan.running.length - 1))] ? "run" : "walk";
}

/**
 * Body accents that come with the legs, all continuous in t: a dip before a dash, a low
 * braced body while braking and a flatter lean at a sprint.
 */
export function bodyAccent(plan, t) {
  const now = sample(plan.speed, t), ahead = sample(plan.speed, t + 0.22);
  const windup = clamp((ahead - now - 120) / 500) * clamp(1 - now / 160);
  // Looks back only: nobody braces for a stop before it has begun.
  const change = (now - sample(plan.speed, t - 0.22)) / 0.22;
  return {
    windup,
    brake: smooth(clamp((-change - 500) / 2200)) * clamp(now / 200),
    sprint: smooth(clamp((now - 450) / 450)),
  };
}

// --- The rig transform, both ways (same order as drawRig) ----------------------

const spin = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

export function toWorld({ ch, x, y, scale, yaw, pose }, u, v) {
  let [px, py] = spin(u * pose.sx, v * pose.sy, (pose.lean ?? 0) * Math.sin(yaw));
  [px, py] = spin(px, py + ch.center, pose.roll ?? 0);
  return [x + px * scale, y + (py - ch.center - (pose.lift ?? 0)) * scale];
}

export function toRig({ ch, x, y, scale, yaw, pose }, wx, wy) {
  let [px, py] = [(wx - x) / scale, (wy - y) / scale + (pose.lift ?? 0) + ch.center];
  [px, py] = spin(px, py, -(pose.roll ?? 0));
  [px, py] = spin(px, py - ch.center, -(pose.lean ?? 0) * Math.sin(yaw));
  return [px / pose.sx, py / pose.sy];
}

/** World position of the drawn foot `i`, after every transform the rig applies. */
export function footWorld(state, i) {
  const [lat, y, fwd] = state.pose.feet[i], toe = LEGS[state.who]?.toe ?? 0;
  return toWorld(state, lat * Math.cos(state.yaw) + (fwd + toe) * Math.sin(state.yaw), y);
}

/**
 * Turn the planned world footsteps into rig-space feet for this posed actor. `own` holds what
 * acts added to the feet (stomp, skid). `release` (0..1) hands the feet back to the body
 * during jumps and tumbles. Lowers the hips rather than letting a planted leg stretch.
 */
export function lockFeet(state, steps, { own, release }) {
  const { ch, pose, yaw, scale, who } = state, legs = LEGS[who];
  const cos = Math.cos(yaw), sin = Math.sin(yaw), free = pose.feet;
  const solve = () => steps.feet.map((foot, i) => {
    const [restLat, restY] = ch.pose.feet[i], [dLat, dY, dFwd] = own[i];
    let [u, v] = toRig(state, foot.x, foot.y + (restY - foot.up / scale) * scale);
    // A foot an act has picked up is no longer held to its plant: it may swing out sideways.
    u += clamp(-dY / 14) * (dLat * cos + dFwd * sin);
    const lat = restLat + dLat, miss = u - (lat * cos + (dFwd + legs.toe) * sin);
    return [lat + miss * cos, v + dY, dFwd + miss * sin];
  });
  const hip = (i) => [(i ? 1 : -1) * legs.hip[0], legs.hip[1], 0];
  // How far the hips must come down so both planted legs can reach the ground.
  const height = Math.abs(ch.pose.feet[0][1] - legs.hip[1]);
  let target = solve();
  // A lean turns lowering into a slide along the body too, so settle in a few passes.
  for (let pass = 0; pass < 4 && release < 1; pass++) {
    let drop = 0;
    target.forEach((foot, i) => {
      if (!steps.feet[i].planted) return;
      const [hx, hy] = hip(i), flat = Math.hypot(foot[0] - hx, foot[2]);
      const room = Math.sqrt(Math.max(legs.length ** 2 - flat ** 2, (height * 0.4) ** 2));
      drop = Math.max(drop, foot[1] - hy - room);
    });
    if (drop < 0.05) break;
    pose.lift = (pose.lift ?? 0) - drop * pose.sy * (1 - release);
    target = solve();
  }
  pose.feet = target.map((foot, i) => {
    let next = foot;
    const root = hip(i), away = next.map((v, j) => v - root[j]), d = Math.hypot(...away);
    // A swinging foot is free to trail the body, never to stretch the leg.
    if (!steps.feet[i].planted && d > legs.length) next = away.map((v, j) => root[j] + (v / d) * legs.length);
    return next.map((v, j) => lerp(v, free[i][j], release));
  });
  Object.assign(pose, { legLength: legs.length, kneeBend: legs.bend });
}
