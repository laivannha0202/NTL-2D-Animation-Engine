// 2.5D films: sound placed by the camera of each format, checks that find what is wrong on
// purpose, pictures that do not depend on the order they are drawn in, and a cache that notices.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { ROOT, config } from "../pipeline/env.mjs";
import { STEMS, cueSheet, heardAt, mix, widened } from "../pipeline/audio.mjs";
import { cueLedger, inspect } from "../pipeline/check.mjs";
import { unheardCues } from "../pipeline/qa.mjs";
import { STATUS, verdict } from "../pipeline/improve.mjs";
import { loadEpisode, outputName } from "../pipeline/episode.mjs";
import { segmentJobs } from "../pipeline/render.mjs";
import { openRenderer } from "../pipeline/chrome.mjs";
import { scene } from "../src/story/director.js";
import { recorder } from "../src/story/recorded.js";
import { yard } from "../src/assets/environments/sets.js";

const FPS = 30, FULL = config.profiles.full, TALL = config.profiles.vertical;
const film = (size, ...scenes) => { let start = 0; return { id: "film", fps: FPS, size, scenes: scenes.map((s, i) => { const frames = Math.round(s.duration * FPS), entry = { name: `s${i}`, scene: s, frames, start }; start += frames; return entry; }), frames: scenes.reduce((n, s) => n + Math.round(s.duration * FPS), 0) }; };
const found = async (size, ...scenes) => (await inspect("film", { profile: size === TALL ? "vertical" : "full", episode: film(size, ...scenes) })).filter((i) => i.severity !== "INFO").map((i) => i.category);
const FLOOR = 880, box = { box: [60, 70], weight: 0.4, material: "wood", surface: FLOOR, hull: [[-30, 0], [30, 0]] };
const shots = [{ t: 0, x: 960, y: 640, zoom: 1.2, see: ["bruno"], v: { x: 960, w: 1000 } }];
const stage = (extra = {}) => scene({ id: "p", duration: 4, set: yard, motion: 3, shots, cast: [{ who: "bruno", x: 960, yaw: 0.5 }], ...extra });

test("a sound is heard on the side its format shows it, not on the side of the other", () => {
  // At 960: right of the wide camera, left of the tall one.
  const s = { duration: 2, sfx: [[1, "n_thud", { x: 960 }]], camera: () => ({ x: 650, y: 540, zoom: 1.5 }), vertical: () => ({ x: 1130, w: 600 }) };
  const [wide] = cueSheet(film(FULL, s), FPS), [tall] = cueSheet(film(TALL, s), FPS);
  assert.ok(wide.pan > 0.15, `${wide.pan}`); assert.ok(tall.pan < -0.15, `${tall.pan}`);
  assert.equal(tall.sample, wide.sample);
});

test("a sound in the middle of the tall picture is not lost because the wide camera looks away", () => {
  const s = { duration: 2, sfx: [[1, "n_thud", { x: 1500 }]], camera: () => ({ x: 400, y: 540, zoom: 1.5 }), vertical: () => ({ x: 1500, w: 600 }) };
  const [wide] = cueSheet(film(FULL, s), FPS), [tall] = cueSheet(film(TALL, s), FPS);
  assert.equal(tall.pan, 0); assert.equal(tall.gain, 1);
  assert.ok(wide.gain > 0.2 && wide.gain < 0.8, "off screen it is softer, never gone");
});

test("directed scenes keep every step and contact; recordings take the side of the format too", () => {
  const s = scene({ id: "s01", duration: 4, set: yard, motion: 3, shots: [{ t: 0, x: 400, y: 640, zoom: 1.6, v: { x: 1500, w: 600 } }], cast: [{ who: "bruno", x: [[0, 1300], [0.5, 1300], [3, 1650]] }] });
  assert.ok(s.sfx.some(([, sound]) => sound === "n_step"));
  assert.ok(s.sfx.every(([, , o]) => o.pan === undefined && o.x > 0));
  const rec = recorder({ folder: "tap-02", takes: { step: 6 }, trim: {}, real: { n_step: ["step", 1] }, beds: {}, seconds: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`step${n}`, 0.27])) })(s, []);
  const wide = cueSheet(film(FULL, rec), FPS).filter((c) => c.file), tall = cueSheet(film(TALL, rec), FPS).filter((c) => c.file);
  assert.ok(wide.length > 3 && wide.length === tall.length);
  assert.ok(wide.every((c) => c.file.endsWith("-r.flac")) && tall.some((c) => !c.file.endsWith("-r.flac")));
});

