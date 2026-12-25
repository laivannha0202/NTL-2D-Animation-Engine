// Opt-in cartoon comedy on top of the directed layer: squash/stretch acts, eye pop, double
// take, smear, dust and impact hold. A scene that uses none of it renders exactly as before.
// Every effect is a pure function of time, and its sound comes from the same datum.
import { clamp, ease, lerp, progress, rand } from "../engine/math.js";
import { window01 } from "../engine/anim.js";
import { ellipse } from "../engine/draw.js";

export const LIMITS = {
  hold: 0.2, // longest impact hold (s): far below the 0.7 s QA calls a frozen picture
  smear: 0.3, // longest smear (s)
  particle: 0.7, // longest dust life (s)
  eyeSize: 1.45, // largest eye, as a factor of the locked size
};

// The sound each character makes when startled.
export const VOCAL = { bruno: "bruno_gasp", bibi: "bibi_gasp", koko: "koko_gasp", mimi: "mimi_ooh", toro: "toro_hum", pipo: "n_tweet", zipp: "n_alert" };

// Volume-preserving body shape inside the character's own locked limits.
export function shape(ch, sy) {
  const [low, high] = ch.limits.squash;
  const y = clamp(sy, low, high);
  return { sx: 1 / Math.sqrt(y), sy: y };
}

const made = (act, events) => Object.assign(act, { comedy: true, timing: { rise: 0.01, fall: 0.05, anticipate: 0, overshoot: 0 } }, events && { events });
// 0→1 quickly at the start of a curve so nothing jumps.
const attack = (d, rise = 0.06) => clamp(d / rise);

export const C = {
  // Soft contact: flatten fast, wobble back. Give it at least 0.5 s to recover.
  squash: (depth = 0.24, sound = "n_thud") => made((ch, t, t0, t1) => {
    const d = t - t0, rebound = d < 0.06 ? 1 : Math.exp(-7 * (d - 0.06)) * Math.cos(18 * (d - 0.06));
    return shape(ch, 1 - depth * attack(d) * rebound * clamp((t1 - t) / 0.12));
  }, sound ? (t0) => [[t0, sound, { gain: 0.5 }]] : undefined),

  // Deliberate elongation on a launch or a start: dip, stretch, settle.
  stretch: (amount = 0.16) => made((ch, t, t0, t1) => {
    const p = progress(t, t0, t1);
    const sy = p < 0.25 ? 1 - amount * 0.6 * Math.sin((p / 0.25) * Math.PI) : 1 + amount * Math.sin(((p - 0.25) / 0.75) * Math.PI) ** 2;
    return shape(ch, sy);
  }),

  // Squint, pop wide with an overshoot, hold, ease back. `pose.eyePop` only changes the expression.
  eyePop: (amount = 1) => made((ch, t, t0, t1) => {
    const d = t - t0;
    if (d < 0.1) return { blink: 0.6 * Math.sin((d / 0.1) * Math.PI), eyePop: 0 };
    const open = ease.outBack(progress(t, t0 + 0.1, t0 + 0.32)), back = ease.inOutSine(progress(t, t1 - 0.3, t1 - 0.02));
    return { eyePop: amount * open * (1 - back) };
  }, (t0) => [[t0 + 0.1, "n_pop", { gain: 0.35 }]]),

  // The full cartoon take: crouch, jump with stretched body and wide eyes, land squashed, recover.
  take: (height = 36) => made((ch, t, t0, t1) => {
    const d = t - t0, air = progress(t, t0 + 0.14, t0 + 0.46), land = d - 0.46;
    let sy = 1;
    if (d < 0.14) sy = 1 - 0.14 * Math.sin((d / 0.14) * (Math.PI / 2));
    else if (air < 1) sy = lerp(0.86, 1.17, ease.outQuad(clamp(air * 3))) - 0.17 * ease.inQuad(clamp((air - 0.55) / 0.45));
    else sy = 1 - 0.18 * attack(land) * Math.exp(-8 * Math.max(0, land - 0.06)) * Math.cos(20 * Math.max(0, land - 0.06));
    const open = ease.outBack(progress(t, t0 + 0.12, t0 + 0.3)), back = ease.inOutSine(progress(t, t1 - 0.35, t1 - 0.02));
    const k = open * (1 - back);
    return {
      ...shape(ch, lerp(sy, 1, ease.inOutSine(progress(t, t1 - 0.2, t1)))),
      lift: 4 * height * air * (1 - air),
      eyePop: k,
      tilt: -0.08 * k,
      ...(ch.pose.hands && !["koko", "pipo"].includes(ch.id) && { hands: ch.pose.hands.map(([x, y, z], i) => [x + (i ? 1 : -1) * 22 * k, y - 66 * k, z + 18 * k]) }),
      ...(ch.id === "mimi" && { ears: -0.2 * k }),
      ...(ch.id === "bibi" && { tail: -0.28 * k, ears: -0.2 * k }),
    };
  }, (t0, t1, actor) => [[t0 + 0.16, VOCAL[actor.who], { gain: 0.55 }]]),

  // Glance, look away unbothered, snap back wide-eyed. Needs about 1.6 s.
  doubleTake: () => made((ch, t, t0, t1, { yaw }) => {
    const d = t - t0, side = Math.sign(Math.sin(yaw)) || 1;
    const away = window01(t, t0 + 0.25, t0 + 0.75, 0.2, 0.08);
    const snap = ease.outBack(progress(t, t0 + 0.83, t0 + 0.99)) * (1 - ease.inOutSine(progress(t, t1 - 0.3, t1 - 0.02)));
    return { headYaw: -0.55 * side * away, look: [-0.7 * side * away, 0], eyePop: snap, tilt: -0.1 * snap, ...(d > 0.83 && shape(ch, 1 + 0.08 * snap * Math.exp(-5 * (d - 0.83)))) };
  }, (t0, t1, actor) => [[t0 + 0.86, VOCAL[actor.who], { gain: 0.45 }]]),

  // Wobble back onto the feet after a bump.
  stagger: () => made((ch, t, t0, t1) => {
    const d = t - t0, fade = attack(d, 0.15) * clamp((t1 - t) / 0.3) * Math.exp(-1.6 * d);
    return { roll: 0.16 * Math.sin(d * 11) * fade, tilt: 0.2 * Math.sin(d * 11 - 0.9) * fade, look: [Math.cos(d * 13) * fade, Math.sin(d * 13) * fade] };
  }, (t0) => [[t0 + 0.15, "n_step_soft", { gain: 0.4 }], [t0 + 0.45, "n_step_soft", { gain: 0.3 }]]),
};

