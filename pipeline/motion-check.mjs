// Frame-by-frame continuity of every directed actor, measured from the poses that get drawn.
// Flags what reads as a glitch; intended exaggeration (spins, telescope arm) is excluded by name.
import { loadEpisode } from "./episode.mjs";
import { solveArm } from "../src/engine/ik.js";
import { ARMS } from "../src/story/motion2.js";
import { LEGS, footWorld, MIN_STANCE } from "../src/story/locomotion.js";

// Fastest change that still reads as movement, per 1/30 s: wrist travel as a share of the arm's
// length, tail swing and body shape change. Faster is a "pop" when it happens in one frame and
// "fast" when the frames around it move too: an arc somebody drew that way on purpose.
export const THRESHOLDS = { hand: 0.32, tail: 0.35, shape: 0.2, eyes: 0.25 };
const POP = 2.6; // a single frame this much larger than its neighbours is a jump, not a move
const FPS = 30;
const armOf = (who) => ARMS[who].length;

const wrist = ({ who, pose }, i) => {
  const { shoulder: [lat, y] } = ARMS[who], side = i ? 1 : -1;
  return pose.armLength ? solveArm([side * lat, y, 0], pose.hands[i], pose.armLength + (pose.stretch?.[i] ?? 0), side).wrist : pose.hands[i];
};

// Bodies that rest on their feet. One that sleeps on a sofa, hangs, is carried or falls moves its
// feet as it likes: there is nothing for them to slide on.
const ON_FEET = new Set(["planted", "walking"]);

// Foot contact error in screen px per frame: how far a supporting foot drifts and how far it
// floats above its resting height. `motion: 3` says when a foot is down; the earlier gait
// means it to be down whenever the pose leaves the foot at rest height.
export function footContact(scene, id, from, to, fps = FPS) {
  const out = { slide: 0, slideAt: 0, mean: 0, float: 0, frames: 0 };
  let before, total = 0;
  for (let f = Math.ceil(from * fps); f < to * fps; f++) {
    const t = f / fps, s = scene.actor(id, t);
    if (!LEGS[s.who] || !s.pose.feet) return null;
    if (!ON_FEET.has(s.support)) { before = undefined; continue; }
    const now = [0, 1].map((i) => {
      const down = s.contacts ? s.contacts[i].planted : Math.abs(s.pose.feet[i][1] - s.ch.pose.feet[i][1]) < 0.5 && (s.air ?? 0) < 8;
      return { down, plant: s.contacts?.[i].plant, at: footWorld(s, i), floor: (s.contacts?.[i].y ?? s.y) + s.ch.pose.feet[i][1] * s.scale };
    });
    for (const [i, foot] of now.entries()) {
      if (!foot.down) continue;
      out.float = Math.max(out.float, foot.floor - foot.at[1]);
      const last = before?.[i];
      if (!last?.down || last.plant !== foot.plant) continue;
      const slide = Math.hypot(foot.at[0] - last.at[0], foot.at[1] - last.at[1]);
      if (slide > out.slide) [out.slide, out.slideAt] = [slide, t];
      total += slide;
      out.frames++;
    }
    before = now;
  }
  out.mean = out.frames ? total / out.frames : 0;
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 100) / 100]));
}

// Ground contacts of the planned walk that are over before two frames have shown them.
export function shortContacts(scene, id, from, to) {
  const plan = scene.actor(id, from).plan;
  if (!plan) return [];
  return plan.landings.filter(({ t, foot }) => {
    // A landing the body jumps or tumbles over never shows.
    if (t < from || t >= to || (scene.actor(id, t).air ?? 0) > 8) return false;
    const stance = plan.segments[foot].find((s) => !s.swing && Math.abs(s.t0 - t) < 1e-9);
    return stance.t1 - stance.t0 < MIN_STANCE - 1e-9;
  }).map(({ t }) => t);
}

/** Peaks of a per-frame series above `limit` (per 1/30 s): [{ value, t, pop }], worst first. */
export function peaks(series, limit, fps) {
  const k = fps / FPS, found = [];
  series.forEach(([t, step], i) => {
    const pop = step > POP * Math.max(series[i - 1]?.[1] ?? 0, series[i + 1]?.[1] ?? 0);
    // A jump is as large at any frame rate; a movement is spread over more frames.
    const value = pop ? step : step * k;
    if (value > limit) found.push({ value, t, pop });
  });
  return found.sort((a, b) => Number(b.pop) - Number(a.pop) || b.value - a.value);
}

