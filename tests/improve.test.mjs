// The rule-based optimiser: it keeps what measures better, puts back what does not, stops, and
// leaves approved films alone. Also the camera presets and the shot clock.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../pipeline/env.mjs";
import { LIMITS, candidates, converge, tuningFile } from "../pipeline/improve.mjs";
import { ACTIONS, BOUNDS } from "../pipeline/learning/policy.mjs";
import { inspect } from "../pipeline/check.mjs";
import { issue, weight } from "../pipeline/issues.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { cameraFor, renderFrame, transitionOf } from "../src/engine/stage.js";
import { TRANSITIONS } from "../src/engine/draw.js";
import { SHOT_MOVES, SHOT_SIZES, rack, shot } from "../src/story/camera.js";
import { beats } from "../src/story/beats.js";
import { LOOKS, lookOf } from "../src/assets/environments/looks.js";

const fault = (category, severity = "HIGH") => issue({ episode: "x", category, severity, actual: "", expected: "" });
const world = (state) => { const written = []; return { written, write: async (t) => written.push(structuredClone(t)), measure: async (t) => state(t) }; };

test("a correction that helps is kept, one that breaks something else is put back", async () => {
  const w = world((t) => [...(t.good ? [] : [fault("framing")]), ...(t.bad ? [fault("jump")] : [])]);
  const propose = () => [{ issue: "1", what: "bad", apply(t) { t.bad = t.good = true; } }, { issue: "1", what: "good", apply(t) { t.good = true; } }];
  const r = await converge({}, { ...w, propose });
  assert.deepEqual(r.tuning, { good: true });
  assert.deepEqual(r.tried.slice(0, 2).map((t) => t.accepted), [false, true]);
  assert.deepEqual(r.tried[0].broke, ["jump"]);
  assert.deepEqual(w.written[1], {}, "the old state was written back before the next try");
});

test("it stops: after its rounds, after its time, and when nothing helps", async () => {
  let n = 0;
  const w = world((t) => Array.from({ length: 50 - (t.n ?? 0) }, () => fault("framing")));
  const r = await converge({}, { ...w, propose: () => [{ issue: "1", what: "a little", apply(t) { t.n = ++n; } }] });
  assert.equal(r.tried.length, LIMITS.rounds);
  assert.equal(r.stopped, "rounds");
  assert.equal((await converge({}, { ...w, propose: () => [{ what: "x", apply() {} }], until: 5, clock: () => 9 })).stopped, "time");
  const none = await converge({}, { ...w, propose: () => [{ what: "useless", apply(t) { t.z = 1; } }] });
  assert.deepEqual([none.tuning, none.tried.length], [{}, 1]);
});

const ID = "zz-improve", dir = join(ROOT, "episodes", ID);
const clean = () => rmSync(dir, { recursive: true, force: true });
after(clean);

test("a subject outside the frame is brought back by the least camera correction", async () => {
  clean();
  cpSync(join(ROOT, "episodes", "comedy-after"), dir, { recursive: true });
  writeFileSync(join(dir, "scenes", "demo.js"), `import { scene } from "../../../src/story/director.js";
import { yard } from "../../../src/assets/environments/sets.js";
export default scene({ id: "demo", duration: 2, set: yard, motion: 3, cast: [{ who: "bruno", x: 1290 }], shots: [{ t: 0, x: 700, y: 640, zoom: 1.6, see: ["bruno"], v: { x: 1290, w: 700 } }] });
`);
  const measure = async () => inspect(ID), write = async (t) => writeFileSync(tuningFile(ID), JSON.stringify(t));
  const episode = await loadEpisode(ID, 30), first = await measure();
  assert.ok(first.some((i) => i.category === "framing" && i.autoFix));
  const r = await converge({}, { measure, write, propose: (issues) => candidates(episode, issues) });
  assert.ok(weight(r.after) < weight(r.before) && !r.after.some((i) => i.category === "framing"), JSON.stringify(r.tried));
  const [fix] = r.tuning.scenes.demo.camera;
  assert.ok(Math.abs(fix.dx) <= BOUNDS.dx[1] && fix.dx > 0);
  assert.match(readFileSync(join(dir, "scenes", "demo.js"), "utf8"), /x: 700/, "the scene itself is untouched");
  assert.ok(existsSync(tuningFile(ID)));
});