// --- Impact hold -------------------------------------------------------------

// Picture time → choreography time. The action stops at the hit, then runs 4/3 speed for
// three hold lengths until it has caught up, so nothing after it moves in the timeline.
export function timeWarp(holds = []) {
  const spans = holds.map(([at, length]) => [at, Math.min(length, LIMITS.hold)]);
  const find = (t, width) => spans.find(([at, d]) => t > at && t < at + width(d));
  return {
    spans,
    warp(t) {
      const span = find(t, (d) => 4 * d);
      if (!span) return t;
      const [at, d] = span;
      return t <= at + d ? at : at + ((t - at - d) * 4) / 3;
    },
    // When an event of the choreography is seen.
    unwarp(t) {
      const span = find(t, (d) => 4 * d);
      if (!span) return t;
      const [at, d] = span;
      return at + d + ((t - at) * 3) / 4;
    },
    // A small camera push on the hit: proof the film is still running.
    punch(t) {
      return spans.reduce((z, [at]) => z * (t >= at && t < at + 0.35 ? 1 + 0.045 * Math.exp(-9 * (t - at)) : 1), 1);
    },
  };
}

// --- Smear -------------------------------------------------------------------

export const smearWeight = (t, t0, t1) => window01(t, t0, Math.min(t1, t0 + LIMITS.smear) - 0.06, 0.05, 0.06);

