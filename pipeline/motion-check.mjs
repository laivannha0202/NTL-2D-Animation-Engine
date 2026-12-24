// Frame-by-frame continuity of every directed actor, measured from the poses that get drawn.
// Flags what reads as a glitch; intended exaggeration (spins, telescope arm) is excluded by name.
import { loadEpisode } from "./episode.mjs";
import { solveArm } from "../src/engine/ik.js";
import { ARMS } from "../src/story/motion2.js";

// Per 1/30 s: wrist travel in the character's own px, tail swing and body shape change.
export const THRESHOLDS = { hand: 30, tail: 0.35, shape: 0.2, eyes: 0.25 };
const FPS = 30;

const wrist = ({ who, pose }, i) => {
  const { shoulder: [lat, y] } = ARMS[who], side = i ? 1 : -1;
  return pose.armLength ? solveArm([side * lat, y, 0], pose.hands[i], pose.armLength + (pose.stretch?.[i] ?? 0), side).wrist : pose.hands[i];
};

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
    rows.push({ id, worst: Object.fromEntries(Object.entries(worst).map(([k, [v, t]]) => [k, [round(v), round(t)]])), boneError: round(out.bone), limitFrames: out.limits, flags });
  }
  return rows;
}

export async function motionCheck(id) {
  const episode = await loadEpisode(id, FPS);
  return episode.scenes.filter((s) => s.scene.actors).map(({ name, scene }) => ({ scene: name, actors: measureScene(scene) }));
}