test("a correction never moves the camera further than its limit", () => {
  const far = { sceneTime: 0, autoFix: { portrait: false, need: { left: 0, right: 4000, up: 0, down: 0 } } };
  assert.equal(ACTIONS["camera.shift"].propose({ duration: 2, shots: [{ t: 0 }] }, far).dx, BOUNDS.dx[1]);
});

test("camera presets give both formats a framing, and moves change it over the shot", () => {
  for (const size of SHOT_SIZES) for (const move of SHOT_MOVES) {
    const s = shot(size, 1, { on: "koko", x: 700, y: 600, move });
    assert.ok(s.zoom > 0 && s.v.w > 0 && s.see[0] === "koko", `${size} ${move}`);
    if (!["hold", "track"].includes(move)) assert.ok(s.to && s.v.to, move);
  }
  assert.ok(shot("closeUp", 0).zoom > shot("wide", 0).zoom);
  assert.throws(() => shot("fisheye", 0), /unknown shot/);
  const focus = rack([[0, 0], [2, 8]]);
  assert.deepEqual([focus(1).back, focus(2.1).back], [0, 8]);
  assert.ok(focus(1.8).back > 0 && focus(1.8).back < 8);
});

test("the last frame is fully covered at any frame rate, and unknown transitions are refused", () => {
  // Records what a transition paints: alpha of the last full cover.
  const cover = (fps, type) => {
    let alpha = 0;
    const c = new Proxy({ canvas: {} }, { get: (o, k) => (k in o ? o[k] : k === "createRadialGradient" ? () => ({ addColorStop() {} }) : k === "getTransform" ? () => ({}) : (...a) => { if (k === "fillRect" && a[2] === 640) alpha = o.globalAlpha ?? 1; }), set: (o, k, v) => { o[k] = v; return true; } });
    renderFrame(c, { duration: 1, light: false, transitionOut: { type, duration: 0.5 }, draw() {} }, (fps - 1) / fps, 640, 360, { step: 1 / fps });
    return alpha;
  };
  for (const fps of [24, 30, 60]) assert.equal(cover(fps, "fade"), 1, `${fps} fps`);
  assert.throws(() => cover(30, "sparkle"), /unknown transition/);
  assert.ok(TRANSITIONS.length >= 6);
  assert.deepEqual(transitionOf("iris"), { type: "iris", duration: 0.6 });
});

test("a tuned shot shifts only its own time span and format", () => {
  const scene = { duration: 4, tuning: [{ from: 1, to: 2, portrait: false, dx: 30, dy: 0, zoom: 1 }] };
  assert.deepEqual([0.5, 1.5, 2.5].map((t) => cameraFor(scene, t, 1920, 1080).x), [960, 990, 960]);
  assert.equal(cameraFor(scene, 1.5, 1080, 1920).x, 960);
});

test("a gag's clock runs in order and waits longer for a slow mind", () => {
  const quick = beats(1, { who: "pipo" }), slow = beats(1, { who: "toro" });
  const order = ["setup", "anticipate", "action", "impact", "hold", "react", "take", "recover", "punch", "end"].map((k) => quick[k]);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(slow.react > quick.react);
});

test("looks are complete, and an unknown one is refused", () => {
  for (const [name, look] of Object.entries(LOOKS)) for (const key of ["sky", "hills", "grass", "wall", "glow", "shade", "shadow"]) assert.ok(look[key], `${name} ${key}`);
  assert.equal(lookOf(undefined), undefined);
  assert.throws(() => lookOf("disco"), /unknown look/);
});
