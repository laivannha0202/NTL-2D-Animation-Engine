// Things characters pick up, carry, use, hand over, put down, drop and throw. A prop is a list
// of phases on the scene's clock; its place is a pure function of time and never jumps: every
// phase starts from wherever the one before has it. Hands are led to the prop's grip points
// before it moves and stay on them until it is let go (`reachFor`, applied in motion2.js).
//
//   props: { cup: {
//     draw(c, state, api), z,             drawn by the scene between the actors, at depth z
//     grips: [[x, y], [x, y]],            where hand 0 and hand 1 hold it, from its own origin
//     box: [width, height], weight, material, surface, level, points: { rim: [24, -50] },
//     path: [
//       { t: 0, at: [x, y, rot] },                          resting (a value or a function of t)
//       { t: 1, by: "bruno", hands: [0], hold },            grabbed at t, lifted over `over` s
//       { t: 3, at: [x, y, rot], over: 0.4, sound: "n_tick" },   put down: touches at t + over
//       { t: 5, fall: [x, y, rot], bounce: 14, sound },     dropped or thrown (`arc` px high)
//     ],
//     helpers: [{ by, hands, on, off, grips }],           a second pair of hands on it
//     touch: [{ t, with: "other", own: "rim", other: "rim", sound }],   two props meeting
//   } }
//
// `hold` is (holder, t) → [x, y, rot]; without it the prop hangs from the hands that hold it,
// turned by `rot` (a value or a function of t); `steady` grips do not turn with it (a pail
// tipped over between the hands). `by` right after `by` hands it over.
import { clamp, ease, lerp } from "../engine/math.js";
import { smooth } from "../engine/anim.js";

const REACH = 0.34, SHARE = 0.16, LET_GO = 0.28;
const value = (v, ...args) => (typeof v === "function" ? v(...args) : v);
const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
// Heavy things take longer to get moving and to put down.
const effort = (weight) => 0.28 + 0.2 * weight;
// Starts and ends still; a heavy prop is slower off the ground than onto the hands.
const heave = (weight) => (p) => smooth(clamp(p) ** (1 + 0.35 * weight));

/** The states a prop goes through, in the order an ordinary pick-up and put-down has them. */
export const STATES = ["IDLE", "APPROACH", "REACH", "CONTACT", "GRAB", "LIFT", "HOLD", "USE", "TRANSFER", "LOWER", "RELEASE", "FALL", "IMPACT", "SETTLE"];

