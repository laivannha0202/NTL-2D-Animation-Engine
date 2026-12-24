import test from "node:test";
import assert from "node:assert/strict";
import { kf, ik2 } from "../src/engine/math.js";
import { squash, footfalls, walk } from "../src/engine/motion.js";
import { cueSheet, mix, RATE, SFX } from "../pipeline/audio.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { bestLag } from "../pipeline/qa.mjs";
import { gait, footsteps, travel } from "../src/engine/anim.js";

test("keyframes hold the ends and interpolate vectors", () => {
  const keys = [[1, [0, 10]], [3, [10, 30], "linear"]];
  assert.deepEqual(kf(0, keys), [0, 10]);
  assert.deepEqual(kf(2, keys), [5, 20]);
  assert.deepEqual(kf(9, keys), [10, 30]);
});

test("IK keeps bone lengths, also when the target is out of reach or on the root", () => {
  for (const target of [[50, 40], [1000, 0], [0, 0]]) {
    const { joint, end } = ik2(0, 0, ...target, 40, 30);
    assert.ok(joint.concat(end).every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...joint) - 40) < 1e-6);
    assert.ok(Math.abs(Math.hypot(end[0] - joint[0], end[1] - joint[1]) - 30) < 1e-6);
  }
});

test("squash preserves volume and settles back to rest", () => {
  const s = squash(1.05, 1);
  assert.ok(s.sy < 1 && Math.abs(s.sx ** 2 * s.sy - 1) < 1e-9);
  assert.deepEqual(squash(3, 1), { sx: 1, sy: 1 });
});

test("feet are on the ground exactly when the footstep sound plays", () => {
  const spec = { t0: 0.3, t1: 2.7, x0: 0, x1: 100, steps: 8 };
  for (const t of footfalls(spec.t0, spec.t1, spec.steps).slice(0, -1)) assert.ok(walk(t, spec).lift < 1e-6);
});

test("a planted foot does not slide, and its step is heard when it lands", () => {
  const stride = 200;
  for (let d = 0; d < 600; d += 7) {
    const now = gait(d, stride, 40), next = gait(d + 1, stride, 40);
    now.forEach((foot, i) => {
      if (foot.planted && next[i].planted) assert.ok(Math.abs(foot.forward - next[i].forward - 1) < 1e-9, `slid at ${d}`);
    });
    assert.ok(now.some((foot) => foot.up < 1e-9), "both feet off the ground");
  }
  const keys = [[0, 0], [2, 500, "linear"]];
  for (const t of footsteps(keys, stride, 0, 2)) {
    const d = travel(t, keys).distance % (stride / 2);
    assert.ok(Math.min(d, stride / 2 - d) < 3, `step at ${t}s is ${d}px off`);
  }
});

test("cues land on the sample matching their scene time", async () => {
  const ep = await loadEpisode("ep001-qua-tao", 30);
  const cue = cueSheet(ep, 30).find((c) => c.sound === "bonk");
  const scene = ep.scenes[1];
  assert.equal(cue.scene, scene.name);
  assert.equal(cue.sample, Math.round((scene.start / 30 + 3.68) * RATE));
});

test("every sound is finite and audible", () => {
  for (const [name, make] of Object.entries(SFX)) {
    const s = make();
    let peak = 0;
    for (const v of s) peak = Math.max(peak, Math.abs(v));
    assert.ok(Number.isFinite(peak) && peak > 0.05 && peak < 4, `${name} peak ${peak}`);
  }
});

test("a five-minute soundtrack has the exact length", () => {
  const scene = { sfx: [[299.9, "laugh"]] };
  const [left, right] = mix({ frames: 9000, music: { bpm: 112 }, scenes: [{ name: "long", scene, start: 0, frames: 9000 }] }, 30);
  assert.equal(left.length, 300 * RATE);
  assert.equal(right.length, left.length);
});

test("invalid episodes are rejected with a reason", async () => {
  await assert.rejects(loadEpisode("../config", 30), /episode not found/);
  await assert.rejects(loadEpisode("missing", 30), /episode not found/);
});

test("lag estimator recovers a known audio offset", () => {
  const a = Float32Array.from({ length: RATE }, (_, i) => Math.sin(i * 0.01) * Math.sin(i * 0.00037) + ((i % 9001) < 50 ? 1 : 0));
  const late = new Float32Array(RATE);
  late.set(a.subarray(0, RATE - 600), 600);
  assert.equal(bestLag(late, a), 600);
});
