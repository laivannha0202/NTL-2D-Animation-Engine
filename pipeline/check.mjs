// Everything that can be judged without rendering: movement, props, continuity, camera and the
// sound events, read from the same functions the picture and the mix are made from.
import { ROOT, config } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { RATE, STEMS, cueSheet, cueTuning } from "./audio.mjs";
import { measureScene } from "./motion-check.mjs";
import { compositionIssues, planIssues } from "./composition.mjs";
import { issue, bySeverity } from "./issues.mjs";
import { cameraFor, transitionOf } from "../src/engine/stage.js";
import { fromScreen, toScreen } from "../src/engine/projection.js";
import { headOf, trunkOf } from "../src/story/motion2.js";
import { hidden, inside, orderFlicker } from "../src/story/depth.js";
import { boxHull, meets, overlap, placed } from "../src/story/collide.js";

const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const POP = 2.6;
const shotIndex = (scene, t) => { const i = (scene.shots ?? []).findLastIndex((s) => s.t <= t + 1e-6); return i < 0 ? null : i + 1; };
export const seesAt = (cam, size, x, y) => {
  const [u, v] = toScreen(cam, size.width, size.height, x, y);
  return { u, v, inside: u >= 0 && u <= size.width && v >= 0 && v <= size.height };
};

/** Frames of a series that jump: [{ i, step }] where one frame moves far more than its neighbours. */
export function jumps(steps, least) {
  return steps.flatMap((step, i) => (step > least && step > POP * Math.max(steps[i - 1] ?? 0, steps[i + 1] ?? 0) ? [{ i, step }] : []));
}

function motionIssues(entry, base) {
  const { scene } = entry, out = [], intended = (t) => scene.intended?.find(([a, b]) => t >= a && t <= b)?.[2];
  const planted = scene.actors?.length && scene.actors.some(({ id, from }) => scene.actor(id, from).plan);
  // Size and row on the floor change with the steps, never by themselves.
  for (const { id, from, to } of scene.actors) {
    let last;
    for (let f = Math.ceil(from * base.fps); f < to * base.fps; f++) {
      const s = scene.actor(id, f / base.fps), jump = last ? Math.abs(s.k / last.k - 1) * (base.fps / 30) : 0;
      if (jump > 0.05) { out.push(issue({ ...base, character: id, t: f / base.fps, category: "depth-jump", severity: "HIGH", actual: `size changes ${round(jump * 100)}% in a frame`, expected: "a walk through the depth of the set", fix: "give `depth` more time" })); break; }
      // A body off the ground needs to say where the ground is, or its shadow flies along.
      if (!out.some((o) => o.character === id && o.category === "shadow-surface") && ["airborne", "falling", "dangling"].includes(s.support) && last && !s.grounded && Math.abs(s.y - last.y) > 3) out.push(issue({ ...base, character: id, t: f / base.fps, category: "shadow-surface", severity: "LOW", actual: "the shadow rises with the body", expected: "it stays on the floor", fix: "name the surface: `ground: 880` on the actor" }));
      last = s;
    }
  }
  for (const row of measureScene(scene, base.fps)) {
    const add = (o) => out.push(issue({ ...base, character: row.id, ...o }));
    if (planted && row.feet && row.feet.slide > 1) add({ t: row.feet.slideAt, category: "foot-slide", severity: row.feet.slide > 4 ? "HIGH" : "MEDIUM", actual: `${row.feet.slide} px in a frame`, expected: "a planted foot stays put (<= 1 px)", cause: "an act moves the body faster than the step plan", fix: "keyframe x instead of moving the feet in an act" });
    if (row.short) add({ t: 0, category: "short-contact", severity: "LOW", actual: `${row.short} contacts under two frames`, expected: ">= 2 frames at 30 fps", fix: "slow the run or lengthen the segment" });
    if (row.boneError > 0.5) add({ t: 0, category: "bone-stretch", severity: "HIGH", actual: `${row.boneError} px`, expected: "fixed bone lengths" });
    if (row.limitFrames) add({ t: 0, category: "joint-limit", severity: "MEDIUM", actual: `${row.limitFrames} frames outside the squash limits`, expected: "inside the character's limits" });
    for (const p of row.pops) {
      const why = intended(p.t) ?? (p.impact ? "squash on landing" : undefined), body = p.key === "hand";
      add({ t: p.t, category: `${p.key}-pop`, severity: why ? "INFO" : body && p.value > 0.6 ? "MEDIUM" : "LOW", actual: `${round(p.value, 2)}${body ? " arm lengths" : ""} in one frame`, expected: why ? `intended: ${why}` : "a change spread over several frames", fix: "give the act more time, or list the moment in `intended`" });
    }
    const seen = new Set();
    for (const g of row.grips.filter((x) => x.miss > 6).sort((a, b) => b.miss - a.miss)) {
      if (seen.has(g.prop)) continue;
      seen.add(g.prop);
      add({ t: g.t, prop: g.prop, category: "grip", severity: g.miss > 20 ? "HIGH" : "MEDIUM", actual: `hand ${round(g.miss)} px off its grip`, expected: "<= 6 px while holding", cause: "the prop is out of the arm's reach", fix: "bring the character or the prop closer" });
    }
  }
  return out;
}

