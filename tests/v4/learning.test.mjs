// T10 / HẠNG MỤC 12: origins kept apart, modes, the gate on `auto`, what learning may touch, and
// corrections screened before they are tried. Everything is written to a temporary folder.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = mkdtempSync(join(tmpdir(), "ntl-learn-"));
process.env.NTL_LEARNING_DIR = folder; // read when the modules load
after(() => rmSync(folder, { recursive: true, force: true }));

const { ORIGINS, addTrials, fileOf, readTrials } = await import("../../pipeline/learning/history.mjs");
const { ACTIONS, BOUNDS, MIN_REAL, MODES, TUNABLES, applyPatch, decides, readPolicy, realTrials, setPolicy, tunable } = await import("../../pipeline/learning/policy.mjs");
const { learnMode, learnReset, learnStatus, recordFeedback } = await import("../../pipeline/learn.mjs");
const { candidates, converge, trialsOf } = await import("../../pipeline/improve.mjs");
const { fresh, signTest, summary } = await import("../../pipeline/learning/evaluate.mjs");
const { issue } = await import("../../pipeline/issues.mjs");
const { scene } = await import("../../src/story/director.js");
const { yard } = await import("../../src/assets/environments/sets.js");

const trial = (origin, more = {}) => ({ origin, at: "2026-12-29T00:00:00Z", episode: "x", action: "camera.shift", features: { category: "framing" }, before: 1000, after: 0, accepted: true, ...more });
const fault = (category, more = {}) => issue({ episode: "x", scene: "s0", category, severity: "HIGH", actual: "", expected: "", ...more });

test("four origins, four files; reset deletes practice only; an unknown origin is refused", () => {
  assert.deepEqual(ORIGINS, ["production", "human_feedback", "simulated", "technical_fixture"]);
  addTrials(ORIGINS.map((o) => trial(o)));
  for (const origin of ORIGINS) assert.deepEqual(readTrials(origin).map((t) => t.origin), [origin]);
  assert.throws(() => addTrials([trial("made-up")]), /unknown origin/);
  assert.deepEqual(learnReset().removed, { simulated: 1, technical_fixture: 1 });
  assert.equal(existsSync(fileOf("simulated")), false);
  assert.equal(readTrials("production").length + readTrials("human_feedback").length, 2);
  for (const origin of ["production", "human_feedback"]) rmSync(fileOf(origin));
});

test("feedback from the review page is kept once, and only when it passed its own checks", () => {
  const good = { origin: "human_feedback", jobId: "job-1", scores: { voice: 4 }, comments: [], problems: [] };
  assert.equal(recordFeedback({ ...good, problems: [{ severity: "HIGH" }] }).status, "FAILED");
  assert.equal(recordFeedback({ ...good, scores: {} }).status, "SKIPPED");
  assert.equal(recordFeedback(good).status, "COMPLETE");
  assert.equal(recordFeedback(good).status, "SKIPPED", "the same export twice is one opinion");
  assert.equal(readTrials("human_feedback").length, 1);
  assert.equal(readTrials("production").length, 0);
  assert.equal(realTrials(), 1);
});

test("observe by default; auto needs a better evaluation AND enough real trials", () => {
  assert.deepEqual([readPolicy().mode, readPolicy().minReal], ["observe", MIN_REAL]);
  assert.deepEqual(MODES, ["off", "observe", "suggest", "auto"]);
  const auto = { ...readPolicy(), mode: "auto" };
  assert.equal(decides(auto, null, 100).learned, false);
  assert.equal(decides(auto, { better: false }, 100).learned, false);
  assert.match(decides(auto, { better: true }, MIN_REAL - 1).why, /real trials/);
  assert.equal(decides(auto, { better: true }, MIN_REAL).learned, true);
  assert.equal(decides({ ...readPolicy(), mode: "suggest" }, { better: true }, 100).learned, false);
  assert.equal(learnMode({ mode: "auto" }).status, "FAILED");
  assert.throws(() => setPolicy({ minReal: 0 }), /minReal/);
  assert.equal(learnMode({ mode: "suggest" }).status, "COMPLETE");
  assert.ok("suggestions" in learnStatus());
  learnMode({ mode: "observe" });
});