/** Trailing streaks in the character's own colour, and the stretched body that goes with them. */
export function smear(c, state, weight, direction) {
  const { ch, x, y, scale } = state;
  const [color] = ch.palette[0];
  const height = ch.height * 3.6 * scale;
  c.save();
  // Each streak leaves from behind the body: coloured blade first, a white line inside it.
  for (const [level, length, thick, alpha] of [[0.78, 0.8, 0.12, 0.7], [0.5, 1.15, 0.17, 0.8], [0.22, 0.65, 0.1, 0.65]]) {
    const top = y - height * level, half = height * thick * 0.5;
    // The blade starts inside the body, which is drawn over it, and thins out behind.
    const near = x - direction * height * 0.04, far = x - direction * height * (0.22 + length * weight);
    const fade = c.createLinearGradient(near, top, far, top);
    fade.addColorStop(0.45, color); fade.addColorStop(1, `${color}00`);
    c.globalAlpha = alpha * weight;
    c.fillStyle = fade;
    c.beginPath(); c.moveTo(near, top - half); c.quadraticCurveTo((near + far) / 2, top - half * 0.8, far, top);
    c.quadraticCurveTo((near + far) / 2, top + half * 0.8, near, top + half); c.closePath(); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 6; c.lineCap = "round";
    c.beginPath(); c.moveTo(near - direction * height * 0.12, top - half - 9); c.lineTo(far - direction * height * 0.14, top - half - 9); c.stroke();
  }
  c.restore();
  const [low, high] = ch.limits.squash;
  return { ...state, pose: { ...state.pose, sx: clamp(state.pose.sx * (1 + 0.16 * weight), low, high), sy: clamp(state.pose.sy * (1 - 0.08 * weight), low, high) } };
}

// --- Dust and impact ---------------------------------------------------------

export const FX = {
  // A footfall at speed; the step itself is already heard.
  step: { life: 0.35, sounds: [] },
  takeoff: { life: 0.5, sounds: [["n_whoosh", 0.45]] },
  skid: { life: 0.7, sounds: [["n_skid", 0.6]] },
  land: { life: 0.6, sounds: [["n_thud", 0.55]] },
  bump: { life: 0.55, sounds: [["n_thud", 0.65], ["n_pop", 0.4]] },
};

const puff = (c, x, y, rx, ry, alpha) => {
  c.globalAlpha = alpha;
  ellipse(c, x, y, rx, ry, "#efe3c6", { width: 3, stroke: "#8a6f5c" });
};

/** One effect `age` seconds old at floor point (x, y); `direction` is the way the actor travels. */
export function drawFx(c, kind, x, y, age, direction = 1) {
  const p = age / FX[kind].life;
  if (p < 0 || p >= 1) return;
  c.save();
  const fade = 1 - p * p, out = ease.outQuad(p);
  if (kind === "step") {
    // Three grains thrown back off the sole: they rise, then fall under their own weight.
    for (let i = 0; i < 3; i++) {
      const vx = -direction * (60 + rand(i + 3) * 120), vy = -(110 + rand(i + 7) * 90);
      puff(c, x - direction * 14 + vx * age, Math.min(y, y - 6 + vy * age + 420 * age * age), 6 + 9 * p * (0.5 + rand(i)), 5 + 7 * p, fade);
    }
  } else if (kind === "skid") {
    for (let i = 0; i < 9; i++) {
      // Puffs are born one after another along the braking distance.
      const born = i * 0.05, q = (age - born) / (FX.skid.life - born);
      if (q <= 0 || q >= 1) continue;
      puff(c, x + direction * (i * 16 + 20 + 30 * q), y - 14 - 46 * q * rand(i + 2), 14 + 24 * q, 11 + 18 * q, 1 - q);
    }
  } else {
    const count = kind === "takeoff" ? 6 : 9;
    for (let i = 0; i < count; i++) {
      const side = kind === "takeoff" ? -direction : i % 2 ? 1 : -1;
      const reach = 30 + rand(i + 11) * (kind === "takeoff" ? 130 : 100);
      puff(c, x + side * (40 + reach * out), y - 12 - rand(i + 5) * 64 * p, 13 + 24 * p * (0.4 + rand(i)), 11 + 19 * p, fade);
    }
  }
  if (kind === "bump") {
    // A small fan at the side that hit, clear of the face.
    const hx = x + direction * 120, hy = y - 140, ahead = direction > 0 ? 0 : Math.PI;
    c.globalAlpha = fade;
    c.strokeStyle = "#ffe066"; c.lineWidth = 10 * fade + 2; c.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const a = ahead + (i / 4 - 0.5) * 2.2, from = 30 + 60 * out, to = from + 48 * fade;
      c.beginPath(); c.moveTo(hx + Math.cos(a) * from, hy + Math.sin(a) * from); c.lineTo(hx + Math.cos(a) * to, hy + Math.sin(a) * to); c.stroke();
    }
  }
  c.restore();
}