function propIssues(entry, base, size, cues) {
  const { scene, frames } = entry, { fps } = base, out = [], known = new Map((scene.props ?? []).map((p) => [p.id, p])), portrait = size.height > size.width;
  out.push(...solidIssues(scene, frames, base, portrait), ...pourIssues(scene, frames, base));
  for (const p of known.values()) {
    const track = Array.from({ length: frames }, (_, f) => p.at(f / fps, portrait));
    const allowed = (t) => scene.intended?.find(([a, b]) => t >= a && t <= b)?.[2] ?? p.allow.find(([a, b]) => t >= a && t <= b)?.[2];
    const add = (f, o) => { const why = allowed(f / fps); out.push(issue({ ...base, prop: p.id, t: f / fps, shot: shotIndex(scene, f / fps), ...o, ...(why && { severity: "INFO", expected: `intended: ${why}` }) })); };
    const diff = (read) => track.slice(1).map((s, i) => read(s, track[i]));
    const reach = p.size ?? 60, move = diff((a, b) => Math.hypot(a.x - b.x, a.y - b.y));
    for (const { i, step } of jumps(move, Math.max(14, reach * 0.22))) add(i + 1, { category: "prop-teleport", severity: "CRITICAL", actual: `${round(step)} px in one frame`, expected: "a path the eye can follow", cause: "two placements without a move between them", fix: "add a phase (`by`, `at`, `fall`) that carries it there" });
    for (const { i, step } of jumps(diff((a, b) => Math.abs(wrap(a.rot - b.rot))), 0.35)) add(i + 1, { category: "prop-rotation", severity: "HIGH", actual: `${round((step * 180) / Math.PI)} degrees in one frame`, expected: "a turn over several frames" });
    for (const { i, step } of jumps(diff((a, b) => Math.abs(a.scale / b.scale - 1)), 0.05)) add(i + 1, { category: "prop-scale", severity: "HIGH", actual: `${round(step * 100)}% in one frame`, expected: "a constant size" });
    if (track[0].level !== undefined) {
      diff((a, b) => Math.abs(a.level - b.level)).forEach((step, i) => { if (step * (fps / 30) > 0.12) add(i + 1, { category: "liquid-level", severity: "HIGH", actual: `level changes by ${round(step, 2)} in one frame`, expected: "a level that rises or falls while something pours or drinks" }); });
    }
    if (p.surface !== undefined && p.hull) track.forEach((s, f) => {
      if (s.state === "HOLD" || s.state === "USE" || s.state === "FALL") return;
      const low = Math.max(...p.hull.map(([x, y]) => s.y + x * Math.sin(s.rot) + y * Math.cos(s.rot)));
      if (low > p.surface + 8 && !out.some((o) => o.prop === p.id && o.category === "penetration")) add(f, { category: "penetration", severity: "MEDIUM", actual: `${round(low - p.surface)} px below the surface`, expected: "on it" });
    });
    for (const c of p.contacts) {
      const f = Math.round(c.t * fps);
      if (c.t < 0 || f >= frames) continue;
      const s = p.at(c.t, portrait);
      if (c.kind === "touch") {
        const other = known.get(c.with), [ax, ay] = p.point(c.own, c.t, portrait), [bx, by] = other.point(c.other, c.t, portrait), gap = Math.hypot(ax - bx, ay - by);
        if (gap > 5) add(f, { category: "contact-gap", severity: "HIGH", actual: `${round(gap)} px between ${p.id} and ${c.with}`, expected: "touching on the frame it is heard" });
      }
      const heard = soundOf(entry, c, cues, fps);
      if (!heard.cue && !p.guide) {
        if (c.mute) add(f, { category: "contact-unheard", severity: "INFO", actual: `the ${c.kind} of ${p.id} is silent`, expected: `intended: ${c.mute}` });
        else if (heard.expected) add(f, { category: "contact-sound", severity: "HIGH", actual: `no "${heard.expected}" is heard`, expected: "the sound declared for it" });
        else if (NEEDS_SOUND.has(c.kind)) add(f, { category: "contact-unheard", severity: "MEDIUM", actual: `nothing is heard of the ${c.kind} of ${p.id}`, expected: "a sound of its own or of its `group`, or `mute: why`" });
      }
      if (heard.cue) {
        const { cue, off } = heard, reach = 1 / fps;
        const key = cue.id.slice(entry.name.length + 1), had = entry.cueShift?.[key]?.shift ?? entry.cueShift?.[key] ?? 0;
        if (Math.abs(off) > reach + 1e-6) add(f, { category: "contact-sound", severity: "HIGH", actual: `"${cue.sound}" is ${round(off * fps, 1)} frames away`, expected: c.group ? `within one frame of a sound of "${c.group}"` : "within one frame of the contact", ...(Math.abs(off) <= 4 / fps && { auto: { kind: "cue", key, shift: had - off } }) });
        // Where it is seen, worked out here from the prop and the camera alone.
        const cam = cameraFor(scene, c.t, size.width, size.height), { u, inside } = seesAt(cam, size, s.x, s.y - 20), side = Math.max(-1, Math.min(1, (u - size.width / 2) / (size.width / 2))) * 0.45;
        if (Math.abs(cue.pan - side) > (c.group ? 0.2 : 0.09) && !(scene.shake ?? []).some(([at]) => c.t >= at && c.t < at + 0.65)) add(f, { category: "contact-side", severity: "HIGH", actual: `heard at ${round(cue.pan, 2)}, seen at ${round(side, 2)}`, expected: "the side the picture shows it on", fix: "place the sound with `on: \"<prop>\"`" });
        if (!inside && c.kind !== "grab") add(f, { category: "contact-offscreen", severity: c.away ? "INFO" : size.height > size.width ? "LOW" : "MEDIUM", ...(c.away && { cause: c.away }), actual: `${c.kind} of ${p.id} is outside the picture`, expected: "in view, or silent", auto: { kind: "camera", portrait, need: outside(cam, size, s.x, s.y - 20) } });
      }
    }
  }
  return out;
}

