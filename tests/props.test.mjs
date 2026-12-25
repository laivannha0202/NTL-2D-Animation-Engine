// Props: picked up, carried, handed over, put down and dropped without ever jumping, with the
// hands on them; and the checks that find it when they do.
import test from "node:test";
import assert from "node:assert/strict";
import { scene } from "../src/story/director.js";
import { liquid, streamSpan } from "../src/story/liquid.js";
import { STATES } from "../src/story/props.js";
import { yard } from "../src/assets/environments/sets.js";
import { inspect, jumps } from "../pipeline/check.mjs";
import { cueSheet } from "../pipeline/audio.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { BLOCKING } from "../pipeline/issues.mjs";

const FLOOR = 880, FPS = 30;
const shots = [{ t: 0, x: 960, y: 640, zoom: 1.2, see: ["bruno"], v: { x: 960, w: 1000 } }];
const box = { grips: [[-18, -52], [18, -52]], box: [60, 70], weight: 0.6, material: "wood", surface: FLOOR, hull: [[-30, 0], [30, 0]] };
const build = (extra = {}, props) => scene({
  id: "p", duration: 6, set: yard, motion: 3, shots,
  cast: [{ who: "bruno", x: [[0, 760], [2.2, 760], [3.2, 1000]], yaw: 0.75 }, { who: "mimi", x: 1240, yaw: -0.75 }],
  props: props ?? { crate: { ...box, path: [{ t: 0, at: [830, FLOOR, 0] }, { t: 1, by: "bruno", sound: "n_cloth" }, { t: 4, at: [1070, FLOOR, 0], sound: "n_thud" }] } },
  ...extra,
});
const film = (...scenes) => { let start = 0; return { id: "film", fps: FPS, scenes: scenes.map((s, i) => { const frames = s.duration * FPS, entry = { name: `s${i}`, scene: s, frames, start }; start += frames; return entry; }) }; };
const found = async (...scenes) => (await inspect("film", { episode: film(...scenes) })).filter((i) => BLOCKING.has(i.severity)).map((i) => i.category);

test("a prop is reached for, lifted, carried and put down on one unbroken path", async () => {
  const s = build(), crate = s.props[0], seen = [];
  for (let f = 0; f < 6 * FPS; f++) {
    const t = f / FPS, now = crate.at(t);
    if (seen.at(-1) !== now.state) seen.push(now.state);
    if (f) { const last = crate.at(t - 1 / FPS); assert.ok(Math.hypot(now.x - last.x, now.y - last.y) < 26, `jump at ${t}`); }
    assert.equal(now.owner, t >= 1 && t < 4 ? "bruno" : null);
  }
  assert.deepEqual(seen, ["IDLE", "APPROACH", "REACH", "CONTACT", "GRAB", "LIFT", "HOLD", "LOWER", "IMPACT", "RELEASE", "IDLE"]);
  assert.ok(seen.every((name) => STATES.includes(name)));
  assert.deepEqual(await found(s), []);
});

test("hands are on the grips from the touch to the release, with arms of the same length", () => {
  const s = build();
  for (let t = 1; t <= 4.4; t += 1 / FPS) {
    const { grips, pose } = s.actor("bruno", t);
    assert.equal(grips.length, 2, `t=${t}`);
    for (const g of grips) assert.ok(g.miss < 1, `${g.miss.toFixed(1)} px off at ${t.toFixed(2)}`);
    assert.equal(pose.armLength, 104);
  }
  assert.equal(s.actor("bruno", 0.3).grips, undefined);
  assert.equal(s.actor("bruno", 5.5).grips, undefined);
});

test("bending down for something keeps the feet planted", () => {
  const s = build(), low = s.actor("bruno", 1), up = s.actor("bruno", 0.2);
  assert.ok(low.stoop > 0.2 && low.pose.lift < up.pose.lift - 10);
  assert.deepEqual(low.contacts.map((c) => c.x), up.contacts.map((c) => c.x));
});

test("any frame can be asked for in any order", () => {
  const a = build(), b = build(), times = [5, 1.2, 3.9, 0, 1.2, 4.1];
  const forward = [...times].sort((x, y) => x - y).map((t) => JSON.stringify([a.props[0].at(t), a.actor("bruno", t).pose]));
  const mixed = new Map(times.map((t) => [t, JSON.stringify([b.props[0].at(t), b.actor("bruno", t).pose])]));
  [...times].sort((x, y) => x - y).forEach((t, i) => assert.equal(mixed.get(t), forward[i]));
});

test("one character hands a prop to another; for a moment both hold it", () => {
  const at = [1092, 740, 0];
  const s = build({ cast: [{ who: "bruno", x: 1000, yaw: 0.75 }, { who: "mimi", x: 1180, yaw: -0.75 }] }, { ball: { grips: [[0, 0], [0, 0]], box: [30, 30], weight: 0.2, path: [
    { t: 0, by: "bruno", hands: [1], hold: () => at }, { t: 2, by: "mimi", hands: [0], over: 0.2, hold: () => at }] } });
  assert.equal(s.props[0].at(2.05).state, "TRANSFER");
  for (const who of ["bruno", "mimi"]) assert.ok(s.actor(who, 2.1).grips.some((g) => g.w === 1 && g.miss < 1), who);
  assert.equal(s.actor("bruno", 3).grips, undefined);
  assert.equal(s.props[0].at(3).owner, "mimi");
});

