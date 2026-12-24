// The `motion: 2` performance layer: fixed bones, continuous poses, sound on contact.
import { test } from "node:test";
import assert from "node:assert/strict";
import { solveArm, ELBOW } from "../src/engine/ik.js";
import { envelope } from "../src/story/motion2.js";
import clip from "../episodes/motion-test/scenes/clip.js";
import { measure } from "../episodes/motion-test/report.mjs";

const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test("arm: bones never stretch, whatever hand position is asked for", () => {
  const shoulder = [50, -100, 0];
  for (const target of [[50, -100, 0], [51, -100, 0], [900, -900, 40], [50, -100, -500], [-200, -100, 120], [60, -40, 14]]) {
    for (const side of [-1, 1]) {
      const { elbow, wrist } = solveArm(shoulder, target, 80, side);
      assert.ok(Math.abs(dist(shoulder, elbow) - 40) < 1e-6, `upper arm for ${target}`);
      assert.ok(Math.abs(dist(elbow, wrist) - 40) < 1e-6, `forearm for ${target}`);
      const inner = 2 * Math.asin(dist(shoulder, wrist) / 80) * (180 / Math.PI);
      assert.ok(inner >= ELBOW.min - 1e-6 && inner <= ELBOW.max + 1e-6, `elbow ${inner} for ${target}`);
    }
  }
});

test("blend: a move never jumps, at any edge of its envelope", () => {
  let previous = 0;
  for (let t = 0; t < 4; t += 1 / 600) {
    const w = envelope(t, 1, 2);
    assert.ok(Math.abs(w - previous) < 0.03, `jump at ${t}`);
    previous = w;
  }
  assert.ok(envelope(0.99, 1, 2) < 0, "anticipation dips the other way first");
  assert.equal(envelope(4, 1, 2), 0);
});

test("clip: no arm pops, and every visible contact has exactly one sound on its frame", () => {
  const { arms, press, steps, pipo } = measure(clip);
  for (const [who, arm] of Object.entries(arms)) {
    assert.equal(arm.boneError, 0, `${who} bone length`);
    assert.equal(arm.jumps, 0, `${who} hand jumps`);
  }
  assert.deepEqual(press.soundFrames, press.contactFrames);
  assert.equal(press.seen, press.wanted);
  assert.equal(steps.sounds, steps.footfalls);
  assert.equal(steps.maxOffsetFrames, 0);
  assert.equal(pipo.beatsPerSecond, 4);
});