function build(id, spec, { free }) {
  const { grips = [[0, 0], [0, 0]], weight = 0.5, box = [60, 60] } = spec;
  const path = spec.path.map((p, i, all) => {
    const before = all[i - 1];
    if (before && p.t < before.t) throw new Error(`prop ${id}: phases out of order at ${p.t}s`);
    if (!p.at && !p.by && !p.fall) throw new Error(`prop ${id}: a phase needs at, by or fall`);
    const over = i === 0 ? 0 : (p.over ?? (p.fall ? 0.35 : effort(weight)));
    return { hands: [0, 1], ...p, over, passed: Boolean(p.by && before?.by && before.by !== p.by), kept: Boolean(p.by && before?.by === p.by) };
  });

  // How a prop sits in the hands of `s` when a phase does not say.
  function hung(p, s, t) {
    const rot = value(p.rot, t, s) ?? 0, on = p.grips ?? grips, used = p.hands;
    const mean = (points) => points.reduce((a, b) => [a[0] + b[0] / points.length, a[1] + b[1] / points.length], [0, 0]);
    const [hx, hy] = mean(used.map((h) => s.hand(h))), [gx, gy] = mean(used.map((h) => (p.steady ? on[h] : turn(on[h], rot))));
    const [dx, dy] = p.offset ?? [0, 0];
    return [hx - gx + dx, hy - gy + dy, rot];
  }
  const target = (p, t, portrait) => {
    if (p.by) {
      const s = free(p.by, t, portrait);
      return p.hold ? p.hold(s, t) : hung(p, s, t);
    }
    return value(p.at ?? p.fall, t);
  };
  const place = (i, t, portrait) => {
    const p = path[i], [x, y, rot = 0] = target(p, t, portrait), k = p.over ? (t - p.t) / p.over : 1;
    if (k >= 1 || i === 0) {
      // A dropped thing hops once or twice before it lies still.
      const since = t - p.t - p.over;
      if (!p.bounce || since < 0) return [x, y, rot];
      const first = Math.sqrt(p.bounce) * 0.055, second = first * 0.55;
      const hop = since < first ? 4 * p.bounce * (since / first) * (1 - since / first) : since < first + second ? p.bounce * 1.2 * ((since - first) / second) * (1 - (since - first) / second) : 0;
      return [x, y - hop, rot + (hop / 260) * (p.rock ?? 1)];
    }
    const [x0, y0, r0 = 0] = place(i - 1, t, portrait), q = clamp(k);
    if (p.fall) return [lerp(x0, x, q), lerp(y0, y, q * q) - (p.arc ?? 0) * 4 * q * (1 - q), lerp(r0, rot, q)];
    const e = p.ease ? ease[p.ease](q) : heave(weight)(q);
    return [lerp(x0, x, e), lerp(y0, y, e) - (p.arc ?? 0) * Math.sin(Math.PI * e), lerp(r0, rot, p.turn ? ease.inOutSine(q) : e)];
  };
  const indexAt = (t) => { let i = path.length - 1; while (i > 0 && path[i].t > t) i--; return i; };

  function stateAt(i, t) {
    const p = path[i], next = path[i + 1], since = t - p.t;
    if (next?.by && !next.kept && !p.by) {
      const lead = next.reach ?? REACH;
      if (t >= next.t - 1 / 30 - 1e-6) return "CONTACT";
      if (t >= next.t - lead) return "REACH";
      if (t >= next.t - lead - 0.4) return "APPROACH";
    }
    if (p.by) {
      if (p.passed && since < SHARE) return "TRANSFER";
      if (i && !p.kept && since < 1 / 30) return "GRAB";
      if (since < p.over) return "LIFT";
      return p.use?.some(([a, b]) => t >= a && t < b) ? "USE" : "HOLD";
    }
    if (i === 0) return "IDLE";
    if (since < p.over) return p.fall ? "FALL" : "LOWER";
    if (since < p.over + 1 / 15) return "IMPACT";
    if (since < p.over + LET_GO) return p.fall ? "SETTLE" : "RELEASE";
    return "IDLE";
  }

  const seen = new Map();
  /** Everything about the prop at time t: { x, y, rot, state, owner, level }. */
  function at(t, portrait = false) {
    const key = portrait ? -1 - t : t;
    let found = seen.get(key);
    if (!found) {
      const i = indexAt(t), [x, y, rot] = place(i, t, portrait);
      found = { id, t, x, y, rot, scale: spec.scale ?? 1, state: stateAt(i, t), owner: path[i].by ?? null, visible: true, ...(spec.level && { level: value(spec.level, t) }) };
      if (seen.size > 400) seen.clear();
      seen.set(key, found);
    }
    return found;
  }
  const point = (name, t, portrait) => {
    const local = spec.points?.[name] ?? [0, 0], s = at(t, portrait), [dx, dy] = turn(local, s.rot);
    return [s.x + dx, s.y + dy];
  };

  // Which hand is on it when: reaching from `from`, holding between `on` and `off`.
  const holds = [];
  path.forEach((p, i) => {
    if (!p.by) return;
    const next = path[i + 1];
    const off = !next ? Infinity : next.by === p.by ? next.t : next.by ? next.t + SHARE : next.fall ? next.t : next.t + next.over;
    for (const hand of p.hands) {
      const local = (p.grips ?? grips)[hand];
      const last = holds.findLast((h) => h.by === p.by && h.hand === hand);
      const grip = (t, portrait) => {
        const s = at(t, portrait), [dx, dy] = p.steady ? local : turn(local, s.rot);
        return [s.x + dx, s.y + dy];
      };
      if (p.kept && last && last.off === p.t) { const earlier = last.at; last.off = off; last.at = (t, portrait) => (t < p.t ? earlier : grip)(t, portrait); continue; }
      holds.push({ prop: id, by: p.by, hand, from: i === 0 || p.t <= 0 ? -1 : p.t - (p.reach ?? REACH), on: i === 0 ? -1 : p.t, off, fade: p.fade ?? LET_GO, at: grip });
    }
  });

  // Somebody else's hands on it too: { by, hands, on, off, grips } without taking it over.
  for (const h of spec.helpers ?? []) for (const hand of h.hands ?? [0, 1]) {
    const local = (h.grips ?? grips)[hand];
    holds.push({ prop: id, by: h.by, hand, from: h.on - (h.reach ?? REACH), on: h.on, off: h.off, fade: h.fade ?? LET_GO, at: (t, portrait) => { const s = at(t, portrait), [dx, dy] = turn(local, s.rot); return [s.x + dx, s.y + dy]; } });
  }

  const contacts = [
    ...path.flatMap((p, i) => (i === 0 ? [] : [{ t: p.by ? p.t : p.t + p.over, kind: p.by ? (p.passed ? "transfer" : "grab") : p.fall ? "impact" : "place", who: p.by, sound: p.sound, opts: p.opts }])),
    ...(spec.touch ?? []).map((c) => ({ kind: "touch", ...c })),
  ].filter((c) => c.kind !== "grab" || c.sound || c.t > 0).sort((a, b) => a.t - b.t);

  // Where eyes look while the holder's own pose is still being worked out.
  function rough(t, homeOf) {
    const p = path[indexAt(t)];
    if (!p.by) { const [x, y] = value(p.at ?? p.fall, t); return [x, y - box[1] / 2]; }
    const [x, y] = homeOf(p.by, t);
    return [x, y + 60];
  }
  const centre = (t, portrait) => { const s = at(t, portrait), [dx, dy] = turn([0, -box[1] / 2], s.rot); return [s.x + dx, s.y + dy]; };
  return {
    id, at, point, holds, contacts, rough, centre, path,
    box: (t, portrait) => [...centre(t, portrait), box[0], box[1]],
    draw: spec.draw, z: spec.z, arms: spec.arms ?? true,
    material: spec.material, weight, allow: spec.allow ?? [], surface: spec.surface, hull: spec.hull, size: Math.max(...box),
  };
}

/** Map of id → prop for a scene. `free(id, t, portrait)` is an actor posed by its acts alone. */
export function buildProps(specs = {}, options) {
  return new Map(Object.entries(specs).map(([id, spec]) => [id, build(id, spec, options)]));
}

/** What the hands of actor `id` have to hold on to, for `actor.holds`. */
export const reachFor = (props, id) => [...props.values()].flatMap((p) => p.holds.filter((h) => h.by === id));

/** Weight of a hold at t: rises while reaching, 1 while holding, falls after letting go. */
export function gripWeight({ from, on, off, fade }, t) {
  if (t < from || t >= off + fade) return 0;
  if (t < on) return smooth(clamp((t - from) / (on - from)));
  return t <= off ? 1 : 1 - smooth((t - off) / fade);
}
