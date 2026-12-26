// Turns a compact scene description into a renderable scene: actors with automatic gaits and
// footsteps, shot cameras for landscape and portrait, and the framing data QA checks.
import { kf, clamp, lerp } from "../engine/math.js";
import { smooth, travel } from "../engine/anim.js";
import { CAST } from "../assets/characters/cast.js";
import { perform } from "../assets/characters/act.js";
import { cakeOnCar, car } from "../assets/props/story.js";
import { actorState2, placeOf, soundEvents } from "./motion2.js";
import { FX, drawFx, smear, smearWeight, timeWarp } from "./comedy.js";
import { stepsAt } from "./locomotion.js";
import { blob, drawRig, oval } from "../engine/rig.js";
import { INK } from "../assets/characters/toon.js";
import bibi from "../assets/characters/bibi.js";
import { remote } from "../assets/props/story.js";
import { lookOf } from "../assets/environments/looks.js";
import { weatherOf } from "../assets/environments/weather.js";
import { castShadow, contactShade, figure, outline, rimLight, shade } from "../engine/shadows.js";
import { gusts } from "../engine/wind.js";
import { byDepth } from "./depth.js";
import { bakeFollow } from "./camera.js";
import { buildProps, reachFor } from "./props.js";

export const CHARACTERS = Object.fromEntries(CAST.map((c) => [c.id, c]));
const FLOOR = 880;

const track = (t, value, fallback) => (value === undefined ? fallback : Array.isArray(value) ? kf(t, value) : value);
const value = (v, t) => (typeof v === "function" ? v(t) : v);
const keysOf = (value) => (Array.isArray(value) ? value : [[0, value]]);

// An actor's place in the tall picture, where it may have been staged elsewhere.
const tallPlace = (actor, t) => { const p = placeOf({ ...actor, ...actor.portrait }, t); return { ...p, x: p.x + (actor.portrait?.dx ?? 0) }; };