// How far (world px) a point is past each side of the picture.
const outside = (cam, size, x, y) => { const { u, v } = seesAt(cam, size, x, y); return { left: Math.max(0, -u) / cam.scale, right: Math.max(0, u - size.width) / cam.scale, up: Math.max(0, -v) / cam.scale, down: Math.max(0, v - size.height) / cam.scale }; };

// Contacts that are heard in life; a hand closing on something may well be silent.
export const NEEDS_SOUND = new Set(["impact", "touch", "place"]);
/** The cue that is the sound of contact `c`: { cue, off (seconds it is late), expected }. */
export function soundOf(entry, c, cues, fps) {
  const at = entry.start / fps + c.t, name = c.sound ? c.id : c.group;
  const cue = cues.filter((q) => q.scene === entry.name && q.contacts?.includes(name)).sort((a, b) => Math.abs(a.time - at) - Math.abs(b.time - at))[0];
  return { cue, off: cue && cue.time - at, expected: c.sound ?? c.group };
}

// Things marked `solid` that go into each other. Different rows of the floor never meet.
function solidIssues(scene, frames, base, portrait) {
  const out = [], solid = (scene.props ?? []).filter((p) => p.solid);
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    const shape = (p, t) => { const s = p.at(t, portrait), [, , w, h] = p.box(t, portrait); return placed(p.hull?.length > 2 ? p.hull : boxHull([w / s.k, h / s.k]), s); };
    let worst = 0, at = 0;
    for (let f = 0; f < frames; f++) {
      const t = f / base.fps, [a, b] = [solid[i], solid[j]];
      if (!meets({ row: a.row(t), group: a.group }, { row: b.row(t), group: b.group })) continue;
      const deep = overlap(shape(a, t), shape(b, t));
      if (deep > worst) [worst, at] = [deep, t];
    }
    if (worst > 12) out.push(issue({ ...base, t: at, prop: `${solid[i].id}/${solid[j].id}`, category: "prop-collision", severity: "MEDIUM", actual: `${round(worst)} px into each other`, expected: "side by side, or in different rows" }));
  }
  return out;
}
// Drink never appears from nowhere: what one vessel gains, others of known `capacity` lose.
function pourIssues(scene, frames, base) {
  const vessels = (scene.props ?? []).filter((p) => p.capacity && p.at(0).level !== undefined);
  if (vessels.length < 2) return [];
  const total = (f) => vessels.reduce((sum, p) => sum + p.at(f / base.fps).level * p.capacity, 0);
  let low = total(0);
  for (let f = 1; f < frames; f++) {
    const now = total(f);
    // A stream in the air is drink that has left one and not reached the other.
    if (now > low + 0.12) return [issue({ ...base, t: f / base.fps, category: "liquid-source", severity: "HIGH", actual: `${round(now - low, 2)} cups more than before`, expected: "poured out of something", fix: "lower the level of the vessel it comes from" })];
    low = Math.min(low, now);
  }
  return [];
}

