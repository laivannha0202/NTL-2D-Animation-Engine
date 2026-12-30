// Faults found in the 2.5D audit, each by the smallest case that shows it: sound placed by the
// picture of its own format, contacts followed to their sound, an optimiser whose verdict and
// files agree, a record that changes what is tried first, and runs that leave each other alone.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, config, workFolder } from "../pipeline/env.mjs";
import { RATE, cueSheet, mix, solo } from "../pipeline/audio.mjs";
import { inspect } from "../pipeline/check.mjs";
import { measureContacts } from "../pipeline/qa.mjs";
import { converge, verdict } from "../pipeline/improve.mjs";
import { issue, weight } from "../pipeline/issues.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { workersFor } from "../pipeline/render.mjs";
import { ACTIONS, BOUNDS, applyPatch, decides, readPolicy, setPolicy, undoPolicy } from "../pipeline/learning/policy.mjs";
import { MIN_ATTEMPTS, estimate, rank } from "../pipeline/learning/ranker.mjs";
import { addTrials, readTrials } from "../pipeline/learning/history.mjs";
import * as stable from "../pipeline/learning/rollback.mjs";
import { evaluate, makeCases, signTest } from "../pipeline/learning/evaluate.mjs";
import { cameraFor } from "../src/engine/stage.js";
import { toScreen } from "../src/engine/projection.js";
import { scene } from "../src/story/director.js";
import { recorder } from "../src/story/recorded.js";
import { yard, kitchen } from "../src/assets/environments/sets.js";