test("learning can only change bounded values of tuning.json: camera and cue corrections", () => {
  const found = { sceneTime: 0.5, autoFix: { portrait: true, key: "drop@1", shift: 0.05, need: { left: 0, right: 9000, up: 9000, down: 0 }, to: { dx: 9000, dy: -9000, zoom: 9 } } };
  const tuning = {};
  for (let i = 0; i < 5; i++) for (const { propose } of Object.values(ACTIONS)) { const patch = propose({ duration: 2, shots: [{ t: 0 }] }, found); if (patch) { assert.ok(["camera", "cue"].includes(patch.kind), patch.kind); applyPatch(tuning, "s0", patch); } }
  assert.deepEqual(Object.keys(tuning), ["scenes"]);
  assert.deepEqual(Object.keys(tuning.scenes.s0).sort(), ["camera", "cues"]);
  for (const fix of tuning.scenes.s0.camera) for (const [key, value] of Object.entries(fix)) if (BOUNDS[key]) assert.ok(value >= BOUNDS[key][0] && value <= BOUNDS[key][1], `${key} ${value}`);
  for (const c of Object.values(tuning.scenes.s0.cues)) for (const [key, value] of Object.entries(c)) assert.ok(value >= BOUNDS[key][0] && value <= BOUNDS[key][1], `${key} ${value}`);
  // Nothing tunable is a voice, a fact, a number, a source, a scale or a threshold.
  assert.deepEqual(Object.keys(TUNABLES), ["hold", "subtitleSize", "labelPosition", "musicGain", "sfxGain", "workers", "ttsBackend"]);
  assert.equal(tunable("musicGain", 0.8), 0.8);
  assert.throws(() => tunable("musicGain", 3), /outside/);
  assert.throws(() => tunable("workers", 2.5), /outside/);
  assert.throws(() => tunable("narratorId", "other"), /unknown tunable/);
});

test("a correction that would push another subject out of the picture is not proposed", () => {
  const s = scene({ id: "f", duration: 2, set: yard, motion: 3, cast: [{ who: "mimi", x: 1230 }, { who: "bruno", x: 700 }], shots: [{ t: 0, x: 960, y: 640, zoom: 1.4, see: ["mimi", "bruno"], v: { x: 965, w: 760 } }] });
  const episode = { id: "x", fps: 30, scenes: [{ name: "s0", scene: s, frames: 60, start: 0 }] };
  const found = fault("framing", { t: 0, prop: "mimi", auto: { kind: "camera", portrait: true, need: { left: 0, right: 60, up: 0, down: 0 } } });
  const names = (options) => candidates(episode, [found], options).map((c) => c.action);
  assert.ok(names({}).includes("camera.shift"), "without screening every correction is offered");
  assert.ok(!names({ tuning: {} }).includes("camera.shift"), names({ tuning: {} }).join());
});

test("the same problem seen at another moment is not a new fault; a trial says what was tried and why it went", async () => {
  const measure = async (t) => (t.scenes?.s0 ? [fault("framing", { t: 1.5, prop: "a" })] : [fault("framing", { t: 0, prop: "a" }), fault("jump-cut", { t: 1 })]);
  const step = { issue: "1", what: "one", action: "camera.shift", scene: "s0", features: { format: "portrait", setting: "outdoor", camera: "still" }, patch: {}, apply: (t) => { t.scenes = { s0: { camera: [1] } }; } };
  const r = await converge({}, { measure, propose: () => [step], rounds: 1 });
  assert.equal(r.tried[0].accepted, true);
  assert.equal(r.tried[0].broke, undefined);
  const [record] = trialsOf("x", r.tried, { origin: "simulated", engine: "e", fault: "aside" });
  assert.deepEqual([record.profile, record.sceneKind, record.fault, record.decision, record.options], ["vertical", "outdoor/still", "aside", "accepted", ["camera.shift"]]);
  assert.deepEqual(record.params, { before: null, after: { camera: [1] } });
  assert.match(record.id, /^[0-9a-f]{12}$/);
});

test("the numbers: a new finding is one the clean scene lacks; solved means nothing is left", () => {
  const clean = [fault("framing", { t: 0 })];
  assert.deepEqual(fresh(clean, clean), []);
  assert.equal(fresh([...clean, fault("jump-cut", { t: 1 }), { ...fault("stem"), severity: "INFO" }], clean).length, 1);
  const run = (more) => ({ seen: true, first: true, firstSolved: false, solved: false, removed: 0.5, broke: 0, seconds: 2, tried: [{ accepted: true }, { accepted: false, broke: true }], ...more });
  const s = summary([run(), run({ solved: true, firstSolved: true }), run({ seen: false })]);
  assert.deepEqual([s.made, s.cases, s.firstAccepted, s.firstSolved, s.solved, s.solvedOfMade, s.regressionRate, s.rollbackRate, s.secondsPerCorrection], [3, 2, 1, 0.5, 0.5, 0.333, 0.5, 0.5, 2]);
  assert.equal(signTest(10, 0) < 0.01, true);
});
