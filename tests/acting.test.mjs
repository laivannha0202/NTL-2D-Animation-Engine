// `motion: 3` acting: hands reach their body marks without stretching, never hide the eyes
// (or ZIPP's screen), and brows stay inside the head.
import test from "node:test";
import assert from "node:assert/strict";
import { ROWS, WINDOW, posed } from "../src/design/poses.js";
import { markAt } from "../src/story/contact.js";
import { toWorld } from "../src/story/locomotion.js";
import { actorState2, ARMS } from "../src/story/motion2.js";
import { solveArm } from "../src/engine/ik.js";
import { view } from "../src/engine/rig.js";
import { shoulderAt, EXPRESSIONS } from "../src/assets/characters/toon.js";
import { CAST } from "../src/assets/characters/cast.js";

const YAWS = [0, 0.75, Math.PI / 2];
// Sizes read from the rigs: hand radius, forearm radius and eye half-width.
const HAND = { bruno: 25, bibi: 14, koko: 14, mimi: 16, toro: 17, pipo: 8, zipp: 16 };
const FOREARM = { bruno: 21, bibi: 11, koko: 14, mimi: 13, toro: 14, pipo: 8, zipp: 9 };
const EYE = { bruno: 21, bibi: 18, koko: 15, mimi: 18, toro: 13, pipo: 10.5, zipp: 10 };

const arm = (state, i) => {
  const { shoulder: [lat, y], length } = ARMS[state.who], side = i ? 1 : -1, { pose } = state;
  const root = shoulderAt(pose, i, [side * lat, y, 0]);
  const wrist = pose.armLength ? solveArm(root, pose.hands[i], length, side, pose.elbow?.[i]).wrist : pose.hands[i];
  return { root, wrist, side };
};
const every = (run) => {
  for (const ch of CAST) for (const row of ROWS) for (const yaw of YAWS) run(ch, row, yaw, posed(ch.id, row, yaw), `${ch.id} ${row.name} at ${yaw.toFixed(2)}`);
};

test("hands meet their body marks, with arms of the locked length", () => {
  let checked = 0;
  every((ch, row, yaw, state, label) => {
    for (const contact of state.pose.contacts ?? []) {
      if (!contact.mark || contact.open > 0.02 || contact.w < 0.999) continue;
      const side = contact.side ?? (contact.i ? 1 : -1);
      const goal = markAt(ch, contact.mark, side, state.pose, state.yaw);
      const miss = Math.hypot(...arm(state, contact.i).wrist.map((v, j) => v - goal[j]));
      assert.ok(miss < 12, `${label}: hand ${contact.i} is ${miss.toFixed(1)} from ${contact.mark}`);
      checked++;
    }
    if (state.pose.armLength) assert.equal(state.pose.armLength, ARMS[ch.id].length, label);
    assert.ok(!state.pose.stretch, label);
  });
  assert.ok(checked > 400, `only ${checked} contacts`);
});

test("no hand or forearm hides an eye or ZIPP's screen, except when rubbing the eyes", () => {
  every((ch, row, yaw, state, label) => {
    if (row.name === "rub") return;
    const v = view(state.yaw), head = view(state.yaw + (state.pose.headYaw ?? 0));
    for (const i of [0, 1]) {
      const { root, wrist, side } = arm(state, i);
      // armParts draws an arm above the face (depth 30) only when it is this near.
      if (v.depth(side * ARMS[ch.id].shoulder[0], state.pose.hands[i][2] + 14) <= 9.5) continue;
      const samples = [[1, HAND[ch.id]], [0.8, FOREARM[ch.id]], [0.6, FOREARM[ch.id]]];
      for (const [u, radius] of samples) {
        let [x, y] = v.at(...root.map((r, j) => r + (wrist[j] - r) * u));
        if (ch.id === "zipp") {
          // Into the casing's own frame: the screen tilts and bows with it.
          const [nx, ny] = v.at(...ch.neck), [bx, by] = v.at(...(state.pose.nod ?? [0, 0, 0])), tilt = -(state.pose.tilt ?? 0);
          [x, y] = [x - bx - nx, y - by - ny];
          [x, y] = [nx + x * Math.cos(tilt) - y * Math.sin(tilt), ny + x * Math.sin(tilt) + y * Math.cos(tilt)];
          const screen = head.surface(0, 74, 56, -114);
          if (screen.facing < 0.3) continue;
          const dx = Math.max(0, Math.abs(x - screen.x * 0.92) - 57 * screen.squeeze);
          const dy = Math.max(0, -164 - y, y - -66);
          assert.ok(Math.hypot(dx, dy) > radius * 0.5, `${label}: hand ${i} over the screen`);
          continue;
        }
        for (const eye of [-1, 1]) {
          const at = markAt(ch, "eye", eye, state.pose, state.yaw);
          if (v.depth(at[0], at[2]) < 12) continue;
          const [ex, ey] = v.at(...at);
          const gap = Math.hypot(x - ex, y - ey);
          assert.ok(gap > radius + EYE[ch.id] * 0.4, `${label}: hand ${i} covers an eye (${gap.toFixed(0)})`);
        }
      }
    }
  });
});

