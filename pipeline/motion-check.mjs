// Frame-by-frame continuity of every directed actor, measured from the poses that get drawn.
// Flags what reads as a glitch; intended exaggeration (spins, telescope arm) is excluded by name.
import { loadEpisode } from "./episode.mjs";
import { solveArm } from "../src/engine/ik.js";
import { ARMS } from "../src/story/motion2.js";
import { LEGS, footWorld, MIN_STANCE } from "../src/story/locomotion.js";

// Per 1/30 s: wrist travel in the character's own px, tail swing and body shape change.
export const THRESHOLDS = { hand: 30, tail: 0.35, shape: 0.2, eyes: 0.25 };
const FPS = 30;

const wrist = ({ who, pose }, i) => {
  const { shoulder: [lat, y] } = ARMS[who], side = i ? 1 : -1;
  return pose.armLength ? solveArm([side * lat, y, 0], pose.hands[i], pose.armLength + (pose.stretch?.[i] ?? 0), side).wrist : pose.hands[i];
};

// Foot contact error in screen px per frame: how far a supporting foot drifts and how far it
// floats above its resting height. `motion: 3` says when a foot is down; the earlier gait
// means it to be down whenever the pose leaves the foot at rest height.
export function footContact(scene, id, from, to, fps = FPS) {
  const out = { slide: 0, slideAt: 0, mean: 0, float: 0, frames: 0 };
  let before, total = 0;
  for (let f = Math.ceil(from * fps); f < to * fps; f++) {
    const t = f / fps, s = scene.actor(id, t);
    if (!LEGS[s.who] || !s.pose.feet) return null;
    const now = [0, 1].map((i) => {
      const down = s.contacts ? s.contacts[i].planted : Math.abs(s.pose.feet[i][1] - s.ch.pose.feet[i][1]) < 0.5 && (s.air ?? 0) < 8;
      return { down, plant: s.contacts?.[i].plant, at: footWorld(s, i), floor: s.y + s.ch.pose.feet[i][1] * s.scale };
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

export function measureScene(scene) {
  const rows = [];
  for (const { id, from, to } of scene.actors ?? []) {
    const worst = { hand: [0, 0], tail: [0, 0], shape: [0, 0], eyes: [0, 0] };
    const out = { bone: 0, limits: 0 };
    let before;
    for (let f = Math.ceil(from * FPS); f < to * FPS; f++) {
      const t = f / FPS, s = scene.actor(id, t), { pose } = s;
      const [low, high] = s.ch.limits.squash;
      // Scene-authored poses may exceed the model-sheet limits by breathing amounts only.
      if (pose.sy < low - 0.02 || pose.sy > high + 0.02) out.limits++;
      if (pose.armLength) for (const i of [0, 1]) {
        const { shoulder: [lat, y] } = ARMS[s.who], side = i ? 1 : -1, root = [side * lat, y, 0];
        const length = pose.armLength + (pose.stretch?.[i] ?? 0);
        const arm = solveArm(root, pose.hands[i], length, side);
        out.bone = Math.max(out.bone, Math.abs(Math.hypot(...arm.elbow.map((v, j) => v - root[j])) - length / 2), Math.abs(Math.hypot(...arm.wrist.map((v, j) => v - arm.elbow[j])) - length / 2));
      }
      const now = { hands: [wrist(s, 0), wrist(s, 1)], tail: pose.tail ?? 0, sy: pose.sy, eyes: s.face.size };
      if (before) {
        const delta = {
          // PIPO's flapping wings and ZIPP's telescope are meant to move fast.
          hand: s.who === "pipo" || pose.stretch ? 0 : Math.max(...[0, 1].map((i) => Math.hypot(...now.hands[i].map((v, j) => v - before.hands[i][j])))),
          tail: Math.abs(now.tail - before.tail),
          shape: Math.abs(now.sy - before.sy),
          eyes: Math.abs(now.eyes - before.eyes),
        };
        for (const key of Object.keys(worst)) if (delta[key] > worst[key][0]) worst[key] = [delta[key], t];
      }
      before = now;
    }
    const round = (v) => Math.round(v * 100) / 100;
    const flags = Object.entries(worst).filter(([key, [v]]) => v > THRESHOLDS[key]).map(([key, [v, t]]) => `${key} ${round(v)} at ${round(t)}s`);
    const short = shortContacts(scene, id, from, to);
    if (short.length) flags.push(`short-contact ${short.length} at ${round(short[0])}s`);
    rows.push({ id, short: short.length, feet: footContact(scene, id, from, to), worst: Object.fromEntries(Object.entries(worst).map(([k, [v, t]]) => [k, [round(v), round(t)]])), boneError: round(out.bone), limitFrames: out.limits, flags });
  }
  return rows;
}

export async function motionCheck(id) {
  const { scenes } = await loadEpisode(id, FPS);
  // The portrait cut may close with a scene of its own.
  const portrait = (await loadEpisode(id, FPS, { profile: "vertical" })).scenes.filter((s) => !scenes.some((own) => own.path === s.path));
  return [...scenes, ...portrait].filter((s) => s.scene.actors).map(({ name, scene }) => ({ scene: name, actors: measureScene(scene) }));
}