const FPS = 30, FULL = config.profiles.full, TALL = config.profiles.vertical;
const film = (size, ...scenes) => { let start = 0; return { id: "film", fps: FPS, size, scenes: scenes.map((s, i) => { const frames = Math.round(s.duration * FPS), entry = { name: `s${i}`, scene: s, frames, start }; start += frames; return entry; }), frames: scenes.reduce((n, s) => n + Math.round(s.duration * FPS), 0) }; };
const found = async (size, ...scenes) => (await inspect("film", { profile: size === TALL ? "vertical" : "full", episode: film(size, ...scenes) })).filter((i) => i.severity !== "INFO").map((i) => i.category);
const shots = [{ t: 0, x: 760, y: 640, zoom: 1.3, v: { x: 913, w: 700 } }];
const scratch = mkdtempSync(join(tmpdir(), "premium-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

// --- Sound where each format shows it ---------------------------------------------------------

const cupScene = (more = {}) => scene({
  id: "p", duration: 4, set: yard, motion: 3, shots,
  cast: [{ who: "bruno", x: 700, yaw: 0.5, portrait: { dx: 300 } }],
  props: { cup: { box: [30, 30], grips: [[0, 0], [0, 0]], path: [{ t: 0, by: "bruno", hands: [1] }], hits: [{ t: 2, sound: "n_tick" }] } }, ...more,
});

test("a contact is heard on the side its own format shows it: cue, picture and mix agree", () => {
  const s = cupScene(), energy = (side) => { let sum = 0; for (let i = 2 * RATE; i < 2.2 * RATE; i++) sum += side[i] ** 2; return sum; };
  const pans = {};
  for (const [name, size] of [["wide", FULL], ["tall", TALL]]) {
    const own = film(size, s), cue = cueSheet(own, FPS).find((c) => c.sound === "n_tick"), portrait = size === TALL;
    const { x, y } = s.props[0].at(2, portrait), [u] = toScreen(cameraFor(s, 2, size.width, size.height), size.width, size.height, x, y), seen = ((u - size.width / 2) / (size.width / 2)) * 0.45;
    assert.ok(Math.abs(cue.pan - seen) < 0.01, `${name}: heard ${cue.pan}, seen ${seen}`);
    const [left, right] = solo(own, FPS, (c) => c.sound === "n_tick");
    assert.equal(Math.sign(energy(right) - energy(left)), Math.sign(seen), `${name}: the louder side`);
    pans[name] = cue.pan;
  }
  assert.ok(Math.abs(pans.tall - 0.27) < 0.02, `${pans.tall}`);
});

test("steps, voices, dust and named sources all move with an actor staged elsewhere in the tall picture", () => {
  const s = scene({ id: "p", duration: 4, set: yard, motion: 3, shots, cast: [{ who: "bruno", x: [[0, 500], [2, 800]], portrait: { dx: 400 } }], fx: [[2.2, "land", "bruno"]], sfx: [[1, "bruno_hmm"], [1.5, "n_pop", { on: "bruno" }], [3, "n_chime"]] });
  const at = (size) => cueSheet(film(size, s), FPS).filter((c) => c.sound !== "n_leaves"), wide = at(FULL), tall = at(TALL);
  assert.equal(wide.length, tall.length);
  let placed = 0;
  wide.forEach((c, i) => { if (c.x === undefined) return; placed++; assert.ok(Math.abs(tall[i].x - c.x - 400) < 1, `${c.sound} ${c.x} -> ${tall[i].x}`); });
  assert.ok(placed > 5);
  assert.equal(wide.find((c) => c.sound === "n_chime").pan, 0, "a sound nobody makes stays in the middle");
  assert.throws(() => scene({ id: "p", duration: 1, set: yard, shots, cast: [], sfx: [[0, "n_pop", { on: "nobody" }]] }), /not in the scene/);
});

test("a shaking camera does not move what is heard", () => {
  const cue = (more) => cueSheet(film(FULL, cupScene(more)), FPS).find((c) => c.sound === "n_tick").pan;
  assert.equal(cue({ shake: [[1.9, 40]] }), cue({}));
});

// --- Contacts and the sounds they are heard through -------------------------------------------

const box = { box: [60, 40], weight: 0.4, material: "paper", floor: 880 };
const pile = (n, gap, sounds, more = {}) => scene({
  id: "p", duration: 3, set: yard, motion: 3, shots: [{ t: 0, x: 960, y: 640, zoom: 1.2, v: { x: 960, w: 1000 } }], cast: [],
  props: Object.fromEntries(Array.from({ length: n }, (_, i) => [`b${i}`, { ...box, path: [{ t: 0, at: [900 + i * 14, 880, 0] }], hits: [{ t: 1 + i * gap, group: "crash", ...more }] }])),
  sfx: sounds.map(([t, on]) => [t, "n_thud", { on, contact: "crash" }]),
});

test("several contacts may share a sound of their group, but none may go unheard, late or elsewhere", async () => {
  assert.deepEqual(await found(FULL, pile(5, 0.045, [[1.0225, "b0"], [1.1125, "b2"], [1.18, "b4"]])), []);
  assert.ok((await found(FULL, pile(5, 0.045, [[1, "b0"], [1.09, "b2"], [1.18, "b4"]]))).includes("contact-sound"), "the ones between are more than a frame from a sound");
  assert.deepEqual(await found(FULL, pile(5, 0.045, [])), Array(5).fill("contact-sound"));
  assert.deepEqual(await found(FULL, pile(2, 0.03, [], { group: undefined })), ["contact-unheard", "contact-unheard"]);
  assert.ok((await found(FULL, pile(5, 0.045, [[1, "b0"]]))).includes("contact-sound"), "the last ones are too far from the only sound");
  assert.deepEqual(await found(FULL, pile(2, 0.03, [], { mute: "lands on moss" })), []);
  const aside = pile(1, 0, []); aside.sfx = [[1, "n_thud", { x: 200, contact: "crash" }]];
  assert.deepEqual(await found(FULL, aside), ["contact-side"]);
});

test("the nine books of TAP-03 are each traced to a sound, in both formats, without nine sounds", async () => {
  for (const profile of ["full", "vertical"]) {
    const episode = await loadEpisode("tap-03", FPS, { profile, endcard: false }), entry = episode.scenes[1], cues = cueSheet(episode, FPS);
    const one = { ...episode, frames: entry.frames, scenes: [{ ...entry, start: 0 }] }, sheet = cueSheet(one, FPS), { stems, ...sides } = mix(one, FPS);
    const track = (list) => Object.assign(Float32Array.from(list[0], (v, i) => (v + list[1][i]) / 2), { sides: list }), ref = track([sides[0], sides[1]]);
    const rows = measureContacts(one, FPS, sheet, { out: ref, ref, own: solo(one, FPS, (c) => c.contacts?.length) }).filter((r) => r.group === "crash");
    assert.equal(rows.length, 9);
    assert.deepEqual(rows.filter((r) => r.bad), []);
    assert.ok(rows.every((r) => Math.abs(r.frames) <= 2));
    assert.ok(cues.filter((c) => c.contacts?.includes("crash")).length < 9);
  }
});

test("a contact whose sound is lost, late, silent or on the wrong side after coding never passes", () => {
  const s = cupScene({ ambience: "garden" }), own = film(FULL, s), cues = cueSheet(own, FPS), clean = mix(own, FPS), alone = solo(own, FPS, (c) => c.contacts?.length);
  const track = (left, right) => Object.assign(Float32Array.from(left, (v, i) => (v + right[i]) / 2), { sides: [left, right] }), ref = track(clean[0], clean[1]);
  const judge = (left, right, list = cues, solos = alone) => measureContacts(own, FPS, list, { out: track(left, right), ref, own: solos }).map((r) => r.bad);
  assert.deepEqual(judge(clean[0], clean[1]), [null]);
  const edit = (side, f) => Float32Array.from(side, f), hit = (i) => i > 1.95 * RATE && i < 2.4 * RATE;
  assert.match(judge(...[0, 1].map((c) => edit(clean[c], (v, i) => (hit(i) ? v * 0.02 : v))))[0], /lost/);
  assert.match(judge(...[0, 1].map((c) => edit(clean[c], (_, i) => clean[c][i - 0.045 * RATE] ?? 0)))[0], /ms off/);
  assert.match(judge(edit(clean[0], (v, i) => (hit(i) ? v * 0.4 : v)), clean[1])[0], /side/);
  assert.deepEqual(judge(clean[0], clean[1], cues.filter((c) => !c.contacts)), ["no sound"]);
  assert.match(judge(clean[0], clean[1], cues, alone.map((side) => new Float32Array(side.length)))[0], /silent/);
});

test("the only take there is does not sound twice alike, and a silent head is passed over", () => {
  const built = { id: "s01", duration: 3, sfx: [], music: [] }, rec = recorder({ folder: "tap-01", takes: { thud: 1, whirl: 1 }, trim: {}, real: {}, beds: {}, seconds: { thud1: 0.397, whirl1: 1.7 }, skip: { whirl1: 0.19 } });
  const out = rec(built, [[0.5, "thud", 1], [0.83, "thud", 1], [1.2, "whirl", 1], [2.4, "thud", 1]]).recordings.map(([, file, o]) => ({ file, ...o }));
  assert.equal(out[0].file, out[1].file);
  assert.ok(Math.abs((out[1].rate ?? 1) / (out[0].rate ?? 1) - 1) > 0.05);
  assert.equal(out[3].rate, undefined, "long after, it is itself again");
  assert.equal(out[2].from, 0.19); assert.ok(Math.abs(out[2].dur - 1.51) < 1e-9);
});

test("sounds the recorder merges keep the names of all their contacts", () => {
  const built = { id: "s01", duration: 3, music: [], sfx: [[1, "n_thud", { x: 900, contact: "a/impact@1000" }], [1.05, "n_thud", { x: 900, gain: 0.5, contact: "b/impact@1050" }]] };
  const [[, , o], ...rest] = recorder({ folder: "tap-01", takes: { thud: 1 }, trim: {}, real: { n_thud: ["thud", 1] }, beds: {}, seconds: { thud1: 0.397 } })(built, []).recordings;
  assert.equal(rest.length, 0);
  assert.deepEqual(o.contact, ["a/impact@1000", "b/impact@1050"]);
});

// --- Verdict, corrections, rollback -----------------------------------------------------------

test("what is rolled back is never kept, and only the same candidate in both formats counts", () => {
  const ok = (profile, candidate = "c") => ({ passed: true, checks: [{ pass: true }], profile, candidate, film: "f", rendered: "f" }), both = [ok("full"), ok("vertical")], bad = { ...ok("vertical"), passed: false, checks: [{ pass: false }] };
  const of = (o) => (({ status, keep }) => ({ status, keep }))(verdict({ final: true, contract: ["full", "vertical"], candidate: "c", reports: both, stopped: "nothing left to improve", changed: true, open: [], ...o })), back = { status: "ROLLED_BACK", keep: false };
  assert.deepEqual(of({}), { status: "COMPLETE", keep: true });
  assert.deepEqual(of({ stopped: "time" }), back);
  assert.deepEqual(of({ reports: [ok("full"), ok("full")] }), back);
  assert.deepEqual(of({ reports: [ok("full", "a"), ok("vertical", "b")] }), back);
  for (const stopped of ["time", "nothing left to improve", "rounds"]) for (const changed of [true, false]) for (const final of [true, false]) for (const reports of [[], both.slice(1), both, [ok("full"), bad]]) {
    const v = of({ final, reports, stopped, changed });
    if (["ROLLED_BACK", "FAILED", "TIMEOUT", "INCOMPLETE"].includes(v.status)) assert.equal(v.keep, false, JSON.stringify([stopped, changed, final, reports.length]));
  }
});

const fault = (category, severity = "HIGH", profile = null) => issue({ episode: "x", profile, category, severity, actual: "", expected: "" });
test("a correction that helps one format and hurts the other is put back; work is bounded", async () => {
  const state = (t) => Object.assign([...(t.fixed ? [] : [fault("framing")]), ...(t.fixed ? [fault("face-cut", "MEDIUM")] : [])], { formats: t.fixed ? [0, 30] : [1000, 0] });
  const r = await converge({}, { measure: async (t) => state(t), propose: () => [{ issue: "1", what: "w", apply(t) { t.fixed = true; } }] });
  assert.deepEqual(r.tuning, {}); assert.equal(r.tried[0].harmed, true);
  let n = 0;
  const endless = await converge({}, { trials: 5, rounds: 99, measure: async () => [fault("framing")], propose: () => Array.from({ length: 50 }, () => ({ issue: "1", what: `w${n++}`, apply() {} })) });
  assert.equal(endless.stopped, "trials"); assert.equal(endless.tried.length, 5);
});

test("corrections stay in their bounds however often they are stacked, and never touch a scene", () => {
  const tuning = {}, spec = { duration: 4, shots: [{ t: 0 }, { t: 2 }] };
  const bad = { sceneTime: 2.5, profile: "portrait", autoFix: { portrait: true, key: "n_thud@1", shift: 0.1, need: { left: 0, right: 900, up: 0, down: 900 } } };
  for (let i = 0; i < 5; i++) for (const { propose } of Object.values(ACTIONS)) { const patch = propose(spec, bad); if (patch) applyPatch(tuning, "s", patch); }
  const [camera] = tuning.scenes.s.camera, cue = tuning.scenes.s.cues["n_thud@1"];
  assert.deepEqual([camera.from, camera.to, camera.portrait], [2, 4, true]);
  for (const key of ["dx", "dy", "zoom", "smooth"]) assert.ok(camera[key] >= BOUNDS[key][0] && camera[key] <= BOUNDS[key][1], `${key} ${camera[key]}`);
  for (const key of ["shift", "rate", "gain"]) assert.ok(cue[key] >= BOUNDS[key][0] - 1e-9 && cue[key] <= BOUNDS[key][1] + 1e-9, `${key} ${cue[key]}`);
  assert.deepEqual(Object.keys(tuning), ["scenes"]);
});

test("smoothing calms a trembling shot in its own time only", () => {
  const camera = (t) => ({ x: 960 + 6 * Math.sin(t * 70), y: 540, zoom: 1.2 }), plain = { duration: 4, camera }, calm = { ...plain, tuning: [{ from: 0, to: 2, portrait: false, smooth: 0.25 }] };
  const shake = (s, a) => { let most = 0; for (let f = a * FPS; f < (a + 1.5) * FPS; f++) most = Math.max(most, Math.abs(cameraFor(s, (f + 1) / FPS, 1920, 1080).x - cameraFor(s, f / FPS, 1920, 1080).x)); return most; };
  assert.ok(shake(calm, 0.2) < 0.25 * shake(plain, 0.2)); assert.equal(shake(calm, 2.2), shake(plain, 2.2));
});

const place = { stable: join(scratch, "stable"), output: join(scratch, "output"), episodes: join(scratch, "episodes"), failed: join(scratch, "failed") };
const files = () => ({ film: readFileSync(join(place.output, "X-FULL.mp4"), "utf8"), tuning: existsSync(join(place.episodes, "x", "tuning.json")) ? readFileSync(join(place.episodes, "x", "tuning.json"), "utf8") : null });
const good = () => { for (const d of [place.output, join(place.episodes, "x")]) mkdirSync(d, { recursive: true }); writeFileSync(join(place.output, "X-FULL.mp4"), "good"); writeFileSync(join(place.output, "X-FULL.qa.json"), "good qa"); rmSync(join(place.episodes, "x", "tuning.json"), { force: true }); };
const spoil = () => { rmSync(join(place.output, "X-FULL.mp4"), { force: true }); writeFileSync(join(place.output, "X-FULL.mp4"), "bad"); writeFileSync(join(place.output, "X-FULL.qa.json"), "bad qa"); writeFileSync(join(place.episodes, "x", "tuning.json"), "{}"); };

test("a failed attempt gives back the film, its report and the tuning; a good one stays", () => {
  good(); stable.begin("x", ["X-FULL"], place); spoil(); stable.restore("x", place);
  assert.deepEqual(files(), { film: "good", tuning: null });
  assert.equal(readFileSync(join(place.output, "X-FULL.qa.json"), "utf8"), "good qa");
  assert.equal(readFileSync(join(place.failed, "x", "X-FULL.mp4"), "utf8"), "bad", "kept for a look");
  good(); stable.begin("x", ["X-FULL"], place); spoil(); stable.commit("x", place);
  assert.equal(files().film, "bad"); assert.equal(stable.restore("x", place), null);
});

test("an attempt whose process died half way is undone by the next run, a live one is left alone", () => {
  good(); stable.begin("x", ["X-FULL"], place); spoil();
  const journal = join(place.stable, "x", "journal.json"), data = JSON.parse(readFileSync(journal, "utf8")), dead = spawnSync(process.execPath, ["-e", ""]).pid;
  delete data.runId; // a journal of an earlier version, which knew only the process
  writeFileSync(journal, JSON.stringify({ ...data, pid: process.ppid }));
  assert.deepEqual(stable.recover("x", place), []); assert.equal(files().film, "bad");
  writeFileSync(journal, JSON.stringify({ ...data, pid: dead }));
  assert.deepEqual(stable.recover(undefined, place), ["x"]); assert.deepEqual(files(), { film: "good", tuning: null });
});

// --- Learning ---------------------------------------------------------------------------------

const where = { category: "framing", format: "portrait", setting: "indoor", camera: "still" };
const trials = (action, wins, losses, more = {}) => Array.from({ length: wins + losses }, (_, i) => ({ origin: "simulated", episode: "a", action, features: where, before: 1000, after: i < wins ? 0 : 1000, accepted: i < wins, ms: 100, outcome: null, ...more }));
const pair = ["camera.shift", "camera.widen"].map((action) => ({ issue: "1", action, features: where }));

test("the record changes what is tried first for a similar fault, and only with enough of it", () => {
  const order = (list) => rank(pair, list).map((c) => c.action);
  assert.deepEqual(order([]), ["camera.shift", "camera.widen"], "the rules' order without a record");
  assert.deepEqual(order([...trials("camera.shift", 0, MIN_ATTEMPTS - 1), ...trials("camera.widen", MIN_ATTEMPTS - 1, 0)]), ["camera.shift", "camera.widen"], "too little to say");
  const known = [...trials("camera.shift", 1, 7), ...trials("camera.widen", 7, 1)];
  assert.deepEqual(order(known), ["camera.widen", "camera.shift"]);
  assert.equal(rank(pair, known)[0].learned, true);
  assert.deepEqual(rank(pair.map((c) => ({ ...c, features: { ...where, category: "jump-cut" } })), known).map((c) => c.action), ["camera.shift", "camera.widen"], "another kind of fault learns nothing from it");
  assert.equal(estimate("camera.widen", where, known).success, 8 / 10, "(successes + 1) / (attempts + 2)");
});

test("what was rolled back after rendering, or broke something else, counts against it", () => {
  const clean = estimate("camera.widen", where, trials("camera.widen", 6, 0)).value;
  assert.ok(estimate("camera.widen", where, trials("camera.widen", 6, 0, { outcome: "rolled back: FAILED" })).value < clean - 0.3);
  assert.ok(estimate("camera.widen", where, trials("camera.widen", 6, 0, { broke: ["face-cut"] })).value < clean);
  assert.equal(estimate("camera.widen", where, trials("camera.widen", 6, 0, { after: null })), null, "a trial never measured says nothing");
});

test("trials are only added to, failures too, and practice never mixes with real films", () => {
  const folder = join(scratch, "record");
  addTrials([...trials("camera.shift", 1, 1), ...trials("cue.shift", 1, 0, { origin: "production" })], { folder });
  addTrials(trials("camera.shift", 0, 1), { folder });
  assert.equal(readTrials("simulated", { folder }).length, 3);
  assert.equal(readTrials("simulated", { folder }).filter((t) => !t.accepted).length, 2);
  assert.deepEqual(readTrials("production", { folder }).map((t) => t.action), ["cue.shift"]);
  writeFileSync(join(folder, "trials.production.jsonl"), `${readFileSync(join(folder, "trials.production.jsonl"), "utf8")}{"cut sho`);
  assert.equal(readTrials("production", { folder }).length, 1, "a line cut short by a crash is skipped");
});

test("the rules stay in charge until an evaluation was better; modes can be frozen and undone", () => {
  assert.equal(decides({ mode: "observe" }, { better: true }).learned, false);
  assert.equal(decides({ mode: "auto" }, null).learned, false);
  assert.equal(decides({ mode: "auto" }, { better: false }).learned, false);
  assert.equal(decides({ mode: "auto" }, { better: true }).learned, true);
  const file = join(scratch, "policy.json");
  assert.equal(readPolicy(file).mode, "observe");
  setPolicy({ mode: "off" }, file); setPolicy({ frozen: true }, file);
  assert.deepEqual([readPolicy(file).mode, readPolicy(file).frozen], ["off", true]);
  undoPolicy(file); assert.equal(readPolicy(file).frozen, false);
  assert.throws(() => setPolicy({ mode: "wild" }, file), /unknown learning mode/);
});

test("an evaluation keeps the film it judges out of what it learned from, and its cases repeat", async () => {
  const key = (cases) => cases.map((c) => `${c.scene} ${c.kind} ${c.tall} ${c.span.from}`);
  const cases = await makeCases("tap-02", { perShot: 1, seed: 5 });
  assert.ok(cases.length > 8); assert.deepEqual(key(await makeCases("tap-02", { perShot: 1, seed: 5 })), key(cases));
  const r = await evaluate(trials("camera.shift", 2, 2, { episode: "tap-02" }), { ids: ["tap-02"], perShot: 0 });
  assert.equal(r.folds[0].trials, 0, "its own trials are not used"); assert.equal(r.better, false, "nothing shown, nothing claimed");
});

test("two cases better out of two is luck; ten out of ten is not", () => {
  assert.equal(signTest(2, 0), 0.5); assert.equal(signTest(0, 0), 1); assert.equal(signTest(5, 5), 1);
  assert.ok(signTest(10, 0) < 0.01 && Math.abs(signTest(9, 1) - 0.021484375) < 1e-9);
});

// --- Runs side by side, resources -------------------------------------------------------------

test("two runs of the same check never share a folder, and only dead runs are cleaned up", () => {
  const a = workFolder("zz-premium", "tap-01-full"), b = workFolder("zz-premium", "tap-01-full");
  try {
    assert.notEqual(a, b);
    const dead = spawnSync(process.execPath, ["-e", ""]).pid, left = join(ROOT, "cache", "zz-premium", `old.${dead}.abcdef`), other = join(ROOT, "cache", "zz-premium", `busy.${process.ppid}.abcdef`);
    mkdirSync(left); mkdirSync(other);
    // Its process cannot be seen from here; only silence as well makes it abandoned.
    const long = new Date(Date.now() - 3600e3); utimesSync(left, long, long);
    const c = workFolder("zz-premium", "x");
    assert.ok(existsSync(a) && existsSync(b) && existsSync(c) && existsSync(other)); assert.ok(!existsSync(left));
  } finally {
    rmSync(join(ROOT, "cache", "zz-premium"), { recursive: true, force: true });
  }
});

test("short memory means fewer workers, never none", () => {
  assert.deepEqual([0.5, 3, 8, 64].map(workersFor), [1, 1, 4, 32]);
});

// --- Scenes made from scenes -------------------------------------------------------------------

test("a variant changes what it names and nothing else; `limits` holds every body to its design", () => {
  const jump = (ch, t) => ({ sy: 1.6, sx: 0.5 }), own = scene({ id: "p", duration: 2, set: yard, shots: [{ t: 0, x: 700, y: 600, zoom: 1.2 }], cast: [{ who: "pipo", x: 700, acts: [[0, 2, jump]] }] }), kept = own.vary({ limits: true });
  const [low, high] = own.actor("pipo", 1).ch.limits.squash;
  assert.ok(own.actor("pipo", 1).pose.sy > high); assert.ok(kept.actor("pipo", 1).pose.sy <= high && kept.actor("pipo", 1).pose.sx >= low);
  assert.deepEqual([kept.duration, kept.camera(1)], [own.duration, own.camera(1)]);
});

test("another place is another moment; in the same place an actor may not jump over the cut", async () => {
  const at = (set, x) => scene({ id: "p", duration: 1, set, motion: 3, shots: [{ t: 0, x: 960, y: 640, zoom: 1.1 }], cast: [{ who: "bruno", x }], props: {} });
  assert.deepEqual(await found(FULL, at(yard, 700), at(yard, 1200)), ["seam-actor"]);
  assert.deepEqual(await found(FULL, at(yard, 700), at(kitchen, 1200)), []);
});

test("one landing is spread over the frames after it instead of flattening the body at once", () => {
  return import("../src/assets/characters/act.js").then(({ jump }) => {
    const step = (soft) => { let most = 0; for (let f = 16; f < 24; f++) most = Math.max(most, Math.abs((jump((f + 1) / FPS, 0.1, 0.5, 60, soft).sy ?? 1) - (jump(f / FPS, 0.1, 0.5, 60, soft).sy ?? 1))); return most; };
    assert.ok(step(false) > 0.3); assert.ok(step(true) < 0.2, `${step(true)}`);
  });
});

test("the three episodes use depth: each has a walk in from the distance and one round something", async () => {
  for (const id of ["tap-01", "tap-02", "tap-03"]) {
    const episode = await loadEpisode(id, FPS, { endcard: false }); let paths = 0, passes = 0;
    for (const { scene: s } of episode.scenes) for (const { id: who, from, to } of s.actors) {
      const sizes = []; for (let t = from; t < to; t += 0.1) sizes.push(s.actor(who, t));
      const small = Math.min(...sizes.map((a) => a.k)), large = Math.max(...sizes.map((a) => a.k));
      if (large - small > 0.2) paths++;
      // Goes behind something of the scene and comes out again in front of its row.
      if (small < 0.93 && sizes.some((a) => a.y < 895) && sizes.at(-1).k > small + 0.05) passes++;
    }
    assert.ok(paths >= 2 && passes >= 1, `${id}: ${paths} paths, ${passes} passes`);
    for (const profile of ["full", "vertical"]) { const issues = await inspect(id, { profile }); assert.equal(weight(issues), 0, `${id} ${profile}: ${issues.filter((i) => i.severity !== "INFO").map((i) => i.category)}`); }
  }
});