test("brows stay inside the head at every expression and angle", () => {
  for (const ch of CAST) {
    const brows = ch.parts.find((p) => p.name === "brows");
    if (!brows) {
      assert.equal(ch.id, "zipp", `${ch.id} has no brows`);
      continue;
    }
    const { skull, color } = brows;
    for (const [face, ex] of Object.entries(EXPRESSIONS)) {
      for (let degrees = -180; degrees < 180; degrees += 15) {
        const v = view((degrees * Math.PI) / 180), points = [];
        let path = [];
        const c = new Proxy({}, {
          get: (target, key) => target[key] ?? ((...args) => {
            if (key === "beginPath") path = [];
            if (key === "moveTo" || key === "quadraticCurveTo") for (let i = 0; i < args.length; i += 2) path.push([args[i], args[i + 1]]);
            if (key === "stroke" && target.strokeStyle === color) points.push(...path);
          }),
        });
        brows.draw(c, { v, p: { look: [0, 0], blink: 0 }, ex: { ...ex, acting: true, raise: ex.raise.map((r) => r + 10) } });
        const cx = v.at(0, 0, skull.fwd ?? 0)[0];
        for (const [x, y] of points) {
          const r = Math.hypot((x - cx) / v.width(skull.rx, skull.rz), (y - skull.y) / skull.ry);
          assert.ok(r < 1, `${ch.id} ${face} ${degrees}°: brow ${r.toFixed(2)} of the head radius`);
        }
      }
    }
  }
});

// World height of the crown: smaller is higher.
const crownAt = (ch, state) => {
  const [lat, y, fwd] = markAt(ch, "crown", 1, state.pose, state.yaw);
  return toWorld(state, lat * Math.cos(state.yaw) + fwd * Math.sin(state.yaw), y)[1];
};
const row = (name) => ROWS.find((r) => r.name === name);

test("cheer keeps the head up and throws the arms out in a V, clear of the ears", () => {
  // Where the ears of the two long-eared characters start (rig y).
  const EARS = { bibi: -214, mimi: -286 };
  for (const ch of CAST) {
    for (let f = 30; f < 90; f++) {
      const state = posed(ch.id, row("cheer"), 0, f / 30), idle = posed(ch.id, null, 0, f / 30);
      assert.ok(crownAt(ch, state) <= crownAt(ch, idle) + 1, `${ch.id} frame ${f}: head lower than standing`);
      for (const i of [0, 1]) {
        const { root, wrist, side } = arm(state, i);
        assert.ok(wrist[1] < root[1], `${ch.id} frame ${f}: hand ${i} not raised`);
        assert.ok(side * (wrist[0] - root[0]) > 0.3 * ARMS[ch.id].length, `${ch.id} frame ${f}: hand ${i} not out in a V`);
        if (EARS[ch.id]) {
          assert.ok(wrist[1] - HAND[ch.id] > EARS[ch.id] - 4, `${ch.id} frame ${f}: hand ${i} among the ears`);
          assert.ok(Math.abs(wrist[0]) > (ch.id === "bibi" ? 72 : 80), `${ch.id} frame ${f}: hand ${i} hidden by the head`);
        }
      }
    }
  }
});

test("ZIPP points with the whole arm below its screen", () => {
  const ch = CAST.find((c) => c.id === "zipp");
  for (const yaw of YAWS) {
    const state = posed("zipp", row("point"), yaw);
    const i = state.pose.contacts[0].i, { root, wrist } = arm(state, i);
    // The screen ends at y -66; the arm (radius 9) stays under it.
    for (let u = 0; u <= 1; u += 0.1) assert.ok(root[1] + (wrist[1] - root[1]) * u > -62, `yaw ${yaw}, ${u.toFixed(1)} along the arm`);
  }
});

test("cheer and fear stay alive while held, and angry really stomps", () => {
  const frames = (who, name) => Array.from({ length: 63 }, (_, f) => posed(who, row(name), 0, (30 + f) / 30));
  const span = (list, read) => Math.max(...list.map(read)) - Math.min(...list.map(read));
  for (const ch of CAST) {
    const cheering = frames(ch.id, "cheer"), afraid = frames(ch.id, "fear"), angry = frames(ch.id, "angry");
    assert.ok(span(cheering, (s) => s.pose.lift) > 8, `${ch.id} does not bounce`);
    const out = (s, i) => arm(s, i).wrist[1];
    assert.ok(cheering.some((s, f) => f && (out(s, 0) - out(cheering[f - 1], 0)) * (out(s, 1) - out(cheering[f - 1], 1)) < 0), `${ch.id}: hands wave in step`);
    assert.ok(span(afraid, (s) => s.pose.look[0]) > 1, `${ch.id}: eyes do not dart`);
    const jitter = afraid.map((s, f) => (f ? Math.abs(s.pose.roll - afraid[f - 1].pose.roll) : 1));
    assert.ok(jitter.some((v) => v < 1e-9), `${ch.id}: never holds its breath`);
    assert.ok(Math.max(...jitter.slice(1)) > 0.02, `${ch.id}: does not shiver`);
    assert.ok(span(angry, (s) => s.pose.feet[1][1]) > 0.35 * ch.height, `${ch.id}: foot barely lifts`);
    // The raised foot swings out from under the body, where it can be seen.
    if (ch.id !== "zipp") assert.ok(span(angry, (s) => s.pose.feet[1][0]) > 0.4 * ch.pose.feet[1][0], `${ch.id}: foot stays hidden`);
  }
});

test("the act layer changes nothing without motion: 3", () => {
  for (const row of ROWS) {
    for (const ch of CAST) {
      const state = actorState2({ who: ch.id, x: 960, yaw: 0.5, acts: [[0, WINDOW, row.act]] }, 2, () => [960, 600]);
      for (const key of ["contacts", "nod", "shoulder", "elbow", "mouth", "crouch", "fist"]) assert.equal(state.pose[key], undefined, `${ch.id} ${row.name} ${key}`);
      assert.ok(!state.face.acting);
    }
  }
});