/** Options that place a sound at `wide` in the wide picture and at `tall` in the tall one. */
export const heardFrom = ({ x, k = 1 }, tall) => ({
  x, ...(k !== 1 && { k }),
  ...(tall && (Math.abs(tall.x - x) > 0.5 || Math.abs((tall.k ?? 1) - k) > 1e-3) && { v: { x: tall.x, k: tall.k ?? 1 } }),
});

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
  // `spec.wind` (1 = a summer breeze) moves hair, tails and cloth with the trees; `spec.weather`
  // brings its own. `spec.deep` holds what only the 2.5D picture uses: { look, state(t), focus,
  // leaves (true: some come down in front of the cast) }.
  // `spec.limits` keeps every body inside its design's squash limits and lands jumps softly, which
  // `motion: 3` always does.
  const weather = weatherOf(spec.weather), breeze = spec.wind ?? weather?.wind;
  const plain = (spec.cast ?? []).map((a) => ({ ...a, ...(breeze && { wind: breeze }), ...(spec.motion && { motion: spec.motion }), ...(spec.limits && { limits: true }), ...(!a.watch && spec.watch && { watch: spec.watch }) }));
  // Props are placed by the hands their holder's own acting gives; then the hands are put
  // exactly on the props. Reading the first from the actor without its holds keeps the two
  // from depending on each other.
  const byId = new Map(plain.map((c) => [c.id ?? c.who, c])), bare = new Map(byId);
  const props = buildProps(spec.props, { free: (id, t, portrait) => actorState2(bare.get(id), t, roughly, portrait) });
  const cast = plain.map((a) => { const holds = reachFor(props, a.id ?? a.who); return holds.length ? { ...a, holds } : a; });
  for (const a of cast) byId.set(a.id ?? a.who, a);
  const setAt = (t) => (typeof spec.set === "function" ? spec.set(t) : spec.set);
  const look = lookOf(spec.look ?? weather?.look), deepLook = spec.deep?.look ? lookOf(spec.deep.look) : look;
  // Where an actor's eyes should go when it watches someone or something.
  const faceOf = (a, t) => { const { x, y, k } = placeOf(a, t); return [x, y - 200 * k - (a.air ? kf(t, a.air) : 0)]; };
  const homeOf = (id, t) => faceOf(bare.get(id), t);
  // A held prop follows its holder, so the holder's own first pose looks only about there.
  const roughly = (name, t) => (!byId.has(name) && !spec.things?.[name] && props.has(name) ? props.get(name).rough(t, homeOf) : watch(name, t));
  function watch(name, t) {
    const actor = byId.get(name);
    if (actor) return faceOf(actor, t);
    const own = spec.things?.[name];
    if (own) return own(t, {});
    if (props.has(name)) return props.get(name).centre(t);
    throw new Error(`${spec.id}: nobody can watch "${name}"`);
  }
  // Impact holds: `t` below is always picture time; poses are read at choreography time.
  const time = timeWarp(spec.holds);
  const poseOf = (actor, t, portrait = false) => actorState2(actor, time.warp(t), watch, portrait);
  // In a scene with distance, whoever does not say how far away they are is in the front row,
  // ahead of all furniture, however high in the picture; their order among themselves stays.
  const deepStage = plain.some((a) => a.depth) || Object.values(spec.props ?? {}).some((p) => p.path?.some((phase) => phase.ground));
  const rowOf = (z, far) => (!deepStage || far || z >= FRONT_ROW ? z : FRONT_ROW - (FRONT_ROW - z) / 1e4);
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

  // Shots with `rig` follow with weight: worked out once per shot and format, then read.
  const rigs = new Map();
  function rigged(shot, portrait, follow, v) {
    const key = `${shots.indexOf(shot)}${portrait ? "p" : ""}`;
    if (!rigs.has(key)) rigs.set(key, bakeFollow((t) => { const { left, right, lead } = span(follow, t, portrait, shot); return { x: (left + right) / 2, lead, width: right - left }; }, shot.t, endOf(shot), { portrait, ...shot.rig, ...v.rig }));
    return rigs.get(key);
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
    if (follow && (shot.rig || v.rig)) {
      const { x, width } = rigged(shot, portrait, follow, v)(t);
      if (portrait) return { x, w: clamp(width + (v.pad ?? 40), v.min ?? 520, v.max ?? 820), anchor: v.anchor ?? 0.66, ...vy };
      const zoom = clamp(1920 / (width + (v.pad ?? 320)), v.min ?? 1.15, v.zoom ?? 1.9);
      return { x, y: v.y ?? FLOOR - 300 / zoom, zoom };
    }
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
    return { x: lerp(shot.x, end.x, p), y: lerp(shot.y, end.y, p), zoom: lerp(shot.zoom, end.zoom, p), ...((shot.rot || end.rot) && { rot: lerp(shot.rot ?? 0, end.rot ?? 0, p) }) };
  }

  // Dust and impacts: `[t, kind, who]`, placed where that actor's feet are at `t`.
  const effects = (spec.fx ?? []).map(([at, kind, who]) => {
    if (!FX[kind]) throw new Error(`${spec.id}: unknown effect "${kind}"`);
    const actor = byId.get(who), { x, y } = placeOf(actor, at), tall = tallPlace(actor, at), way = placeOf(actor, at + 0.12).x - placeOf(actor, Math.max(0, at - 0.12)).x;
    return { at, kind, x, y, tall, direction: Math.sign(way) || 1 };
  });

  // Hard running kicks up a little dust from exactly where each foot comes down.
  for (const actor of cast) {
    const plan = poseOf(actor, 0).plan;
    for (const { t: at, foot, speed, settle } of plan?.landings ?? []) {
      if (settle || speed * (actor.scale ?? 1) < 480 || at >= spec.duration) continue;
      const down = stepsAt(plan, at + 0.001).feet[foot];
      const before = stepsAt(plan, Math.max(0, at - 0.05)).feet[foot];
      const shift = tallPlace(actor, at).x - placeOf(actor, at).x;
      effects.push({ at, kind: "step", x: down.x, y: down.y, tall: { x: down.x + shift, y: down.y }, direction: Math.sign(down.x - before.x) || 1 });
    }
  }

  // Where a sound of `name` (an actor, a prop or a thing) comes from at choreography time t, in
  // both formats: `v` is there when the tall picture has it somewhere else.
  const source = (name, t) => {
    const of = (portrait) => {
      const actor = byId.get(name);
      if (actor) return portrait ? tallPlace(actor, t) : placeOf(actor, t);
      if (props.has(name)) return props.get(name).at(t, portrait);
      if (spec.things?.[name]) return { x: spec.things[name](t, { actor: (id) => stateOf(id, time.unwarp(t), portrait), portrait })[0], k: 1 };
      throw new Error(`${spec.id}: a sound comes from "${name}", which is not in the scene`);
    };
    return heardFrom(of(false), of(true));
  };

  // Body sounds keep the place they happen at. Which side they are heard on, and how near,
  // depends on the camera of the format being made, so the soundtrack works that out.
  const placed = [
    ...soundEvents(cast, spec.duration),
    ...effects.flatMap(({ at, kind, x, tall }) => FX[kind].sounds.map(([sound, gain]) => [at, sound, { ...heardFrom({ x }, tall), gain }])),
    // What a prop touches is heard on the moment it touches, and carries the contact's name.
    ...[...props.values()].flatMap((p) => p.contacts.filter((c) => c.sound).map((c) => [c.t, c.sound, { ...heardFrom(p.at(c.t), p.at(c.t, true)), contact: c.id, ...c.opts }])),
    // Gusts are heard in the leaves as they pass through them.
    ...(breeze && setAt(0)?.outdoor ? gusts(0, spec.duration - 1).map((g) => [g.t + 0.5, "n_leaves", { x: 1500, gain: Math.round(14 * g.power * Math.min(breeze, 1.6)) / 100, own: true }]) : []),
  ];
  const body = placed.map(([at, sound, opts]) => [time.unwarp(at), sound, opts]);
  // A sound may say who or what makes it (`on: "pail"`); a voice belongs to whoever has it.
  const authored = (spec.sfx ?? []).map(([at, sound, opts = {}]) => {
    const { on, ...rest } = opts, voice = spec.motion >= 3 && rest.x === undefined && rest.pan === undefined ? plain.find((a) => sound.startsWith(`${a.who}_`)) : undefined, who = on ?? (voice && (voice.id ?? voice.who));
    return [time.unwarp(at), sound, who ? { ...source(who, at), ...rest } : rest];
  });

  return {
    id: spec.id,
    duration: spec.duration,
    shots,
    // Entries that share one computed camera are one shot.
    cuts: shots.slice(1).filter((s, i) => !s.at || s.at !== shots[i].at).map((s) => s.t),
    /** The same scene with some of its description changed: an object, or (spec) → object. */
    vary: (change) => scene({ ...spec, ...(typeof change === "function" ? change(spec) : change) }),
    place: (t) => setAt(time.warp(t))?.id,
    ...(spec.transitionIn && { transitionIn: spec.transitionIn }),
    ...(spec.transitionOut && { transitionOut: spec.transitionOut }),
    ...(spec.irisAt && { irisAt: spec.irisAt }),
    ...(spec.shake && { shake: spec.shake }),
    ...(look && { light: { glow: look.glow, shade: look.shade } }),
    ...(deepLook && { lightFor: (render) => { const own = render ? deepLook : look; return own && { glow: own.glow, shade: own.shade }; } }),
    ...(breeze && { wind: breeze }),
    ...(look?.shadow.alpha && { sun: look.shadow }),
    // Tracked props for the continuity checks: state(t) of each and what it touches when.
    props: [...props.values()].map((p) => ({ id: p.id, guide: p.guide === true, at: (t, portrait) => p.at(time.warp(t), portrait), contacts: p.contacts.map((c) => ({ ...c, t: time.unwarp(c.t) })), holds: p.holds, material: p.material, allow: p.allow, surface: p.surface, hull: p.hull, size: p.size, point: (name, t, portrait) => p.point(name, time.warp(t), portrait), box: (t, portrait) => p.box(time.warp(t), portrait), row: (t) => value(p.z, time.warp(t)) ?? p.at(time.warp(t)).y, capacity: p.capacity, solid: p.solid, group: p.group, important: p.important })),
    ...(spec.lapse && { lapse: spec.lapse }),
    // [[from, to, why]]: sudden changes that are the joke, not a glitch (motion and prop checks).
    ...(spec.intended && { intended: spec.intended }),
    // Where a sound made by `name` at picture time t comes from, for recordings added later.
    source: (name, t) => source(name, time.warp(t)),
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
    actor: (id, t, portrait) => stateOf(id, t, portrait),
    /** Actors on stage at t with their row, back to front. */
    order: (t, portrait) => byDepth(cast.filter((a) => time.warp(t) >= (a.from ?? 0) && time.warp(t) < (a.to ?? Infinity)).map((a) => { const s = poseOf(a, t, portrait); return { id: a.id ?? a.who, z: rowOf(a.z ?? s.y, a.depth), s }; })),
    outdoor: Boolean(setAt(0)?.outdoor), bounds: setAt(0)?.bounds, surfaces: setAt(0)?.surfaces,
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
      const portrait = Boolean(g.portrait), { deep } = g;
      const api = { c, t, portrait, deep, sway: (id) => (deep ? props.get(id).sway(t, portrait) : 0), prop: (id) => props.get(id).at(t, portrait), actor: (id) => stateOf(id, picture, portrait), hand: (id, i) => handOf(stateOf(id, picture, portrait), i), shot: shotAt(picture) };
      const set = setAt(t);
      const sun = deep ? deepLook : look;
      const state = { ...(sun && { look: sun }), ...spec.state?.(t), ...(deep && { leaves: spec.deep?.leaves, ...spec.deep?.state?.(t) }) }, blur = (deep && spec.deep?.focus?.(t)) ?? spec.focus?.(t) ?? {};
      if (deep) g.pieces = [];
      g.soft(blur.back ?? 0, (p) => set.back(p, t + (spec.clock ?? 0), state));
      weather?.back?.(c, t, g.air, sun);
      const actors = cast.filter((a) => t >= (a.from ?? 0) && t < (a.to ?? Infinity)).map((a) => { const s = poseOf(a, picture, portrait); return { a, s, far: Boolean(a.depth), z: rowOf(a.z ?? s.y, a.depth) }; });
      const things = [...props.values()].filter((p) => p.draw).map((prop) => { const s = prop.at(t, portrait); const far = s.k < 1; return { prop, s, far, z: rowOf(value(prop.z, t) ?? s.y, far) }; });
      let pieces = [];
      if (deep) {
        pieces = g.pieces; g.pieces = null;
        // Furniture nobody is behind goes down first, under what the scene lays on the floor.
        // Only what stands in the distance can be behind it: somebody sitting or flying is higher
        // in the picture, not farther away.
        const last = Math.min(Infinity, ...[...actors, ...things].filter((p) => p.far).map((p) => p.z));
        if (deep.occlusion) for (const { foot } of pieces) if (foot) shade(c, foot[0], foot[1] - 3, foot[2], Math.max(12, foot[2] * 0.09), 0.42);
        for (const piece of pieces) if (piece.z <= last) piece.paint(c);
        pieces = pieces.filter((piece) => piece.z > last);
        floorShadows(c, { actors, things, sun, deep, api, scale: g.cam.scale });
      }
      spec.under?.(api);
      const present = byDepth([...actors, ...things, ...pieces]);
      let between = false;
      for (const { a, s, prop, z, paint, mask, blit } of present) {
        // Props at depth `spec.split` sit between actors behind and in front of them.
        if (!between && spec.split !== undefined && z > spec.split) { spec.middle?.(api); between = true; }
        if (paint) { paint(c); continue; }
        if (prop) {
          if (deep?.contact) restShade(c, prop, s);
          drawProp(c, prop, s, api);
          // The hands that hold it lie over it.
          if (prop.arms) for (const h of prop.holds) if (t >= h.on && t <= h.off + h.fade * 0.5) armOver(c, poseOf(byId.get(h.by), picture, portrait), h.hand, t);
          continue;
        }
        let drawn = s;
        for (const [who, t0, t1] of spec.smears ?? []) {
          const weight = who === (a.id ?? a.who) ? smearWeight(t, t0, t1) : 0;
          if (weight > 0) drawn = smear(c, drawn, weight, Math.sign(s.speed) || 1);
        }
        if (!deep) { perform(c, drawn.ch, { ...drawn, t, sun: look?.shadow }); continue; }
        if (deep.contact) seatShade(c, s);
        if (blit && drawn === s) blit(c); else drawRig(c, drawn.ch, { ...drawn, expression: drawn.face, t });
        if (mask && sun?.shadow.alpha) rimLight(c, mask, sun.shadow.dx, sun.glow.color, deep.rim);
        if (deep.debug === "depth") mark(c, s, z);
      }
      if (!between) spec.middle?.(api);
      spec.over?.(api);
      // Dust ages in picture time: it keeps drifting through an impact hold.
      for (const e of effects) { const { x, y } = portrait ? e.tall : e; drawFx(c, e.kind, x, y, picture - time.unwarp(e.at), e.direction); }
      g.soft(blur.front ?? 0, (p) => set.front(p, t + (spec.clock ?? 0), state));
      weather?.front?.(c, t, g.air, sun);
      spec.hud?.(api);
    },
  };
}

