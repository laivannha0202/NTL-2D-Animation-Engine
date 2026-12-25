// Everything that can be judged without rendering: movement, props, continuity, camera and the
// sound events, read from the same functions the picture and the mix are made from.
import { config } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { cueSheet } from "./audio.mjs";
import { measureScene } from "./motion-check.mjs";
import { issue, bySeverity } from "./issues.mjs";
import { cameraFor, transitionOf } from "../src/engine/stage.js";

const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const POP = 2.6;
const shotIndex = (scene, t) => { const i = (scene.shots ?? []).findLastIndex((s) => s.t <= t + 1e-6); return i < 0 ? null : i + 1; };
export const seesAt = (cam, size, x, y) => {
  const u = (x - cam.x) * cam.scale + size.width / 2, v = (y - cam.y) * cam.scale + size.height / 2;
  return { u, v, inside: u >= 0 && u <= size.width && v >= 0 && v <= size.height };
};

/** Frames of a series that jump: [{ i, step }] where one frame moves far more than its neighbours. */
export function jumps(steps, least) {
  return steps.flatMap((step, i) => (step > least && step > POP * Math.max(steps[i - 1] ?? 0, steps[i + 1] ?? 0) ? [{ i, step }] : []));
}

function motionIssues(entry, base) {
  const { scene } = entry, out = [], intended = (t) => scene.intended?.find(([a, b]) => t >= a && t <= b)?.[2];
  const planted = scene.actors?.length && scene.actors.some(({ id, from }) => scene.actor(id, from).plan);
  for (const row of measureScene(scene, base.fps)) {
    const add = (o) => out.push(issue({ ...base, character: row.id, ...o }));
    if (planted && row.feet && row.feet.slide > 1) add({ t: row.feet.slideAt, category: "foot-slide", severity: row.feet.slide > 4 ? "HIGH" : "MEDIUM", actual: `${row.feet.slide} px in a frame`, expected: "a planted foot stays put (<= 1 px)", cause: "an act moves the body faster than the step plan", fix: "keyframe x instead of moving the feet in an act" });
    if (row.short) add({ t: 0, category: "short-contact", severity: "LOW", actual: `${row.short} contacts under two frames`, expected: ">= 2 frames at 30 fps", fix: "slow the run or lengthen the segment" });
    if (row.boneError > 0.5) add({ t: 0, category: "bone-stretch", severity: "HIGH", actual: `${row.boneError} px`, expected: "fixed bone lengths" });
    if (row.limitFrames) add({ t: 0, category: "joint-limit", severity: "MEDIUM", actual: `${row.limitFrames} frames outside the squash limits`, expected: "inside the character's limits" });
    for (const p of row.pops) {
      const why = intended(p.t), body = p.key === "hand";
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
  const { scene, frames } = entry, { fps } = base, out = [], known = new Map((scene.props ?? []).map((p) => [p.id, p]));
  for (const p of known.values()) {
    const track = Array.from({ length: frames }, (_, f) => p.at(f / fps));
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
      const s = p.at(c.t);
      if (c.kind === "touch") {
        const other = known.get(c.with), [ax, ay] = p.point(c.own, c.t), [bx, by] = other.point(c.other, c.t), gap = Math.hypot(ax - bx, ay - by);
        if (gap > 5) add(f, { category: "contact-gap", severity: "HIGH", actual: `${round(gap)} px between ${p.id} and ${c.with}`, expected: "touching on the frame it is heard" });
      }
      if (c.sound) {
        const at = entry.start / fps + c.t, near = cues.filter((q) => q.scene === entry.name && q.sound === c.sound).sort((a, b) => Math.abs(a.time - at) - Math.abs(b.time - at))[0], off = near ? near.time - at : Infinity;
        if (Math.abs(off) > 1 / fps + 1e-6) add(f, { category: "contact-sound", severity: "HIGH", actual: near ? `"${c.sound}" is ${round(off * fps, 1)} frames away` : `no "${c.sound}" is heard`, expected: "within one frame of the contact", ...(near && Math.abs(off) <= 4 / fps && { auto: { kind: "cue", key: `${c.sound}@${Math.round((near.time - entry.start / fps) * 1000) / 1000}`, shift: -off } }) });
        const { inside } = seesAt(cameraFor(scene, c.t, size.width, size.height), size, s.x, s.y - 20);
        if (!inside && c.kind !== "grab") add(f, { category: "contact-offscreen", severity: size.height > size.width ? "LOW" : "MEDIUM", actual: `${c.kind} of ${p.id} is outside the picture`, expected: "in view, or silent" });
      }
    }
  }
  return out;
}

// The end of one scene against the start of the next.
function seams(episode, base) {
  const out = [];
  for (let i = 1; i < episode.scenes.length; i++) {
    const a = episode.scenes[i - 1], b = episode.scenes[i], t = (a.frames - 1) / base.fps;
    if (b.scene.lapse || b.scene.endcard || !a.scene.props || !b.scene.props) continue;
    const next = new Map(b.scene.props.map((p) => [p.id, p]));
    const add = (o) => out.push(issue({ ...base, scene: b.name, start: b.start, t: 0, ...o }));
    for (const p of a.scene.props) {
      const other = next.get(p.id);
      if (!other) { add({ prop: p.id, category: "object-permanence", severity: "LOW", actual: `${p.id} is not tracked after the cut`, expected: "the same props while the place and time stay the same" }); continue; }
      const s = p.at(t), n = other.at(0), gap = Math.hypot(s.x - n.x, s.y - n.y);
      if (gap > 8 + (p.size ?? 60) * 0.12) add({ prop: p.id, category: "seam-position", severity: "HIGH", actual: `${round(gap)} px across the cut`, expected: "where the last scene left it", fix: "start the prop where it was, or declare `lapse` and a transition" });
      if (Math.abs(wrap(s.rot - n.rot)) > 0.15) add({ prop: p.id, category: "seam-rotation", severity: "HIGH", actual: `${round((Math.abs(wrap(s.rot - n.rot)) * 180) / Math.PI)} degrees across the cut`, expected: "the way the last scene left it" });
      if (s.level !== undefined && Math.abs(s.level - (n.level ?? 0)) > 0.05) add({ prop: p.id, category: "seam-level", severity: "HIGH", actual: `level ${round(s.level, 2)} becomes ${round(n.level ?? 0, 2)}`, expected: "the same drink after the cut" });
    }
    for (const { id, to } of a.scene.actors ?? []) {
      if (to < a.scene.duration - 0.05 || !b.scene.actors.some((x) => x.id === id && x.from === 0)) continue;
      const gap = Math.hypot(a.scene.actor(id, t).x - b.scene.actor(id, 0).x, a.scene.actor(id, t).y - b.scene.actor(id, 0).y);
      if (gap > 60) add({ character: id, category: "seam-actor", severity: "MEDIUM", actual: `${round(gap)} px across the cut`, expected: "in the same place while time runs on" });
    }
  }
  return out;
}

function cameraIssues(entry, base, size) {
  const { scene, frames } = entry, { fps } = base, out = [], portrait = size.height > size.width;
  const add = (t, o) => out.push(issue({ ...base, profile: portrait ? "portrait" : "landscape", t, shot: shotIndex(scene, t), ...o }));
  const cam = Array.from({ length: frames }, (_, f) => cameraFor(scene, f / fps, size.width, size.height));
  const cuts = new Set((scene.cuts ?? []).map((t) => Math.ceil(t * fps - 1e-6)));
  const lost = new Map();
  for (let f = 0; f < frames; f++) {
    const t = f / fps;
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
      if (zoom * (fps / 30) > 0.06 && !out.some((o) => o.category === "zoom-speed")) add(t, { category: "zoom-speed", severity: "LOW", actual: `${round(zoom * 100)}% in a frame`, expected: "<= 6%" });
    }
  }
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
    if (over > 0.3) add(next, { category: "sound-overlap", severity: "LOW", actual: `"${c.sound}" runs ${round(over, 2)} s into itself`, expected: "one at a time, unless meant" });
  });
  const last = {};
  for (const c of cues.filter((q) => q.file && !q.bed).sort((a, b) => a.time - b.time)) {
    if (last[c.sound]?.file === c.file && c.time - last[c.sound].time < 0.35) add(c, { category: "repeated-take", severity: "LOW", actual: `${c.file} twice in ${round(c.time - last[c.sound].time, 2)} s`, expected: "another take of the sound" });
    last[c.sound] = c;
  }
  if (cues.some((c) => c.stem === "music")) out.push(issue({ ...base, category: "stem", severity: "HIGH", actual: "a sound effect sits on the music stem", expected: "vocal, foley, sfx or ambience" }));
  return out;
}