// --- What the viewer can see ---------------------------------------------------
// Faces the shot is about, and things the story needs, against whatever stands in front of them.
function sightIssues(entry, base, size) {
  const { scene, frames } = entry, { fps } = base, portrait = size.height > size.width, out = [];
  if (!scene.order) return out;
  const profile = portrait ? "portrait" : "landscape", every = Math.max(1, Math.round(fps / 15)), runs = new Map();
  const note = (key, bad, t, more) => {
    const run = runs.get(key) ?? { seconds: 0, t, worst: 0, more };
    if (bad > 0) { run.seconds += every / fps; if (bad > run.worst) Object.assign(run, { worst: bad, at: t, more }); }
    runs.set(key, run);
  };
  for (let f = 0; f < frames; f += every) {
    const t = f / fps, order = scene.order(t, portrait), see = new Set((scene.subjects?.(t, portrait) ?? []).map((s) => s.name)), shot = shotIndex(scene, t);
    const cam = cameraFor(scene, t, size.width, size.height), [left, top] = fromScreen({ ...cam, rot: 0 }, size.width, size.height, 0, 0), [right, bottom] = fromScreen({ ...cam, rot: 0 }, size.width, size.height, size.width, size.height);
    order.forEach(({ id, s }, i) => {
      if (!see.has(id)) return;
      const head = headOf(s), front = order.slice(i + 1).flatMap((o) => [headOf(o.s), trunkOf(o.s)]), covered = hidden(head, front), shown = inside(head, { left, top, right, bottom });
      note(`${shot}|${id}|hidden`, covered > 0.45 ? covered : 0, t, { character: id, category: "face-hidden", actual: (v) => `${round(v * 100)}% of the face is behind somebody`, expected: "the face of who the shot is about", fix: "move one of them, or change who is in front" });
      const need = { left: Math.max(0, left - head.x + head.rx), right: Math.max(0, head.x + head.rx - right), up: Math.max(0, top - head.y + head.ry), down: Math.max(0, head.y + head.ry - bottom) };
      note(`${shot}|${id}|cut`, shown < 0.5 ? 1 - shown : 0, t, { character: id, category: "face-cut", auto: { kind: "camera", portrait, need }, actual: (v) => `${round(v * 100)}% of the face is outside the picture`, expected: "the whole face", fix: "raise or widen the shot" });
    });
    for (const p of scene.props ?? []) if (p.important) {
      const [x, y, w, h] = p.box(t, portrait), row = p.row(t), covered = hidden({ x, y, rx: w / 2, ry: h / 2 }, order.filter((o) => o.z > row).flatMap((o) => [headOf(o.s), trunkOf(o.s)]));
      note(`${shot}|${p.id}|prop`, covered > 0.6 ? covered : 0, t, { prop: p.id, category: "prop-hidden", actual: (v) => `${round(v * 100)}% of it is covered`, expected: "in view: the story needs it", fix: "move it, or whoever stands in front" });
    }
  }
  for (const { seconds, at, worst, more } of runs.values()) if (seconds > 0.5) out.push(issue({ ...base, profile, t: at, shot: shotIndex(scene, at), ...more, severity: seconds > 1.5 ? "MEDIUM" : "LOW", actual: `${more.actual(worst)}, ${round(seconds)} s of the shot` }));
  // Two bodies that keep swapping rows flicker.
  const swaps = orderFlicker((t) => scene.order(t, portrait).map(({ id, z, s }) => { const b = trunkOf(s); return { id, z, b, overlaps: (o) => Math.abs(b.x - o.b.x) < b.rx + o.b.rx }; }), frames / fps, fps);
  if (swaps.length) out.push(issue({ ...base, profile, t: swaps[0].t, character: swaps[0].pair, category: "depth-flicker", severity: "HIGH", actual: `${swaps.length} changes of order within half a second`, expected: "one passes the other once" }));
  return out;
}