// --- Light and shade of the 2.5D picture ----------------------------------------------------

// Things are drawn at their own size; one farther back is the same drawing, smaller.
function drawProp(c, prop, s, api) {
  if (s.k === 1) return prop.draw(c, s, api);
  c.save(); c.translate(s.x, s.y); c.scale(s.k, s.k); c.translate(-s.x, -s.y);
  prop.draw(c, s, api);
  c.restore();
}

const FRONT_ROW = 860; // in front of all furniture
const FLOOR_FROM = 780; // surfaces above this line are seats and tables, not floor
const feetAt = (s) => s.y - (s.pose.lift ?? 0) * s.scale;
const WIDE = { bruno: 92, bibi: 58, mimi: 62, toro: 74, koko: 56, pipo: 30, zipp: 66 };
// How far to each side a standing body reaches with its arms, ears and tail (rig px).
const REACH = { bruno: 235, bibi: 265, mimi: 205, toro: 195, koko: 255, pipo: 112, zipp: 195 };

// Everything that lies on the floor, under all of the cast: shadows away from the light, a
// soft pool under each body and a darker one under each foot that carries it.
function floorShadows(c, { actors, things, sun, deep, api, scale }) {
  const size = scale * deep.mask;
  actors.forEach((item, i) => {
    const { s } = item, tall = s.ch.top * s.scale, reach = (Math.abs(s.pose.roll ?? 0) > 0.12 ? tall * 0.9 : REACH[s.who] * s.scale) + Math.max(...(s.pose.stretch ?? [0])) * s.scale, feet = feetAt(s);
    if (deep.shadows || deep.rim) Object.assign(item, figure(i, c, [s.x - reach, feet - tall * 1.3, reach * 2, tall * 1.3 + 50 * s.scale], size, (m) => drawRig(m, s.ch, { ...s, expression: s.face, t: api.t })));
    if (s.ground < FLOOR_FROM) return;
    // Coming off a seat, the shadow fades in on the floor instead of sliding down the furniture.
    const share = s.k === 1 ? clamp((s.ground - FLOOR_FROM) / 90) : 1, floor = s.k === 1 ? Math.max(s.ground, 868) : s.ground, lift = Math.max(0, floor - feet);
    if (deep.shadows && sun) castShadow(c, item.mask, share < 1 ? { ...sun.shadow, alpha: sun.shadow.alpha * share } : sun.shadow, floor, lift);
    if (!deep.contact) return;
    const { k, alpha } = contactShade(lift), wide = WIDE[s.who] * s.scale;
    shade(c, s.x, floor + 3 * s.scale, wide * 1.3 * k, wide * 0.27 * k, 0.4 * alpha * share);
    for (const foot of s.contacts ?? []) { const own = contactShade((foot.up + lift) * 2.2); shade(c, foot.x, foot.y + 3 * s.scale, 34 * s.scale * own.k, 9 * s.scale * own.k, 0.5 * own.alpha); }
  });
  things.forEach(({ prop, s }, i) => {
    if (!(prop.floor >= FLOOR_FROM + 60) || !deep.shadows || !sun) return;
    const reach = prop.size * 1.25 * s.k, [x, y] = prop.centre(api.t, api.portrait), low = lowest(prop, s);
    castShadow(c, outline(actors.length + i, [x - reach, y - reach, reach * 2, reach * 2], size, (m) => drawProp(m, prop, s, { ...api, c: m })), sun.shadow, Math.max(prop.floor, s.state === "IDLE" ? low : 0), Math.max(0, prop.floor - low));
  });
}
const lowest = (prop, s) => s.y + s.k * Math.max(...(prop.hull ?? [[0, 0]]).map(([x, y]) => x * Math.sin(s.rot) + y * Math.cos(s.rot)));

