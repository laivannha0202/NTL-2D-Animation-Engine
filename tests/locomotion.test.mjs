// `motion: 3`: planted feet, leg IK, footstep sounds, gaze order, brows and the acting demo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { scene } from "../src/story/director.js";
import { A } from "../src/story/acts.js";
import { C } from "../src/story/comedy.js";
import { LEGS, footWorld, topSpeed } from "../src/story/locomotion.js";
import { solveKnee } from "../src/engine/ik.js";
import { yard } from "../src/assets/environments/sets.js";
import bruno from "../src/assets/characters/bruno.js";
import { EXPRESSIONS } from "../src/assets/characters/toon.js";
import { footContact, measureScene, shortContacts } from "../pipeline/motion-check.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { framingProblems } from "../pipeline/qa.mjs";

const shot = [{ t: 0, x: 960, y: 540, zoom: 1 }];
const stage = (actor, extra = {}) => scene({ id: "t", duration: 4, set: yard, shots: shot, motion: 3, cast: [actor], ...extra });
const frames = (to = 4) => Array.from({ length: to * 30 }, (_, f) => f / 30);
const WALKERS = Object.keys(LEGS);
const paths = (speed) => ({
  straight: { x: [[0, 0], [0.5, 0], [2.5, speed * 2, "linear"], [4, speed * 2]] },
  diagonal: { x: [[0, 0], [0.5, 0], [2.5, speed * 1.8, "linear"]], y: [[0, 780], [0.5, 780], [2.5, 780 + speed * 0.3, "linear"]] },
  reversal: { x: [[0, 0], [0.5, 0], [1.7, speed, "inOutSine"], [2.9, 0, "inOutSine"]] },
});

// Leg length used at this frame, as a share of the whole leg.
const reach = (s, i) => {
  const { hip, length } = LEGS[s.who], [lat, y, fwd] = s.pose.feet[i];
  return Math.hypot(lat - (i ? 1 : -1) * hip[0], y - hip[1], fwd) / length;
};

test("a planted foot keeps its world position at every speed, also diagonally and turning back", () => {
  for (const who of WALKERS) {
    for (const speed of [100, 300, 600, 900, 1200]) {
      for (const [name, path] of Object.entries(paths(speed))) {
        const s = stage({ who, ...path });
        const where = `${who} ${name} ${speed}px/s`;
        const result = footContact(s, who, 0, 4);
        assert.ok(result.frames > 40, `${where}: only ${result.frames} contact frames`);
        assert.ok(result.slide < 0.05, `${where}: foot slides ${result.slide}px at ${result.slideAt}s`);
        for (const t of frames()) {
          const state = s.actor(who, t);
          for (const i of [0, 1]) {
            const floor = state.y + state.ch.pose.feet[i][1] * state.scale;
            // The ground height under a diagonal path changes while the foot travels.
            if (name !== "diagonal") assert.ok(footWorld(state, i)[1] <= floor + 0.5, `${where}: foot under the ground at ${t}`);
            assert.ok(reach(state, i) <= 1.03, `${where}: leg stretched to ${reach(state, i).toFixed(2)} at ${t}`);
          }
        }
      }
    }
  }
});

test("running has a flight phase, walking never does, and stride grows with speed", () => {
  const measure = (speed) => {
    const s = stage({ who: "bruno", ...paths(speed).straight });
    let airborne = 0;
    for (const t of frames(2.3).filter((v) => v > 1.2)) if (!s.actor("bruno", t).contacts.some((c) => c.planted)) airborne++;
    const steps = s.sfx.filter(([t, name]) => name.startsWith("n_step") && t > 0.8 && t < 2.4).length;
    return { airborne, stride: (speed * 1.6) / steps };
  };
  const walk = measure(100), run = measure(900);
  assert.equal(walk.airborne, 0);
  assert.ok(run.airborne > 5, `run airborne frames ${run.airborne}`);
  assert.ok(run.stride > walk.stride * 2.5, `${walk.stride} → ${run.stride}`);
});

