// What of each body and thing is really in the picture, and whether that makes a picture: the pose
// geometry the engine draws from (head, eyes, trunk, hands, props), seen through the same camera
// (projection.js, shake and tuning included). No rule knows an episode or a character by name.
import { cameraFor } from "../src/engine/stage.js";
import { toScreen } from "../src/engine/projection.js";
import { headOf, trunkOf } from "../src/story/motion2.js";
import { toWorld } from "../src/story/locomotion.js";
import { issue } from "./issues.mjs";

// 37 points spread over an ellipse; the share of them inside the picture is the visible share.
const SPOTS = [[0, 0]];
for (const [n, r] of [[6, 0.35], [12, 0.65], [18, 0.9]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; SPOTS.push([Math.cos(a) * r, Math.sin(a) * r]); }

/**
 * One frame, in shares of the picture (0..1 across and down):
 * { cam, listed: Set, actors: [{ id, listed, head, trunk, shown, eyes, hands, crown, facing, x, box }],
 *   props: [{ id, listed, important, holder, shown, box }], things: [{ name, shown, box }] }
 */
export function frameAt(entry, size, t, { view = entry.scene } = {}) {
  const { scene } = entry, { width: W, height: H } = size, portrait = H > W;
  const cam = cameraFor(view, t, W, H), at = (x, y) => { const [u, v] = toScreen(cam, W, H, x, y); return [u / W, v / H]; };
  const within = ([u, v]) => u >= 0 && u <= 1 && v >= 0 && v <= 1;
  const shape = ({ x, y, rx, ry }) => {
    let seen = 0;
    for (const [a, b] of SPOTS) if (within(at(x + a * rx, y + b * ry))) seen++;
    const [u, v] = at(x, y), w = (rx * cam.scale) / W, h = (ry * cam.scale) / H;
    return { shown: seen / SPOTS.length, box: { left: u - w, right: u + w, top: v - h, bottom: v + h } };
  };
  const subjects = scene.subjects?.(t, portrait) ?? [], listed = new Set(subjects.map((s) => s.name));
  const actors = (scene.order?.(t, portrait) ?? []).map(({ id, s }) => {
    const head = shape(headOf(s)), trunk = shape(trunkOf(s)), mark = (m, side) => { const [lat, y, fwd = 0] = m.at; return at(...toWorld(s, side * lat * Math.cos(s.yaw) + fwd * Math.sin(s.yaw), y)); };
    const eye = s.ch.marks?.eye, top = s.ch.marks?.crown;
    return {
      id, listed: listed.has(id), x: s.x, holding: (s.grips ?? []).filter((g) => g.w > 0.999).map((g) => g.prop),
      head, trunk, shown: (head.shown + trunk.shown) / 2,
      eyes: eye ? [-1, 1].filter((side) => within(mark(eye, side))).length / 2 : head.shown,
      crown: top ? mark(top, 1)[1] : head.box.top,
      hands: [0, 1].map((i) => { const p = at(...s.hand(i)); return { in: within(p), held: (s.grips ?? []).some((g) => g.i === i && g.w > 0.999) }; }),
      // Which way the face looks on screen: -1 left, 1 right, about 0 to the viewer.
      facing: Math.sin(s.yaw + (s.pose.headYaw ?? 0)),
      box: { left: Math.min(head.box.left, trunk.box.left), right: Math.max(head.box.right, trunk.box.right), top: Math.min(head.box.top, trunk.box.top), bottom: Math.max(head.box.bottom, trunk.box.bottom) },
    };
  });
  const rect = (x, y, w, h) => {
    const [l, top] = at(x - w / 2, y - h / 2), [r, bottom] = at(x + w / 2, y + h / 2), part = (a, b) => Math.max(0, Math.min(1, b) - Math.max(0, a)) / Math.max(1e-6, b - a);
    return { shown: part(l, r) * part(top, bottom), box: { left: l, right: r, top, bottom } };
  };
  const props = (scene.props ?? []).filter((p) => !p.guide && p.at(t, portrait).visible !== false).map((p) => {
    const s = p.at(t, portrait);
    return { id: p.id, listed: listed.has(p.id), important: Boolean(p.important), holder: s.owner ?? null, ...rect(...p.box(t, portrait)) };
  });
  // Subjects that are neither a body nor a tracked prop: the scene's own `things`.
  const known = new Set([...actors, ...props].map((o) => o.id));
  const things = subjects.filter((s) => !known.has(s.name)).map((s) => ({ name: s.name, ...rect(s.x, s.y, s.w, s.h) }));
  return { cam, listed, actors, props, things };
}

/** Who is walking, flying or falling at t: a body on its way in or out is not cut by mistake. */
export function movingAt(scene, frame, t, portrait) {
  const next = new Map(scene.order(Math.min(t + 0.2, scene.duration - 1e-3), portrait).map(({ id, s }) => [id, s.x]));
  return new Set(frame.actors.filter((a) => next.has(a.id) && Math.abs(next.get(a.id) - a.x) / 0.2 > RULES.moving).map((a) => a.id));
}

// --- Rules ----------------------------------------------------------------------------------
// All sizes are shares of the picture. Thresholds were set on TAP-01 and TAP-02 (every shot of
// both formats stays clean) and faults of seed 11; see docs/v4/SELF_LEARNING_REPORT.md.
export const RULES = {
  seconds: 0.8, // shorter than this is a passage, not a composition
  moving: 90, // world px per second: somebody walking in or out is not cut by mistake
  cut: { low: 0.12, high: 0.7, height: 0.2 }, // an unlisted body sliced by the edge, this tall or taller
  face: 0.85, eyes: 0.99, trunk: 0.55,
  headroom: { least: 0.0, most: 0.62 }, // top of the highest listed head
  offCentre: 0.2, // middle of everything listed, from the middle of the picture
  looking: 0.12, // room in front of a face that looks sideways
  tallest: 0.92, // one listed body, head to hips
  head: { phone: 0.055, most: 0.62 }, // head height against the short side of the picture
  prop: 0.6,
};

const KINDS = {
  "cut-character": ["a body sliced by the edge of the picture", "wholly in, or wholly out; list it in `see` if the shot is about it"],
  "face-partial": ["part of a face the shot is about is outside", "the whole face and both eyes"],
  "subject-cut": ["the body the shot is about is cut off", "head and trunk in the picture"],
  headroom: ["heads against the edge or sunk to the bottom", "air above the heads, not half the picture"],
  "off-centre": ["what the shot is about sits against one side", "near the middle or a third, with room where it looks"],
  "looking-room": ["a face looks into the near edge", "more room in front of it than behind"],
  "too-large": ["the subject overfills the frame", "a size that fits the declared shot; say `crop: \"why\"` if meant"],
  "too-small": ["the face is unreadable on a phone", "a head at least 5.5% of the short side"],
  "hands-cut": ["a hand that holds something is outside", "the hands and what they hold in view"],
  "prop-cut": ["a thing the story needs is cut off", "most of it in view"],
};
const shift = (dx, dy, size, cam) => ({ left: Math.max(0, -dx) * size.width / cam.scale, right: Math.max(0, dx) * size.width / cam.scale, up: Math.max(0, -dy) * size.height / cam.scale, down: Math.max(0, dy) * size.height / cam.scale });

/** Findings of one frame: [{ kind, who, amount (0..1, how bad), major, need? }]. */
export function judgeFrame(frame, size, { moving = new Set(), crop = false } = {}) {
  const out = [], { actors, props, things, cam } = frame, short = Math.min(size.width, size.height);
  const add = (kind, who, amount, more) => out.push({ kind, who, amount, ...more });
  const subjects = actors.filter((a) => a.listed);
  for (const a of actors) {
    if (a.listed || crop || moving.has(a.id)) continue;
    const tall = a.box.bottom - a.box.top, { head, trunk } = a;
    if (tall < RULES.cut.height) continue;
    // A body cropped at the bottom with its face whole is an ordinary medium shot; a sliced face,
    // a body without its head or one split by a side edge is not.
    const face = head.shown > RULES.cut.low && head.shown < RULES.face;
    const headless = head.shown <= RULES.cut.low && trunk.shown > RULES.cut.high;
    const side = (trunk.box.left < 0 || trunk.box.right > 1) && trunk.shown > RULES.cut.low && trunk.shown < RULES.cut.high;
    if (!face && !headless && !side) continue;
    // Only somebody who plays along is a fault: holds something the story needs, or is pressed
    // against who the shot is about. A bystander at the edge is ordinary framing: noted, no more.
    const plays = a.holding.length > 0 || props.some((p) => p.holder === a.id && (p.important || p.listed))
      || subjects.some((s) => Math.min(a.box.right, s.box.right) > Math.max(a.box.left, s.box.left) && Math.min(a.box.bottom, s.box.bottom) > Math.max(a.box.top, s.box.top));
    add("cut-character", a.id, 1 - a.shown, { plays });
  }
  if (crop) return out;
  for (const a of subjects) {
    if (moving.has(a.id)) continue;
    const headTall = ((a.head.box.bottom - a.head.box.top) * size.height) / short, tall = a.box.bottom - a.box.top;
    const dx = a.head.box.left < 0 ? a.head.box.left : a.head.box.right > 1 ? a.head.box.right - 1 : 0;
    const dy = a.head.box.top < 0 ? a.head.box.top : a.head.box.bottom > 1 ? a.head.box.bottom - 1 : 0;
    // Under half a face is `face-cut` of the sight check; here the slice that check lets through.
    if (a.head.shown >= 0.5 && (a.head.shown < RULES.face || a.eyes < RULES.eyes)) add("face-partial", a.id, 1 - a.head.shown, { major: true, need: shift(dx, dy, size, cam) });
    if (a.trunk.shown < RULES.trunk) add("subject-cut", a.id, 1 - a.trunk.shown, { major: a.trunk.shown < 0.3, need: shift(a.trunk.box.left < 0 ? a.trunk.box.left : Math.max(0, a.trunk.box.right - 1), Math.max(0, a.trunk.box.bottom - 1), size, cam) });
    if (tall > RULES.tallest) add("too-large", a.id, tall - RULES.tallest, {});
    else if (headTall > RULES.head.most) add("too-large", a.id, headTall - RULES.head.most, {});
    if (headTall < RULES.head.phone) add("too-small", a.id, RULES.head.phone - headTall, {});
    if (a.hands.some((h) => h.held && !h.in)) add("hands-cut", a.id, 0.5, {});
  }
  // Everything listed taken together: where its middle sits, and how much air is above it.
  const boxes = [...subjects.map((a) => a.box), ...props.filter((p) => p.listed).map((p) => p.box), ...things.map((o) => o.box)];
  if (boxes.length && !subjects.some((a) => moving.has(a.id))) {
    const left = Math.min(...boxes.map((b) => b.left)), right = Math.max(...boxes.map((b) => b.right));
    const off = (Math.max(0, left) + Math.min(1, right)) / 2 - 0.5;
    // Off to one side is composition when the other side is used: somebody or something is there,
    // or the faces look into it.
    const empty = off > 0 ? -1 : 1, used = [...actors.filter((a) => !a.listed).map((a) => a.box), ...props.filter((p) => !p.listed).map((p) => p.box)].some((b) => { const x = (b.left + b.right) / 2; return x > 0 && x < 1 && (x - 0.5) * empty > 0; });
    const looks = subjects.reduce((n, a) => n + a.facing, 0) * empty > 0.3 * subjects.length;
    if (Math.abs(off) > RULES.offCentre && !(subjects.length && (used || looks))) add("off-centre", null, Math.abs(off), { major: true, need: shift(off, 0, size, cam) });
    if (subjects.length) {
      const top = Math.min(...subjects.map((a) => Math.min(a.crown, a.head.box.top)));
      if (top < RULES.headroom.least) add("headroom", null, RULES.headroom.least - top, { major: true, need: shift(0, top - 0.04, size, cam) });
      else if (top > RULES.headroom.most) add("headroom", null, top - RULES.headroom.most, { major: true, need: shift(0, top - 0.3, size, cam) });
    }
    const [one] = subjects;
    if (boxes.length === 1 && one && Math.abs(one.facing) > 0.5) {
      const room = one.facing > 0 ? 1 - one.head.box.right : one.head.box.left, behind = one.facing > 0 ? one.head.box.left : 1 - one.head.box.right;
      if (room < RULES.looking && behind > room * 2.5) add("looking-room", one.id, RULES.looking - room, {});
    }
  }
  // A thing the story needs matters in a shot that is about it or about who has it.
  for (const p of props) if ((p.listed || (p.important && frame.listed.has(p.holder))) && p.shown < RULES.prop && p.shown > 0.02) add("prop-cut", p.id, 1 - p.shown, { prop: true });
  return out;
}

const spansOf = (scene) => { const shots = scene.shots ?? [{ t: 0 }]; return shots.map((shot, i) => ({ shot, index: i + 1, from: shot.t, to: shots[i + 1]?.t ?? scene.duration })); };

/**
 * Composition problems of one scene in one format: what stays wrong for `RULES.seconds` of a shot,
 * or for most of a shorter one. Never blocking: it asks for a look, or for a bounded correction.
 */
export function compositionIssues(entry, base, size) {
  const { scene } = entry, out = [];
  if (!scene.actors || !scene.order) return out;
  const portrait = size.height > size.width, profile = portrait ? "portrait" : "landscape", view = entry.extra?.tuning ? { ...scene, tuning: entry.extra.tuning } : scene;
  const step = 0.1;
  for (const { shot, index, from, to } of spansOf(scene)) {
    const crop = Boolean(portrait ? shot.v?.crop ?? shot.crop : shot.crop), runs = new Map();
    let samples = 0;
    for (let t = from + step / 2; t < Math.min(to, scene.duration); t += step, samples++) {
      const frame = frameAt(entry, size, t, { view });
      // Who is moving only matters where something is wrong at all.
      let findings = judgeFrame(frame, size, { crop });
      if (findings.length) findings = judgeFrame(frame, size, { moving: movingAt(scene, frame, t, portrait), crop });
      for (const f of findings) {
        const key = `${f.kind}|${f.who}`, run = runs.get(key) ?? { ...f, count: 0, t, worst: 0 };
        run.count++;
        run.major ||= f.major;
        run.plays ||= f.plays;
        if (f.amount >= run.worst) Object.assign(run, { worst: f.amount, t, need: f.need ?? run.need });
        runs.set(key, run);
      }
    }
    const least = Math.max(3, Math.min(Math.round(RULES.seconds / step), Math.ceil(samples * 0.6)));
    for (const r of runs.values()) {
      if (r.count < least) continue;
      const [actual, expected] = KINDS[r.kind], seconds = Math.round(r.count * step * 10) / 10;
      const need = r.need && Object.values(r.need).some((v) => v > 1) && r.need;
      out.push(issue({
        ...base, profile, t: r.t, shot: index, ...(r.prop ? { prop: r.who } : { character: r.who }), category: r.kind, severity: r.kind === "cut-character" ? (r.plays ? "MEDIUM" : "INFO") : r.major ? "MEDIUM" : "LOW",
        actual: `${actual}: ${r.who ?? "the group"}, ${seconds} s of the shot`, expected, ...(need && { auto: { kind: "camera", portrait, need } }),
      }));
    }
  }
  return out;
}

// --- The camera against its own plan --------------------------------------------------------
// What a directed scene declares is its `shots`; `vary({})` builds the scene from that
// description again, so its camera is the plan, however this one was changed since.
const plans = new WeakMap();
// The plan and its cameras never change, so they are worked out once per scene and format.
const planOf = (scene) => {
  if (!plans.has(scene.vary)) plans.set(scene.vary, { scene: scene.vary({}), cams: new Map() });
  const { scene: plan, cams } = plans.get(scene.vary);
  return (t, W, H) => {
    const key = `${W}x${H}@${t}`;
    if (!cams.has(key)) cams.set(key, cameraFor({ ...plan, shake: scene.shake, tuning: undefined }, t, W, H));
    return cams.get(key);
  };
};
export const DEVIATION = { shift: 0.035, zoom: 1.07, major: { shift: 0.07, zoom: 1.15 }, seconds: 0.3 };

/**
 * The camera that is used against the one the scene's shots declare. A declared correction
 * (tuning) is meant to differ: a frame is wrong only if it is off both with and without it.
 */
export function planIssues(entry, base, size) {
  const { scene } = entry, out = [];
  if (!scene.vary || !scene.shots) return out;
  const { width: W, height: H } = size, portrait = H > W, plan = planOf(scene), tuned = entry.extra?.tuning ?? scene.tuning;
  const off = (cam, ref) => ({ dx: ((cam.x - ref.x) * ref.scale) / W, dy: ((cam.y - ref.y) * ref.scale) / H, zoom: Math.max(cam.scale / ref.scale, ref.scale / cam.scale) });
  const beyond = (d, limit) => Math.hypot(d.dx, d.dy) > limit.shift || d.zoom > limit.zoom;
  const step = 0.2;
  for (const { index, from, to } of spansOf(scene)) {
    let count = 0, worst = 0, hit, major = false;
    for (let t = from + 0.02; t < Math.min(to, scene.duration); t += step) {
      const ref = plan(t, W, H);
      const bare = cameraFor({ ...scene, tuning: undefined }, t, W, H), used = tuned ? cameraFor({ ...scene, tuning: tuned }, t, W, H) : bare;
      const a = off(bare, ref), d = tuned ? off(used, ref) : a;
      if (!beyond(a, DEVIATION) || !beyond(d, DEVIATION)) continue;
      count++;
      major ||= beyond(d, DEVIATION.major);
      const amount = Math.hypot(d.dx, d.dy) + d.zoom - 1;
      if (amount > worst) { worst = amount; hit = { t, d, ref, used }; }
    }
    if (count * step < Math.min(DEVIATION.seconds, (to - from) * 0.5) - 1e-9) continue;
    const { t, d, ref, used } = hit;
    out.push(issue({
      ...base, profile: portrait ? "portrait" : "landscape", t, shot: index, category: "plan-deviation", severity: major ? "MEDIUM" : "LOW",
      actual: `camera ${Math.round(Math.hypot(d.dx, d.dy) * 100)}% off and ${Math.round((d.zoom - 1) * 100)}% off in size from the declared shot`, expected: "the framing the shot declares, or a correction in tuning.json",
      auto: { kind: "camera", portrait, to: { dx: Math.round(ref.x - used.x), dy: Math.round(ref.y - used.y), zoom: Math.round((ref.scale / used.scale) * 1000) / 1000 } },
    }));
  }
  return out;
}