// The end of one scene against the start of the next.
function seams(episode, base, size) {
  const out = [];
  // Out of the picture on both sides of a cut, a body may be anywhere: left on one side, back in
  // on the other is how a chase is cut. Nobody sees it jump.
  const gone = (entry, state, t) => {
    const view = entry.extra?.tuning ? { ...entry.scene, tuning: entry.extra.tuning } : entry.scene, cam = cameraFor(view, t, size.width, size.height);
    // About half the width of a body, as the director measures it.
    const { u } = seesAt(cam, size, state.x, state.y), half = state.ch.height * 3.6 * 0.28 * state.scale * cam.scale;
    return u < -half || u > size.width + half;
  };
  for (let i = 1; i < episode.scenes.length; i++) {
    const a = episode.scenes[i - 1], b = episode.scenes[i], t = (a.frames - 1) / base.fps;
    // Another place is another moment: nothing there has to be where it was here.
    if (b.scene.lapse || b.scene.endcard || !a.scene.props || !b.scene.props || a.scene.place?.(t) !== b.scene.place?.(0)) continue;
    if (a.scene.sun && b.scene.sun && a.scene.sun.dx * b.scene.sun.dx < 0) out.push(issue({ ...base, scene: b.name, start: b.start, t: 0, category: "light-direction", severity: "MEDIUM", actual: "shadows change sides across the cut", expected: "one sun while time runs on", fix: "use the same `look`, or declare `lapse`" }));
    const next = new Map(b.scene.props.map((p) => [p.id, p]));
    const add = (o) => out.push(issue({ ...base, scene: b.name, start: b.start, t: 0, ...o }));
    for (const p of a.scene.props) {
      if (p.guide) continue;
      const other = next.get(p.id);
      if (!other) { add({ prop: p.id, category: "object-permanence", severity: "LOW", actual: `${p.id} is not tracked after the cut`, expected: "the same props while the place and time stay the same" }); continue; }
      const s = p.at(t), n = other.at(0), gap = Math.hypot(s.x - n.x, s.y - n.y);
      if (gap > 8 + (p.size ?? 60) * 0.12) add({ prop: p.id, category: "seam-position", severity: "HIGH", actual: `${round(gap)} px across the cut`, expected: "where the last scene left it", fix: "start the prop where it was, or declare `lapse` and a transition" });
      if (Math.abs(wrap(s.rot - n.rot)) > 0.15) add({ prop: p.id, category: "seam-rotation", severity: "HIGH", actual: `${round((Math.abs(wrap(s.rot - n.rot)) * 180) / Math.PI)} degrees across the cut`, expected: "the way the last scene left it" });
      if (s.level !== undefined && Math.abs(s.level - (n.level ?? 0)) > 0.05) add({ prop: p.id, category: "seam-level", severity: "HIGH", actual: `level ${round(s.level, 2)} becomes ${round(n.level ?? 0, 2)}`, expected: "the same drink after the cut" });
    }
    for (const { id, to } of a.scene.actors ?? []) {
      if (to < a.scene.duration - 0.05 || !b.scene.actors.some((x) => x.id === id && x.from === 0)) continue;
      // Feet, not the floor under them: somebody seated must not sink or rise either.
      const [p, n] = [a.scene.actor(id, t), b.scene.actor(id, 0)], low = (s) => s.y - (s.pose.lift ?? 0) * s.scale, gap = Math.hypot(p.x - n.x, low(p) - low(n));
      if (gap > 60) add({ character: id, category: "seam-actor", ...(gone(a, p, t) && gone(b, n, 0) ? { severity: "INFO", actual: `${round(gap)} px across the cut`, expected: "intended: out of the picture on both sides" } : { severity: "MEDIUM", actual: `${round(gap)} px across the cut`, expected: "in the same place while time runs on" }) });
    }
  }
  return out;
}