test("depth and tuning reach the ear; two channels of widened music fold back to one", () => {
  const entry = { scene: { camera: () => ({ x: 960, y: 540, zoom: 1 }) } }, near = heardAt(entry, 0, { x: 960 }), far = heardAt(entry, 0, { x: 960, k: 0.5 });
  assert.equal(near.near, 1); assert.ok(far.near < 0.7 && far.near > 0.4);
  const moved = heardAt({ ...entry, extra: { tuning: [{ from: 0, to: 9, portrait: false, dx: 90 }] } }, 0, { x: 960 });
  assert.ok(moved.pan < 0);
  const mono = Float32Array.from({ length: 4800 }, (_, i) => Math.sin(i * 0.05)), [l, r] = widened(mono);
  assert.ok(l.some((v, i) => Math.abs(v - r[i]) > 0.1));
  for (let i = 0; i < mono.length; i++) assert.ok(Math.abs((l[i] + r[i]) / 2 - mono[i]) < 1e-6);
});

test("the cue ledger finds a sound that is missing, doubled, or silent on its stem", () => {
  const good = film(FULL, stage({ sfx: [[1, "n_pop"], [2, "n_chime"]] })), cues = cueSheet(good, FPS);
  assert.deepEqual(cueLedger(good, FPS, cues).problems, []);
  assert.match(cueLedger(good, FPS, cues.slice(1)).problems[0], /^missing/);
  assert.match(cueLedger(good, FPS, [...cues, cues[0]]).problems[0], /^undeclared/);
  const { stems } = mix(good, FPS);
  assert.deepEqual(unheardCues(stems, cues), []);
  const mute = Object.fromEntries(STEMS.map((name) => [name, stems[name].map((side) => (name === "sfx" ? new Float32Array(side.length) : side))]));
  assert.equal(unheardCues(mute, cues).length, cues.filter((c) => c.stem === "sfx").length);
});

test("checks measure the tall picture where the tall picture is drawn", async () => {
  // The actor stands elsewhere in the tall format; the prop it holds goes with it.
  const s = stage({ cast: [{ who: "bruno", x: 700, yaw: 0.5, portrait: { dx: 300 } }], shots: [{ t: 0, x: 760, y: 640, zoom: 1.3, v: { x: 1030, w: 640 } }], props: { cup: { ...box, box: [30, 30], surface: undefined, hull: undefined, grips: [[0, 0], [0, 0]], path: [{ t: 0, by: "bruno", hands: [1] }], hits: [{ t: 2, sound: "n_tick" }] } } });
  assert.ok(Math.abs(s.props[0].at(2, true).x - s.props[0].at(2).x - 300) < 1e-6);
  assert.deepEqual(await found(TALL, s), []);
  assert.deepEqual(await found(FULL, s), []);
});

test("made wrong on purpose, each fault is found", async () => {
  const none = await found(FULL, stage());
  assert.deepEqual(none, []);
  const crate = (at, more) => ({ ...box, path: [{ t: 0, at }], ...more });
  assert.deepEqual(await found(FULL, stage({ props: { a: crate([700, FLOOR, 0], { solid: true }), b: crate([725, FLOOR, 0], { solid: true }) } })), ["prop-collision"]);
  assert.deepEqual(await found(FULL, stage({ props: { a: crate([700, FLOOR, 0], { solid: true, z: 850 }), b: crate([725, FLOOR, 0], { solid: true, z: 930 }) } })), [], "one row behind the other is no collision");
  const jug = (level, x) => crate([x, FLOOR, 0], { level, capacity: 1 }), ramp = (t) => Math.min(0.9, Math.max(0, (t - 1) * 0.9));
  assert.deepEqual(await found(FULL, stage({ props: { jug: jug(() => 1, 600), cup: jug(ramp, 760) } })), ["liquid-source"]);
  assert.deepEqual(await found(FULL, stage({ props: { jug: jug((t) => 1 - ramp(t), 600), cup: jug(ramp, 760) } })), []);
  assert.deepEqual(await found(FULL, stage({ cast: [{ who: "bruno", x: 960, z: 880 }, { who: "bruno", id: "wall", x: 965, z: 900, scale: 1.05 }] })), ["face-hidden"]);
  assert.deepEqual(await found(FULL, stage({ cast: [{ who: "bruno", x: 960, depth: [[0, 0], [1.98, 0], [2, 900, "linear"]] }] })).then((l) => l.includes("depth-jump")), true);
  assert.deepEqual(await found(FULL, stage({ shots: [{ t: 0, x: -900, y: 640, zoom: 1 }] })), ["background-gap"]);
  const shaky = stage(); shaky.camera = (t) => ({ x: 960 + 4 * Math.sin(t * 70), y: 640, zoom: 1.2 });
  assert.deepEqual(await found(FULL, shaky), ["camera-jitter"]);
  // Rising with no floor named, a shadow would fly along; named, all is well.
  const up = { who: "bruno", gait: "none", support: "falling", x: 960, y: [[0, 880], [1, 640], [2, 880]] };
  assert.deepEqual(await found(FULL, stage({ cast: [up] })), ["shadow-surface"]);
  assert.deepEqual(await found(FULL, stage({ cast: [{ ...up, ground: 880 }] })), []);
});

