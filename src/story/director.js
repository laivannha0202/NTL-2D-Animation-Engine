// Turns a compact scene description into a renderable scene: actors with automatic gaits and
// footsteps, shot cameras for landscape and portrait, and the framing data QA checks.
import { kf, clamp, lerp } from "../engine/math.js";
import { smooth, travel } from "../engine/anim.js";
import { CAST } from "../assets/characters/cast.js";
import { perform } from "../assets/characters/act.js";
import { cakeOnCar, car } from "../assets/props/story.js";
import { actorState2, soundEvents } from "./motion2.js";
import { FX, drawFx, smear, smearWeight, timeWarp } from "./comedy.js";
import { stepsAt } from "./locomotion.js";
import { blob, drawRig, oval } from "../engine/rig.js";
import { INK } from "../assets/characters/toon.js";
import bibi from "../assets/characters/bibi.js";
import { remote } from "../assets/props/story.js";
import { lookOf } from "../assets/environments/looks.js";
import { buildProps, reachFor } from "./props.js";

export const CHARACTERS = Object.fromEntries(CAST.map((c) => [c.id, c]));
const FLOOR = 880;

const track = (t, value, fallback) => (value === undefined ? fallback : Array.isArray(value) ? kf(t, value) : value);
const value = (v, t) => (typeof v === "function" ? v(t) : v);
const keysOf = (value) => (Array.isArray(value) ? value : [[0, value]]);

// World position of hand `i` (0 is screen-left in front view).
export const handOf = (state, i = 0) => state.hand(i);

// BIBI's remote in her paws; the striking paw is drawn over it so the contact shows.
export function drawPressing(c, s, down) {
  const [x, y] = s.hand(0), side = Math.sin(s.yaw) >= 0 ? 1 : -1;
  remote(c, x + side * 16, y - 4, { press: down ? 1 : 0, scale: 0.72, lit: down });
  blob(c, oval(...s.hand(1), 10, 11), bibi.palette[0][0], { ink: INK, line: 4.5, size: 11 });
}

/** Redraw the arm (or wing) of hand `i` over what it holds. */
export function armOver(c, s, i, t) {
  const side = i ? "L" : "R";
  for (const part of s.ch.parts) if ([`arm${side}`, `hand${side}`, `wing${side}`].includes(part.name)) drawRig(c, s.ch, { ...s, expression: undefined, t, only: part.name });
}

// The remote-controlled car following x (and optionally y) keyframes.
export function rolling(t, x, y = FLOOR) {
  const { distance, speed } = travel(t, keysOf(x));
  return {
    x: track(t, x), y: track(t, y, FLOOR), speed,
    spin: distance / 17,
    dir: speed < -30 ? -1 : 1,
    jiggle: clamp(-speed / 900, -0.8, 0.8) + 0.04 * Math.sin(t * 5),
  };
}

// Draw the car (with the cake unless `bare`), leaning antenna and speed lines.
export function drawRolling(c, r, { scale = 0.88, bare = false, squash = 1, dir = r.dir } = {}) {
  const antenna = clamp(-r.speed / 800, -0.6, 0.6);
  if (bare) car(c, r.x, r.y, { dir, spin: r.spin, antenna, scale });
  else cakeOnCar(c, r.x, r.y, { dir, spin: r.spin, antenna, jiggle: r.jiggle, squash, scale });
  if (Math.abs(r.speed) < 380) return;
  c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 7; c.lineCap = "round";
  for (const [dy, len] of [[-30, 90], [-74, 130], [-126, 70]]) {
    c.beginPath(); c.moveTo(r.x - dir * 110 * scale, r.y + dy * scale); c.lineTo(r.x - dir * (110 + len) * scale, r.y + dy * scale); c.stroke();
  }
}

// Motor sound for every keyframe segment in which the car actually moves.
export function motors(keys, gain = 0.6) {
  return keys.slice(1).flatMap(([t1, x1], i) => {
    const [t0, x0] = keys[i];
    const distance = Math.abs(x1 - x0), dur = Math.round((t1 - t0) * 100) / 100;
    if (distance < 40 || dur <= 0) return [];
    return [[t0, "n_motor", { dur: Math.min(dur, 3), rate: clamp(0.75 + distance / dur / 2400, 0.75, 1.15), gain: gain * 0.75 }]];
  });
}

// Where each set sounds like it is, unless the scene says otherwise.
const SET_SOUND = {
  house: { space: "garden", surface: "grass" },
  yard: { space: "garden", surface: "grass" },
  kitchen: { space: "kitchen", surface: "tile" },
  living: { space: "living", surface: "wood" },
  workshop: { space: "workshop", surface: "concrete" },
};