test("a dropped prop speeds up as it falls, bounces and lies still", () => {
  const s = build({}, { nut: { ...box, path: [{ t: 0, at: [900, 500, 0] }, { t: 1, fall: [900, FLOOR, 0], over: 0.5, bounce: 40, sound: "n_thud" }] } }), y = (t) => s.props[0].at(t).y;
  assert.ok(y(1.25) - y(1) < (y(1.5) - y(1.25)) / 2);
  assert.ok(Math.min(...Array.from({ length: 20 }, (_, i) => y(1.52 + i / 60))) < FLOOR - 15);
  assert.equal(y(4), FLOOR);
  assert.ok(s.sfx.some(([t, sound]) => sound === "n_thud" && Math.abs(t - 1.5) < 1e-9), "heard when it lands");
});

test("the checks find a teleport, a spin, a sudden level and a silent or missed contact", async () => {
  const jump = { crate: { ...box, path: [{ t: 0, at: (t) => (t < 2 ? [700, FLOOR, 0] : [1200, FLOOR, 0]) }] } };
  assert.deepEqual(await found(build({}, jump)), ["prop-teleport"]);
  assert.deepEqual(await found(build({ intended: [[1.9, 2.1, "magic"]] }, jump)), [], "a declared gag is not a fault");
  assert.deepEqual(await found(build({}, { crate: { ...box, path: [{ t: 0, at: (t) => [800, FLOOR, t < 2 ? 0 : 3] }] } })), ["prop-rotation"]);
  assert.deepEqual(await found(build({}, { cup: { ...box, level: (t) => (t < 2 ? 0.9 : 0.1), path: [{ t: 0, at: [800, FLOOR, 0] }] } })), ["liquid-level"]);
  const two = (gap) => ({ a: { ...box, path: [{ t: 0, at: [800, 600, 0] }], points: { rim: [30, 0] }, touch: [{ t: 2, with: "b", own: "rim", other: "rim", sound: "n_clink" }] }, b: { ...box, path: [{ t: 0, at: [860 + gap, 600, 0] }], points: { rim: [-30, 0] } } });
  assert.deepEqual(await found(build({}, two(0))), []);
  assert.deepEqual(await found(build({}, two(40))), ["contact-gap"]);
  const mute = build();
  assert.deepEqual(await found({ ...mute, sfx: mute.sfx.filter(([, sound]) => sound !== "n_cloth") }), ["contact-sound"]);
});

test("a prop must start a scene where the last one left it, unless time has passed", async () => {
  const next = (x, extra) => build(extra, { crate: { ...box, path: [{ t: 0, at: [x, FLOOR, 0] }] } }), still = { cast: [{ who: "bruno", x: 1000, yaw: 0.75 }, { who: "mimi", x: 1240, yaw: -0.75 }] };
  assert.deepEqual(await found(build(), next(1070, still)), []);
  assert.deepEqual(await found(build(), next(400, still)), ["seam-position"]);
  assert.deepEqual(await found(build(), next(400, { ...still, lapse: "later" })), []);
});

test("a single-frame jump is told from fast movement", () => {
  assert.deepEqual(jumps([2, 3, 60, 3, 2], 14).map((j) => j.i), [2]);
  assert.deepEqual(jumps([20, 40, 60, 40, 20], 14), []);
});

test("drink rises and falls smoothly, and its stream has a beginning and an end", () => {
  const juice = liquid(0, [[1, 2, 0.9, "pour"], [3, 4, 0.1, "sip"]]);
  assert.deepEqual([0.5, 2.5, 5].map((t) => Math.round(juice.at(t) * 10) / 10), [0, 0.9, 0.1]);
  for (let t = 0; t < 5; t += 1 / 30) assert.ok(Math.abs(juice.at(t + 1 / 30) - juice.at(t)) < 0.06);
  assert.equal(streamSpan(0.9, 1, 2), null);
  assert.ok(streamSpan(1.03, 1, 2).bottom < 1 && streamSpan(1.5, 1, 2).bottom === 1 && streamSpan(2.05, 1, 2).top > 0);
});

test("TAP-01 and TAP-02: nothing jumps, slips or is heard at the wrong moment, in either format", async () => {
  for (const id of ["tap-01", "tap-02"]) for (const profile of ["full", "vertical"]) {
    const serious = (await inspect(id, { profile })).filter((i) => !["LOW", "INFO"].includes(i.severity));
    assert.deepEqual(serious.map((i) => `${i.scene} ${i.timestamp} ${i.prop ?? i.character} ${i.category}`), [], `${id} ${profile}`);
  }
});

test("TAP-02: the cups touch on the frame of the clink and are drunk before they are put down", async () => {
  const episode = await loadEpisode("tap-02", FPS), { scene: s, start } = episode.scenes[3], cup = Object.fromEntries(s.props.map((p) => [p.id, p])), clink = cueSheet(episode, FPS).find((c) => c.sound === "clink");
  const t = clink.time - start / FPS, gap = (at) => { const [ax, ay] = cup.cupA.point("rim", at), [bx, by] = cup.cupB.point("otherRim", at); return Math.hypot(ax - bx, ay - by); };
  assert.ok(gap(t) < 1, `${gap(t).toFixed(1)} px apart`);
  assert.ok(gap(t - 0.2) > 25 && gap(t + 0.25) > 10, "they come together and part again");
  assert.ok(cup.cupA.at(t).level > 0.85 && cup.cupA.at(s.duration - 0.05).level < 0.2);
  assert.equal(cup.cupA.at(s.duration - 0.05).owner, null);
});

test("every demo and episode in the repository loads and can be checked", async () => {
  for (const id of ["acting-after", "acting-before", "anim-reel", "audio-demo", "comedy-after", "comedy-before", "ep001-qua-tao", "motion-test", "motion-test-old", "tap-01", "tap-02"]) assert.ok(Array.isArray(await inspect(id)), id);
});