test("each footstep is heard on the first frame that shows its foot down", () => {
  const s = stage({ who: "bruno", ...paths(600).reversal });
  const heard = s.sfx.filter(([, name]) => name === "n_step").map(([t]) => Math.round(t * 30));
  const seen = [];
  let before;
  for (let f = 0; f < 120; f++) {
    const { contacts } = s.actor("bruno", f / 30);
    contacts.forEach((c, i) => { if (before && c.planted && c.plant !== before[i].plant) seen.push(f); });
    before = contacts;
  }
  assert.ok(seen.length >= 6);
  assert.deepEqual(heard.sort((a, b) => a - b), seen.sort((a, b) => a - b));
});

test("every ground contact lasts two frames and has exactly one step sound, also speeding up", async () => {
  const demo = (await loadEpisode("acting-after", 30)).scenes[0].scene;
  // From a standstill to 0.9 of the fastest each pair of legs can hold, then braking.
  const launches = WALKERS.map((who) => {
    const v = 0.9 * topSpeed(who);
    // The camera follows, so no footstep is dropped for being off screen.
    return [who, stage({ who, x: [[0, 0], [0.5, 0], [1.9, v * 0.7, "inQuad"], [2.9, v * 1.7, "linear"], [3.3, v * 1.85, "outQuad"], [4, v * 1.85]] }, { shots: [{ t: 0, follow: [who] }] }), 0, 4];
  });
  for (const [who, s, from, to] of [["bruno", demo, 0, 36], ...launches]) {
    assert.deepEqual(shortContacts(s, who, from, to), [], who);
    const plan = s.actor(who, from).plan;
    const shown = plan.landings.filter((l) => l.t < to && s.actor(who, Math.ceil(l.t * 30 - 1e-6) / 30).contacts[l.foot].planted);
    if (s !== demo) assert.equal(s.sfx.filter(([, name]) => name.startsWith("n_step")).length, shown.length, `${who}: one sound per landing`);
    assert.ok(footContact(s, who, from, to).slide < 0.05, who);
  }
});

test("after a stop and a turn on the spot the feet come back under the body", () => {
  const s = stage({ who: "bruno", ...paths(600).straight, yaw: [[0, 1.2], [3, 1.2], [3.4, -1.2]] });
  for (const t of [2.88, 3.95]) {
    const state = s.actor("bruno", t);
    for (const [i, contact] of state.contacts.entries()) {
      assert.ok(contact.planted, `foot ${i} still moving at ${t}`);
      const [lat] = state.ch.pose.feet[i], expected = state.x + lat * Math.cos(state.yaw) + LEGS.bruno.toe * Math.sin(state.yaw);
      assert.ok(Math.abs(footWorld(state, i)[0] - expected) < 14, `foot ${i} off by ${footWorld(state, i)[0] - expected} at ${t}`);
    }
  }
});

test("a jump takes the feet off the ground with the body", () => {
  const s = stage({ who: "bruno", x: 500, acts: [[1, 2.4, A.jump(150, 0.6)]] });
  const top = s.actor("bruno", 1.5);
  assert.ok(top.contacts.every((c) => !c.planted));
  assert.ok(footWorld(top, 0)[1] < 880 - 100);
  assert.ok(s.actor("bruno", 3).contacts.every((c) => c.planted));
});

test("frames do not depend on the order they are asked in", () => {
  const actor = { who: "bibi", ...paths(900).reversal };
  const forward = stage(actor), jumping = stage({ ...actor });
  for (const t of [3.1, 0.2, 1.9, 0.9, 2.4]) assert.deepEqual(jumping.actor("bibi", t).pose, forward.actor("bibi", t).pose);
});

test("legs report idle, walk, run, sprint and brake from the path alone", () => {
  const s = stage({ who: "bruno", x: [[0, 0], [0.5, 0], [1.6, 130, "linear"], [1.7, 160], [2.9, 1300, "linear"], [3.1, 1360, "outQuad"], [4, 1360]] });
  const seen = frames().map((t) => s.actor("bruno", t).locomotion);
  for (const state of ["idle", "walk", "sprint", "brake"]) assert.ok(seen.includes(state), `${state}: ${[...new Set(seen)]}`);
});