export function scene(spec) {
  // `spec.watch` is what everyone without a focus of their own keeps an eye on.
  // `spec.motion: 3` turns on planted feet, knees and the gaze chain for the whole cast.
  const plain = (spec.cast ?? []).map((a) => ({ ...a, ...(spec.motion && { motion: spec.motion }), ...(!a.watch && spec.watch && { watch: spec.watch }) }));
  // Props are placed by the hands their holder's own acting gives; then the hands are put
  // exactly on the props. Reading the first from the actor without its holds keeps the two
  // from depending on each other.
  const byId = new Map(plain.map((c) => [c.id ?? c.who, c]));
  const props = buildProps(spec.props, { free: (id, t, portrait) => actorState2(bare.get(id), t, roughly, portrait) });
  const cast = plain.map((a) => { const holds = reachFor(props, a.id ?? a.who); return holds.length ? { ...a, holds } : a; });
  for (const a of cast) byId.set(a.id ?? a.who, a);
  const bare = new Map(plain.map((c) => [c.id ?? c.who, c]));
  const setAt = (t) => (typeof spec.set === "function" ? spec.set(t) : spec.set);
  const look = lookOf(spec.look);
  // Where an actor's eyes should go when it watches someone or something.
  const homeOf = (id, t) => { const a = bare.get(id); return [kf(t, keysOf(a.x)), (a.y === undefined ? FLOOR : track(t, a.y)) - 200 - (a.air ? kf(t, a.air) : 0)]; };
  // A held prop follows its holder, so the holder's own first pose looks only about there.
  const roughly = (name, t) => (!byId.has(name) && !spec.things?.[name] && props.has(name) ? props.get(name).rough(t, homeOf) : watch(name, t));
  function watch(name, t) {
    const actor = byId.get(name);
    if (actor) return [kf(t, keysOf(actor.x)), (actor.y === undefined ? FLOOR : track(t, actor.y)) - 200 - (actor.air ? kf(t, actor.air) : 0)];
    const own = spec.things?.[name];
    if (own) return own(t, {});
    if (props.has(name)) return props.get(name).centre(t);
    throw new Error(`${spec.id}: nobody can watch "${name}"`);
  }
  // Impact holds: `t` below is always picture time; poses are read at choreography time.
  const time = timeWarp(spec.holds);
  const poseOf = (actor, t, portrait = false) => actorState2(actor, time.warp(t), watch, portrait);
  const stateOf = (id, t, portrait = false) => poseOf(byId.get(id), t, portrait);

  // Where a named actor or thing is: { x, y (centre), w, h }.
  const locate = (name, t, portrait) => {
    const actor = byId.get(name);
    if (actor) {
      const s = poseOf(actor, t, portrait);
      const h = s.ch.height * 3.6 * s.scale;
      return { x: s.x, y: s.y - (s.pose.lift ?? 0) * s.scale - h / 2, w: h * 0.55, h };
    }
    const thing = spec.things?.[name] ?? (props.has(name) && ((at) => props.get(name).box(at, portrait)));
    if (!thing) throw new Error(`${spec.id}: unknown subject "${name}"`);
    const [x, y, w = 160, h = 180] = thing(t, { actor: (id) => stateOf(id, t, portrait), portrait });
    return { x, y, w, h };
  };

  const shots = spec.shots;
  const shotAt = (t) => shots.findLast((s) => s.t <= t + 1e-6) ?? shots[0];
  const endOf = (shot) => shots[shots.indexOf(shot) + 1]?.t ?? spec.duration;

  // Smoothed bounding span of the followed subjects.
  function span(names, t, portrait, shot) {
    let left = 0, right = 0, lead = 0, n = 0;
    for (let i = -4; i <= 4; i++) {
      const at = clamp(t + i * 0.07, shot.t, endOf(shot) - 0.01);
      const found = names.map((name) => locate(name, at, portrait));
      left += Math.min(...found.map((f) => f.x - f.w / 2));
      right += Math.max(...found.map((f) => f.x + f.w / 2));
      lead += found[0].x;
      n++;
    }
    return { left: left / n, right: right / n, lead: lead / n };
  }

  function view(t, portrait) {
    const shot = shotAt(t);
    // A shot may compute its own camera.
    if (shot.at) return shot.at(t, portrait);
    const p = smooth(clamp((t - shot.t) / Math.max((shot.hold ?? endOf(shot) - shot.t), 0.001)));
    const v = portrait ? (shot.v ?? {}) : shot;
    // Portrait: the height at the middle of the frame, when the shot chooses one.
    const vy = portrait && v.y !== undefined && { y: lerp(v.y, v.to?.y ?? v.y, p) };
    const follow = portrait ? (v.follow ?? shot.follow) : shot.follow;
    const to = v.to ?? {};
    if (follow) {
      const { left, right, lead } = span(follow, t, portrait, shot);
      const need = right - left + (v.pad ?? (portrait ? 40 : 320));
      if (portrait) {
        const w = clamp(need, v.min ?? 520, v.max ?? 820);
        // Too wide for a phone: stay with the lead subject.
        const x = clamp((left + right) / 2, lead - w * 0.27, lead + w * 0.27);
        return { x, w, anchor: v.anchor ?? 0.66, ...vy };
      }
      const zoom = clamp(1920 / need, v.min ?? 1.15, v.zoom ?? 1.9);
      return { x: (left + right) / 2, y: v.y ?? FLOOR - 300 / zoom, zoom };
    }
    if (portrait) {
      const x = v.x ?? shot.x, w = v.w ?? (1920 / shot.zoom) * 0.6;
      return { x: lerp(x, to.x ?? (v.x === undefined ? (shot.to?.x ?? x) : x), p), w: lerp(w, to.w ?? w, p), anchor: v.anchor ?? 0.66, ...vy };
    }
    const end = { ...shot, ...shot.to };
    return { x: lerp(shot.x, end.x, p), y: lerp(shot.y, end.y, p), zoom: lerp(shot.zoom, end.zoom, p) };
  }

  // Dust and impacts: `[t, kind, who]`, placed where that actor's feet are at `t`.
  const effects = (spec.fx ?? []).map(([at, kind, who]) => {
    if (!FX[kind]) throw new Error(`${spec.id}: unknown effect "${kind}"`);
    const keys = keysOf(byId.get(who).x);
    const before = kf(Math.max(0, at - 0.12), keys), after = kf(at + 0.12, keys), x = kf(at, keys);
    return { at, kind, x, y: track(at, byId.get(who).y, FLOOR), direction: Math.sign(after - before) || 1 };
  });

  // Hard running kicks up a little dust from exactly where each foot comes down.
  for (const actor of cast) {
    const plan = poseOf(actor, 0).plan;
    for (const { t: at, foot, speed, settle } of plan?.landings ?? []) {
      if (settle || speed * (actor.scale ?? 1) < 480 || at >= spec.duration) continue;
      const down = stepsAt(plan, at + 0.001).feet[foot];
      const before = stepsAt(plan, Math.max(0, at - 0.05)).feet[foot];
      effects.push({ at, kind: "step", x: down.x, y: down.y, direction: Math.sign(down.x - before.x) || 1 });
    }
  }

  // Body sounds sit where they happen on screen; those far outside the frame are dropped.
  const placed = [
    ...soundEvents(cast, spec.duration),
    ...effects.flatMap(({ at, kind, x }) => FX[kind].sounds.map(([sound, gain]) => [at, sound, { x, gain }])),
    // What a prop touches is heard on the moment it touches.
    ...[...props.values()].flatMap((p) => p.contacts.filter((c) => c.sound).map((c) => [c.t, c.sound, { x: p.at(c.t).x, ...c.opts }])),
  ];
  const body = placed.flatMap(([at, sound, { x, ...opts }]) => {
    const t = time.unwarp(at), cam = view(t, false), half = 960 / cam.zoom, off = (x - cam.x) / half;
    return Math.abs(off) > 1.25 ? [] : [[t, sound, { pan: Math.round(clamp(off, -1, 1) * 45) / 100, ...opts }]];
  });
  const authored = (spec.sfx ?? []).map(([at, ...rest]) => [time.unwarp(at), ...rest]);

  return {
    id: spec.id,
    duration: spec.duration,
    shots,
    cuts: shots.slice(1).map((s) => s.t),
    ...(spec.transitionIn && { transitionIn: spec.transitionIn }),
    ...(spec.transitionOut && { transitionOut: spec.transitionOut }),
    ...(spec.irisAt && { irisAt: spec.irisAt }),
    ...(spec.shake && { shake: spec.shake }),
    ...(look && { light: { glow: look.glow, shade: look.shade } }),
    // Tracked props for the continuity checks: state(t) of each and what it touches when.
    props: [...props.values()].map((p) => ({ id: p.id, at: (t, portrait) => p.at(time.warp(t), portrait), contacts: p.contacts.map((c) => ({ ...c, t: time.unwarp(c.t) })), holds: p.holds, material: p.material, allow: p.allow, surface: p.surface, hull: p.hull, size: p.size, point: (name, t) => p.point(name, time.warp(t)) })),
    ...(spec.lapse && { lapse: spec.lapse }),
    // [[from, to, why]]: sudden changes that are the joke, not a glitch (motion and prop checks).
    ...(spec.intended && { intended: spec.intended }),
    music: spec.music,
    ambience: spec.ambience,
    // What the soundtrack needs at scene time t: the ground underfoot and the space heard.
    surfaceAt: (t) => {
      const local = time.warp(t);
      const named = Array.isArray(spec.surface) ? spec.surface.findLast(([at]) => at <= local)?.[1] : spec.surface;
      return named ?? SET_SOUND[setAt(local)?.id]?.surface;
    },
    spaceAt: (t) => SET_SOUND[setAt(time.warp(t))?.id]?.space,
    sfx: [...authored, ...body].filter(([t]) => t >= 0 && t < spec.duration),
    // Who is in the scene and the posed actor at time t, for measurements and tests.
    actors: cast.map((a) => ({ id: a.id ?? a.who, from: a.from ?? 0, to: Math.min(a.to ?? spec.duration, spec.duration) })),
    actor: (id, t) => stateOf(id, t),
    camera: (t) => {
      const cam = view(t, false), punch = time.punch(t);
      return punch === 1 ? cam : { ...cam, zoom: (cam.zoom ?? 1) * punch };
    },
    vertical: (t) => view(t, true),
    // Subjects each shot promises to keep on screen (checked by QA in both formats).
    subjects(t, portrait) {
      const shot = shotAt(t);
      const names = (portrait ? (shot.v?.see ?? shot.see) : shot.see) ?? [];
      return names.map((name) => ({ name, ...locate(name, t, portrait) }));
    },
    draw(g, now) {
      const { c } = g;
      // A freeze frame holds the action while the camera keeps easing in.
      const picture = Math.min(now, spec.freezeAt ?? Infinity);
      // Props and custom layers follow the choreography, so they hold on impact too.
      const t = time.warp(picture);
      const portrait = Boolean(g.portrait);
      const api = { c, t, portrait, prop: (id) => props.get(id).at(t, portrait), actor: (id) => stateOf(id, picture, portrait), hand: (id, i) => handOf(stateOf(id, picture, portrait), i), shot: shotAt(picture) };
      const set = setAt(t);
      const state = { ...(look && { look }), ...spec.state?.(t) }, blur = spec.focus?.(t) ?? {};
      g.soft(blur.back ?? 0, (p) => set.back(p, t + (spec.clock ?? 0), state));
      spec.under?.(api);
      const present = [
        ...cast.filter((a) => t >= (a.from ?? 0) && t < (a.to ?? Infinity)).map((a) => { const s = poseOf(a, picture, portrait); return { a, s, z: a.z ?? s.y }; }),
        ...[...props.values()].filter((p) => p.draw).map((prop) => { const s = prop.at(t, portrait); return { prop, s, z: value(prop.z, t) ?? s.y }; }),
      ].sort((p, q) => p.z - q.z);
      let between = false;
      for (const { a, s, prop, z } of present) {
        // Props at depth `spec.split` sit between actors behind and in front of them.
        if (!between && spec.split !== undefined && z > spec.split) { spec.middle?.(api); between = true; }
        if (prop) {
          prop.draw(c, s, api);
          // The hands that hold it lie over it.
          if (prop.arms) for (const h of prop.holds) if (t >= h.on && t <= h.off + h.fade * 0.5) armOver(c, poseOf(byId.get(h.by), picture, portrait), h.hand, t);
          continue;
        }
        let drawn = s;
        for (const [who, t0, t1] of spec.smears ?? []) {
          const weight = who === (a.id ?? a.who) ? smearWeight(t, t0, t1) : 0;
          if (weight > 0) drawn = smear(c, drawn, weight, Math.sign(s.speed) || 1);
        }
        perform(c, drawn.ch, { ...drawn, t, sun: look?.shadow });
      }
      if (!between) spec.middle?.(api);
      spec.over?.(api);
      // Dust ages in picture time: it keeps drifting through an impact hold.
      for (const e of effects) drawFx(c, e.kind, e.x, e.y, picture - time.unwarp(e.at), e.direction);
      g.soft(blur.front ?? 0, (p) => set.front(p, t + (spec.clock ?? 0), state));
      spec.hud?.(api);
    },
  };
}