function cameraIssues(entry, base, size) {
  const { scene, frames } = entry, { fps } = base, out = [], portrait = size.height > size.width;
  const add = (t, o) => out.push(issue({ ...base, profile: portrait ? "portrait" : "landscape", t, shot: shotIndex(scene, t), ...o }));
  const cam = Array.from({ length: frames }, (_, f) => cameraFor(scene, f / fps, size.width, size.height));
  const cuts = new Set((scene.cuts ?? []).map((t) => Math.ceil(t * fps - 1e-6)));
  const lost = new Map(), shaky = [];
  for (let f = 0; f < frames; f++) {
    const t = f / fps;
    // The painted set has an edge; past it there is nothing.
    if (scene.bounds && !out.some((o) => o.category === "background-gap")) {
      const w = size.width / 2 / cam[f].scale, h = size.height / 2 / cam[f].scale, over = Math.max(scene.bounds.left - cam[f].x + w, cam[f].x + w - scene.bounds.right, scene.bounds.top - cam[f].y + h, cam[f].y + h - scene.bounds.bottom);
      if (over > 0) add(t, { category: "background-gap", severity: "HIGH", actual: `${round(over)} px past the edge of the set`, expected: "inside the painted set", fix: "move or tighten the shot" });
    }
    // Subjects each shot promises, every frame: centre in the picture, half its width too.
    for (const s of scene.subjects?.(t, portrait) ?? []) {
      const { u, v } = seesAt(cam[f], size, s.x, s.y), half = (s.w * cam[f].scale) / 4;
      if (u - half >= 0 && u + half <= size.width && v >= 0 && v <= size.height) continue;
      const key = `${shotIndex(scene, t)}|${s.name}`, need = { left: Math.max(0, half - u), right: Math.max(0, u + half - size.width), up: Math.max(0, -v), down: Math.max(0, v - size.height) };
      const had = lost.get(key) ?? { t, name: s.name, frames: 0, need: { left: 0, right: 0, up: 0, down: 0 } };
      had.frames++;
      for (const k of Object.keys(need)) had.need[k] = Math.max(had.need[k], need[k] / cam[f].scale);
      lost.set(key, had);
    }
    if (f && !cuts.has(f) && !(scene.shake ?? []).some(([at]) => t >= at && t < at + 0.65)) {
      const move = (Math.hypot(cam[f].x - cam[f - 1].x, cam[f].y - cam[f - 1].y) * cam[f].scale) / size.width, zoom = Math.abs(cam[f].scale / cam[f - 1].scale - 1);
      if (move > 0.1 && !out.some((o) => o.category === "camera-jump")) add(t, { category: "camera-jump", severity: "HIGH", actual: `${round(move * 100)}% of the width in a frame`, expected: "a move, or a declared cut" });
      // Small steps back and forth: the camera trembles after something instead of resting.
      if (f > 1 && !cuts.has(f - 1)) {
        const step = ((cam[f].x - cam[f - 1].x) * cam[f].scale * 1920) / size.width, before = ((cam[f - 1].x - cam[f - 2].x) * cam[f].scale * 1920) / size.width;
        if (step * before < 0 && Math.abs(step) > 0.5 && Math.abs(before) > 0.5) shaky.push(t);
      }
      if (zoom * (fps / 30) > 0.06 && !out.some((o) => o.category === "zoom-speed")) add(t, { category: "zoom-speed", severity: "LOW", actual: `${round(zoom * 100)}% in a frame`, expected: "<= 6%" });
    }
  }
  const tremble = shaky.find((t, i) => shaky[i + 5] - t < 1);
  if (tremble !== undefined) add(tremble, { category: "camera-jitter", severity: "MEDIUM", actual: "the camera changes direction six times in a second", expected: "it rests or moves one way", fix: "follow with `rig: { dead, damp }`" });
  for (const { t, name, frames: n, need } of lost.values()) add(t, { category: "framing", severity: n > 2 ? "HIGH" : "LOW", prop: name, actual: `${name} leaves the picture for ${n} frames`, expected: "in view for the whole shot", fix: "follow it, or widen the shot", auto: { kind: "camera", portrait, need } });
  // Two shots from nearly the same place read as a slip, not a cut.
  for (const f of cuts) {
    if (f <= 0 || f >= frames) continue;
    const a = cam[f - 1], b = cam[f], ratio = Math.max(a.scale / b.scale, b.scale / a.scale), shift = (Math.hypot(a.x - b.x, a.y - b.y) * b.scale) / size.width;
    if (ratio < 1.08 && shift < 0.06) add(f / fps, { category: "jump-cut", severity: "MEDIUM", actual: `size changes ${round((ratio - 1) * 100)}%, position ${round(shift * 100)}%`, expected: "a clearly different size or angle, or one continuous shot" });
  }
  return out;
}