// Shade under a prop, on whatever it stands on or has just left.
function restShade(c, prop, s) {
  if (prop.floor === undefined) return;
  const low = lowest(prop, s), resting = s.state === "IDLE" || s.state === "IMPACT" || s.state === "RELEASE", { k, alpha } = contactShade(resting ? 0 : prop.floor - low);
  if (prop.floor - low < -60) return;
  const xs = (prop.hull ?? [[-20, 0], [20, 0]]).map(([x, y]) => x * Math.cos(s.rot) - y * Math.sin(s.rot)), wide = ((Math.max(...xs) - Math.min(...xs)) / 2) * s.k;
  shade(c, s.x + ((Math.max(...xs) + Math.min(...xs)) / 2) * s.k, (resting ? low : prop.floor) + 1, (wide + 9) * k, (wide * 0.16 + 5) * k, 0.46 * alpha);
}
// Shade under somebody sitting, sleeping or perched above the floor.
function seatShade(c, s) {
  const wide = WIDE[s.who] * s.scale;
  if (s.perched > 0) return shade(c, s.x, feetAt(s) + 2, wide * 1.1, wide * 0.3, 0.4 * s.perched);
  if (s.ground >= FLOOR_FROM) return;
  const { k, alpha } = contactShade(s.ground - s.y);
  shade(c, s.x, s.ground + 16 * s.scale, wide * 1.55 * k, wide * 0.36 * k, 0.45 * alpha);
}
// Debug view: the row an actor is sorted by.
function mark(c, s, z) {
  c.save(); c.font = "bold 30px monospace"; c.textAlign = "center"; c.lineWidth = 6; c.strokeStyle = "#fff"; c.fillStyle = "#301040";
  const text = `${s.who} z${Math.round(z)} k${s.k.toFixed(2)}`;
  c.strokeText(text, s.x, s.y + 34); c.fillText(text, s.x, s.y + 34); c.restore();
}