test("sleeping feet are not planted feet, and a real slide is still found", async () => {
  const drift = [[0, 700], [3, 1100]], asleep = { who: "bruno", gait: "none", support: "sleeping", x: drift };
  assert.ok(!(await found(FULL, stage({ cast: [asleep], shots: [{ ...shots[0], see: [] }] }))).includes("foot-slide"));
  const slider = stage({ cast: [{ who: "bruno", x: 960 }] }), actor = slider.actor;
  slider.actor = (id, t) => { const s = actor(id, t); return { ...s, x: s.x + 40 * t }; };
  assert.ok((await found(FULL, slider)).includes("foot-slide"));
  assert.throws(() => stage({ cast: [{ who: "bruno", x: 960, support: "floating" }] }).actor("bruno", 1), /unknown support/);
});

test("improve calls nothing finished that was not rendered and checked in both formats", () => {
  const report = (profile, pass) => ({ passed: pass, checks: [{ pass }], profile, candidate: "c", film: "f", rendered: "f" }), ok = report("full", true), tall = report("vertical", true), bad = report("vertical", false);
  const of = (o) => (({ status, keep }) => ({ status, keep }))(verdict({ final: true, contract: ["full", "vertical"], candidate: "c", reports: [ok, tall], stopped: "nothing left to improve", changed: false, open: [], ...o }));
  assert.deepEqual(of({}), { status: "COMPLETE", keep: false });
  assert.deepEqual(of({ changed: true }), { status: "COMPLETE", keep: true });
  assert.deepEqual(of({ open: [{ severity: "MEDIUM" }] }).status, "NEEDS_REVIEW");
  assert.deepEqual(of({ reports: [ok], stopped: "time" }), { status: "TIMEOUT", keep: false });
  assert.deepEqual(of({ reports: [ok], stopped: "time", changed: true }), { status: "ROLLED_BACK", keep: false });
  assert.deepEqual(of({ reports: [ok, bad] }).status, "FAILED");
  assert.deepEqual(of({ reports: [ok, bad], changed: true }), { status: "ROLLED_BACK", keep: false });
  assert.deepEqual(of({ final: false, contract: ["full"], reports: [ok], changed: true }), { status: "INCOMPLETE", keep: false });
  assert.equal(STATUS.length, 6);
});

const ID = "zz-depth", dir = join(ROOT, "episodes", ID), clean = () => rmSync(dir, { recursive: true, force: true });
after(clean);
const head = `import { scene } from "../../../src/story/director.js";\nimport { house } from "../../../src/assets/environments/sets.js";\n`;
const body = (x, more = "") => `${head}export default scene({ id: "a", duration: 1, set: house, look: "indoorDaylight", motion: 3, ${more} cast: [{ who: "koko", x: ${x}, depth: [[0, 300], [1, 200]] }], shots: [{ t: 0, x: 1000, y: 640, zoom: 1.4, to: { x: 1150 } }] });\n`;
const write = (first, second) => {
  cpSync(join(ROOT, "episodes", "comedy-after"), dir, { recursive: true });
  writeFileSync(join(dir, "scenes", "a.js"), first); writeFileSync(join(dir, "scenes", "b.js"), second);
  writeFileSync(join(dir, "episode.json"), JSON.stringify({ title: "t", render: "2.5d", scenes: ["a", "b"] }));
};