function audioIssues(episode, base, cues) {
  const out = [], where = new Map(episode.scenes.map((s) => [s.name, s]));
  const add = (cue, o) => { const s = where.get(cue.scene); out.push(issue({ ...base, scene: cue.scene, start: s.start, t: cue.time - s.start / base.fps, ...o })); };
  const long = cues.filter((c) => !c.bed && (c.dur ?? 0) >= 0.5 && c.stem === "foley").sort((a, b) => a.time - b.time);
  long.forEach((c, i) => {
    const next = long.slice(i + 1).find((n) => n.sound === c.sound), over = next ? c.time + c.dur - next.time : 0;
    // Two bodies in different places, or things falling one after another, are heard together.
    const why = next && (c.layered || next.layered ? "a cascade" : /^step/.test(c.sound) && over < 0.35 ? "the tail of the last step" : c.x !== undefined && next.x !== undefined && Math.abs(c.x - next.x) > 180 ? "two bodies" : null);
    if (over > 0.3 && why) add(next, { category: "sound-overlap", severity: "INFO", actual: `"${c.sound}" runs ${round(over, 2)} s into another`, expected: `intended: ${why}` });
    else if (over > 0.3) add(next, { category: "sound-overlap", severity: "LOW", actual: `"${c.sound}" runs ${round(over, 2)} s into itself`, expected: "one at a time, unless meant" });
  });
  const last = {};
  for (const c of cues.filter((q) => q.file && !q.bed).sort((a, b) => a.time - b.time)) {
    const before = last[c.sound], apart = before?.x !== undefined && c.x !== undefined && Math.abs(before.x - c.x) > 180;
    if (before?.file === c.file && Math.abs((c.rate ?? 1) / (before.rate ?? 1) - 1) < 0.02 && c.time - before.time < 0.35) add(c, { category: "repeated-take", severity: apart ? "INFO" : "LOW", auto: { kind: "cue", key: c.id.slice(c.scene.length + 1) }, actual: `${c.file} twice in ${round(c.time - before.time, 2)} s`, expected: apart ? "intended: two bodies" : "another take of the sound" });
    last[c.sound] = c;
  }
  if (cues.some((c) => c.stem === "music")) out.push(issue({ ...base, category: "stem", severity: "HIGH", actual: "a sound effect sits on the music stem", expected: "vocal, foley, sfx or ambience" }));
  return out;
}