export function measureScene(scene, fps = FPS) {
  const rows = [];
  for (const { id, from, to } of scene.actors ?? []) {
    const series = { hand: [], tail: [], shape: [], eyes: [] };
    const out = { bone: 0, limits: 0, grip: [0, 0], grips: [] };
    let before;
    const heights = [];
    for (let f = Math.ceil(from * fps); f < to * fps; f++) {
      const t = f / fps, s = scene.actor(id, t), { pose } = s;
      const [low, high] = s.ch.limits.squash;
      // Scene-authored poses may exceed the model-sheet limits by breathing amounts only.
      if (pose.sy < low - 0.02 || pose.sy > high + 0.02) out.limits++;
      if (pose.armLength) for (const i of [0, 1]) {
        const { shoulder: [lat, y] } = ARMS[s.who], side = i ? 1 : -1, root = [side * lat, y, 0];
        const length = pose.armLength + (pose.stretch?.[i] ?? 0);
        const arm = solveArm(root, pose.hands[i], length, side);
        out.bone = Math.max(out.bone, Math.abs(Math.hypot(...arm.elbow.map((v, j) => v - root[j])) - length / 2), Math.abs(Math.hypot(...arm.wrist.map((v, j) => v - arm.elbow[j])) - length / 2));
      }
      // How far a hand that has hold of something is from its grip.
      for (const g of s.grips ?? []) if (g.w > 0.999) {
        if (g.miss > out.grip[0]) out.grip = [g.miss, t];
        out.grips.push({ t, prop: g.prop, miss: g.miss });
      }
      const now = { hands: [wrist(s, 0), wrist(s, 1)], tail: pose.tail ?? 0, sy: pose.sy, eyes: s.face.size, air: s.air ?? 0 };
      heights.push([t, now.air]);
      if (before) {
        // PIPO's flapping wings and ZIPP's telescope are meant to move fast.
        series.hand.push([t, s.who === "pipo" || pose.stretch ? 0 : Math.max(...[0, 1].map((i) => Math.hypot(...now.hands[i].map((v, j) => v - before.hands[i][j])))) / armOf(s.who)]);
        series.tail.push([t, Math.abs(now.tail - before.tail)]);
        series.shape.push([t, Math.abs(now.sy - before.sy)]);
        series.eyes.push([t, Math.abs(now.eyes - before.eyes)]);
      }
      before = now;
    }
    // Coming down in one frame and still in the next: the ground, a table or a stack was hit.
    const landed = heights.filter(([, h], i) => heights[i - 1]?.[1] - h > 3 && h - (heights[i + 1]?.[1] ?? h) < 1.5).map(([t]) => t);
    const round = (v) => Math.round(v * 100) / 100, flags = [], pops = [], worst = {};
    for (const [key, list] of Object.entries(series)) {
      worst[key] = list.reduce((m, [t, step]) => (step > m[0] ? [round(step), round(t)] : m), [0, 0]);
      const found = peaks(list, THRESHOLDS[key], fps);
      if (!found.length) continue;
      const [first] = found;
      flags.push(`${first.pop ? "pop" : "fast"} ${key} ${round(first.value)} at ${round(first.t)}s`);
      // The frame a body hits the ground is where it is meant to flatten at once.
      pops.push(...found.filter((p) => p.pop).map((p) => ({ ...p, key, ...(key === "shape" && landed.some((at) => Math.abs(at - p.t) < 1.6 / fps) && { impact: true }) })));
    }
    const short = shortContacts(scene, id, from, to);
    if (short.length) flags.push(`short-contact ${short.length} at ${round(short[0])}s`);
    if (out.grip[0] > 6) flags.push(`grip ${round(out.grip[0])} px at ${round(out.grip[1])}s`);
    rows.push({ id, short: short.length, feet: footContact(scene, id, from, to, fps), boneError: round(out.bone), limitFrames: out.limits, grip: round(out.grip[0]), grips: out.grips, worst, pops, flags });
  }
  return rows;
}

export async function motionCheck(id) {
  const landscape = await loadEpisode(id, FPS), { scenes, fps } = landscape;
  // The portrait cut may close with a scene of its own.
  const portrait = (await loadEpisode(id, FPS, { profile: "vertical" })).scenes.filter((s) => !scenes.some((own) => own.path === s.path));
  return [...scenes, ...portrait].filter((s) => s.scene.actors).map(({ name, scene }) => ({ scene: name, fps, actors: measureScene(scene, fps) }));
}