test("a dissolve gets the picture before it however it is written, and the cache notices every setting", async () => {
  clean();
  write(body(900), body(1100, `transitionIn: { type: "dissolve", duration: 0.45 },`));
  writeFileSync(join(dir, "tuning.json"), JSON.stringify({ scenes: { a: { camera: [{ from: 0, to: 9, portrait: false, dx: 20 }] } } }));
  const load = (o) => loadEpisode(ID, FPS, o), episode = await load(), keys = (e) => segmentJobs(e, "full", "libx264", FPS).map((j) => j.file);
  assert.equal(episode.scenes[1].extra.previous, episode.scenes[0].path);
  assert.equal(episode.scenes[1].extra.previousTuning[0].dx, 20, "with the corrections it was drawn with");
  const base = keys(episode), flat = keys(await load({ mode: "2d" })), high = keys(await load({ quality: "high" }));
  assert.equal(new Set([...base, ...flat, ...high]).size, 6, "2D, balanced and high never share a segment");
  assert.notEqual(outputName(episode, "full"), outputName(await load({ mode: "2d" }), "full"));
  // A change in the first scene reaches the second, which starts from its last picture.
  writeFileSync(join(dir, "scenes", "a.js"), body(905));
  assert.ok(keys(await load()).every((k, i) => k !== base[i]));
  writeFileSync(join(dir, "tuning.json"), JSON.stringify({ scenes: { a: { camera: [{ from: 0, to: 9, portrait: false, dx: 30 }] } } }));
  writeFileSync(join(dir, "scenes", "a.js"), body(900));
  assert.ok(keys(await load()).every((k, i) => k !== base[i]));
});

test("a frame is the same alone, in any order and after other films; nothing shows between layers", async () => {
  clean();
  write(body(900), body(1100, `transitionIn: { type: "dissolve", duration: 0.45 },`));
  const render = (await loadEpisode(ID, FPS)).render, file = join(dir, "scenes", "b.js"), extra = { render, previous: join(dir, "scenes", "a.js") };
  const hash = (png) => createHash("sha256").update(png).digest("hex"), order = [0, 7, 14, 21, 29], one = await openRenderer(), two = await openRenderer();
  try {
    await one.load(file, 640, 360, FPS, extra); await two.load(file, 640, 360, FPS, extra);
    const forward = new Map(); for (const i of order) forward.set(i, hash(await one.frame(i)));
    for (const i of [21, 0, 29, 7, 21, 14]) assert.equal(hash(await two.frame(i)), forward.get(i), `frame ${i}`);
    await two.load(join(dir, "scenes", "demo.js"), 1080, 1920, FPS, { render }); await two.frame(40);
    await two.load(file, 640, 360, FPS, extra);
    assert.equal(hash(await two.frame(14)), forward.get(14), "after another film and size");
    assert.equal(await one.gaps(15), 0);
    // A camera past the edge of the set leaves the picture bare there.
    writeFileSync(join(dir, "scenes", "gap.js"), body(900).replace("x: 1000, y: 640, zoom: 1.4, to: { x: 1150 }", "x: -2600, y: 640, zoom: 1").replaceAll("house", "kitchen"));
    await one.load(join(dir, "scenes", "gap.js"), 640, 360, FPS, { render });
    assert.ok((await one.gaps(5)) > 0.05);
    // The two modes show the same performance, painted differently.
    await one.load(file, 640, 360, FPS, {}); const flat = hash(await one.frame(20));
    await one.load(file, 640, 360, FPS, { render }); assert.notEqual(hash(await one.frame(20)), flat);
  } finally {
    await Promise.all([one.close(), two.close()]);
  }
});

test("only a declared guide is excused from continuity; a prop without a drawing is not", async () => {
  const at = (x, more) => stage({ props: { a: { ...box, path: [{ t: 0, at: [x, FLOOR, 0] }], ...more } } });
  assert.deepEqual(await found(FULL, at(700), at(1150)), ["seam-position"]);
  assert.deepEqual(await found(FULL, at(700, { guide: true }), at(1150, { guide: true })), []);
});

test("somebody sitting or flying is in front of the furniture; only distance puts them behind it", async () => {
  // A stand-in for the sofa, and actors that note when they are drawn.
  const drawn = [], canvas = new Proxy({}, { get: (_, key) => (key === "canvas" ? { width: 10, height: 10 } : () => ({ addColorStop() {} })), set: () => true });
  const set = { id: "s", bounds: [-1e4, 1e4], back: (g) => g.pieces?.push({ id: "sofa", z: 850, paint: () => drawn.push("sofa") }), front() {} };
  const crate = (path) => ({ crate: { ...box, path, draw: () => drawn.push("crate") } });
  const order = (props) => {
    drawn.length = 0;
    scene({ id: "o", duration: 2, set, motion: 3, shots, cast: [], props }).draw({ c: canvas, deep: { mask: 0.25 }, cam: { scale: 1 }, soft(_, paint) { paint(this); } }, 1);
    return [...drawn];
  };
  assert.deepEqual(order(crate([{ t: 0, at: [900, 600, 0] }])), ["sofa", "crate"], "in the air, in front");
  assert.deepEqual(order(crate([{ t: 0, ground: [900, 600, 0] }])), ["crate", "sofa"], "far away, behind");
});