/**
 * Every sound the scenes declare against the cue sheet the mix is made from: each must come out
 * exactly once, on its sample, on a real stem, from a file that exists. Returns { declared,
 * problems: [text] }.
 */
export function cueLedger(episode, fps, cues = cueSheet(episode, fps)) {
  const problems = [], left = new Map();
  const key = (scene, sound, sample) => `${scene}|${sound}|${sample}`;
  for (const c of cues) { const k = key(c.scene, c.sound, c.sample); left.set(k, [...(left.get(k) ?? []), c]); }
  let declared = 0;
  for (const entry of episode.scenes) {
    const { name, scene, start } = entry;
    const all = [...(scene.sfx ?? []).map(([t, sound, o = {}]) => [t, sound, o]), ...(scene.recordings ?? []).map(([t, file, o]) => [t, o.sound ?? file, o])];
    for (const [t, sound, o] of all) {
      declared++;
      const { shift } = cueTuning(entry, sound, t), sample = Math.round(Math.max(0, start / fps + t + shift - (o.lead ?? 0)) * RATE), found = left.get(key(name, sound, sample))?.shift();
      if (!found) problems.push(`missing: ${name} ${sound} at ${round(t, 2)}s`);
      else if (!(found.gain > 0) || !Number.isFinite(found.gain)) problems.push(`silent: ${name} ${sound} at ${round(t, 2)}s`);
    }
  }
  for (const c of [...left.values()].flat()) problems.push(`undeclared: ${c.scene} ${c.sound} at ${c.time.toFixed(2)}s`);
  for (const c of cues) {
    if (!STEMS.includes(c.stem)) problems.push(`no such stem: ${c.sound} on ${c.stem}`);
    if (c.file && !existsSync(join(ROOT, "src", "assets", "audio", "recordings", c.file))) problems.push(`no file: ${c.file}`);
  }
  return { declared, problems };
}

/**
 * What a change of the camera can change in one scene: who is seen, the camera itself, the
 * composition and the plan. The same rules as `inspect`, so a correction can be tried cheaply.
 */
export function pictureIssues(entry, base, size) {
  const shown = entry.extra?.tuning ? { ...entry, scene: { ...entry.scene, tuning: entry.extra.tuning } } : entry;
  return [...(entry.scene.actors ? sightIssues(shown, base, size) : []), ...cameraIssues(shown, base, size), ...compositionIssues(shown, base, size), ...planIssues(shown, base, size)];
}

/** All problems of an episode in one format that show without rendering it. */
export async function inspect(id, { profile = "full", episode, mode, quality, tuning } = {}) {
  episode ??= await loadEpisode(id, config.fps, { profile, mode, quality, tuning });
  const size = config.profiles[profile];
  if (!size) throw new Error(`unknown profile "${profile}"`);
  const { fps } = episode, cues = cueSheet(episode, fps), issues = [];
  for (const entry of episode.scenes) {
    const base = { episode: id, scene: entry.name, start: entry.start, fps };
    const shown = entry.extra?.tuning ? { ...entry, scene: { ...entry.scene, tuning: entry.extra.tuning } } : entry;
    // Hand-written scenes have a camera and sounds, but no directed actors to measure.
    if (entry.scene.actors) issues.push(...motionIssues(entry, base), ...sightIssues(shown, base, size));
    issues.push(...propIssues(shown, base, size, cues), ...cameraIssues(shown, base, size), ...compositionIssues(shown, base, size), ...planIssues(shown, base, size));
    for (const spec of [entry.scene.transitionIn, entry.scene.transitionOut]) {
      const t = transitionOf(spec);
      if (t && t.duration * fps < 3) issues.push(issue({ ...base, t: 0, category: "transition", severity: "MEDIUM", actual: `${t.type} lasts ${round(t.duration * fps)} frames`, expected: ">= 3 frames" }));
    }
  }
  issues.push(...seams(episode, { episode: id, fps }, size), ...audioIssues(episode, { episode: id, fps }, cues));
  for (const text of cueLedger(episode, fps, cues).problems) issues.push(issue({ episode: id, fps, profile, category: "cue-ledger", severity: "HIGH", actual: text, expected: "every declared sound once, on its sample" }));
  return issues.sort(bySeverity);
}