test("knee bones keep their length whatever the ankle does", () => {
  for (const ankle of [[30, -20, 0], [30, -20, 60], [30, -70, 0], [90, -20, -40]]) {
    for (const bend of [1, -1]) {
      const hip = [30, -72, 0], knee = solveKnee(hip, ankle, 100, bend);
      assert.ok(Math.abs(Math.hypot(...knee.map((v, i) => v - hip[i])) - 50) < 1e-6);
      if (Math.hypot(...ankle.map((v, i) => v - hip[i])) <= 100) assert.ok(Math.abs(Math.hypot(...knee.map((v, i) => v - ankle[i])) - 50) < 1e-6);
      if (bend === 1 && ankle[2] === 0) assert.ok(knee[2] > 0, "a human-style knee folds forward");
    }
  }
});

test("eyes move first, then the head, then the body", () => {
  const s = stage({ who: "bruno", x: 600, yaw: 0, watch: [[0, "left"], [2, "right"]] }, { things: { left: () => [100, 700], right: () => [1300, 700] } });
  const settled = s.actor("bruno", 3.6).pose;
  const half = (read) => {
    const from = read(s.actor("bruno", 1.95).pose), to = read(settled);
    return frames().filter((t) => t >= 2).find((t) => (read(s.actor("bruno", t).pose) - from) / (to - from) > 0.5);
  };
  const eyes = half((p) => p.look[0]), head = half((p) => p.headYaw), body = half((p) => p.lean);
  assert.ok(eyes < head && head < body, `eyes ${eyes}, head ${head}, body ${body}`);
});

test("a popped eye does not lift the brow past the widest approved expression", () => {
  const brows = bruno.parts.find((p) => p.name === "brows");
  const highest = (ex) => {
    let top = 0;
    const c = new Proxy({}, { get: (_, key) => (...args) => { if (key === "moveTo" || key === "quadraticCurveTo") top = Math.min(top, ...args.filter((_, i) => i % 2)); }, set: () => true });
    brows.draw(c, { v: { surface: () => ({ x: 0, y: 0, facing: 1, squeeze: 1 }) }, p: { blink: 0 }, ex });
    return top;
  };
  const popped = { ...EXPRESSIONS.panic, size: 1.45, raise: [30, 30] };
  assert.equal(highest(popped), highest(EXPRESSIONS.panic));
});

test("acting demo: no sliding feet, bones and limits hold, both formats keep their subjects", async () => {
  const [{ scene: demo }] = (await loadEpisode("acting-after", 30)).scenes;
  for (const row of measureScene(demo)) {
    assert.equal(row.boneError, 0, row.id);
    assert.equal(row.limitFrames, 0, row.id);
  }
  // KOKO is off stage until she walks in.
  for (const [who, from] of [["bruno", 0], ["koko", 16.8]]) assert.ok(footContact(demo, who, from, 36).slide < 0.05, who);
  const episode = await loadEpisode("acting-after", 30);
  for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
    assert.deepEqual(framingProblems(episode, size, 30).lost, [], `${size.width}x${size.height}`);
  }
});

test("comedy acts still stay in limits with planted feet", () => {
  const s = stage({ who: "bruno", x: 600, acts: [[0.5, 1.8, C.take(40)], [2, 2.8, C.squash(0.27)]] });
  const [row] = measureScene(s);
  assert.equal(row.limitFrames, 0);
  assert.ok(row.feet.slide < 0.05, `slide ${row.feet.slide}`);
});

test("arms join the walk without a jump, whatever the walker did before", () => {
  const s = scene({ id: "t", duration: 5, set: yard, motion: 3, shots: [{ t: 0, x: 960, y: 540, zoom: 1 }], cast: [{ who: "bruno", x: [[0, 560], [3.8, 560], [4.9, 960, "outQuad"]] }] });
  const [row] = measureScene(s, 60);
  assert.deepEqual(row.pops.filter((p) => p.key === "hand"), []);
});