/** All problems of an episode in one format that show without rendering it. */
export async function inspect(id, { profile = "full", episode } = {}) {
  episode ??= await loadEpisode(id, config.fps, { profile });
  const size = config.profiles[profile];
  if (!size) throw new Error(`unknown profile "${profile}"`);
  const { fps } = episode, cues = cueSheet(episode, fps), issues = [];
  for (const entry of episode.scenes) {
    const base = { episode: id, scene: entry.name, start: entry.start, fps };
    // Hand-written scenes have a camera and sounds, but no directed actors to measure.
    if (entry.scene.actors) issues.push(...motionIssues(entry, base));
    issues.push(...propIssues(entry, base, size, cues), ...cameraIssues({ ...entry, scene: entry.extra?.tuning ? { ...entry.scene, tuning: entry.extra.tuning } : entry.scene }, base, size));
    for (const spec of [entry.scene.transitionIn, entry.scene.transitionOut]) {
      const t = transitionOf(spec);
      if (t && t.duration * fps < 3) issues.push(issue({ ...base, t: 0, category: "transition", severity: "MEDIUM", actual: `${t.type} lasts ${round(t.duration * fps)} frames`, expected: ">= 3 frames" }));
    }
  }
  issues.push(...seams(episode, { episode: id, fps }), ...audioIssues(episode, { episode: id, fps }, cues));
  return issues.sort(bySeverity);
}
