// T03 and T11: versions follow content, a verdict needs the right proof, and runs at the same
// time neither share nor destroy each other's files, however they end.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config, tools, workFolder } from "../../pipeline/env.mjs";
import { RUN_ID, abandoned, acquire, partialOf, runAlive, sweep, writeJson } from "../../pipeline/files.mjs";
import { evidence } from "../../pipeline/contracts.mjs";
import { verdict } from "../../pipeline/improve.mjs";
import { mix, soundLibrary, soundSources, RATE } from "../../pipeline/audio.mjs";
import { loadEpisode } from "../../pipeline/episode.mjs";
import { render, segmentJobs } from "../../pipeline/render.mjs";
import * as stable from "../../pipeline/learning/rollback.mjs";

const scratch = mkdtempSync(join(tmpdir(), "v4 máy ")), ID = "zz-v4", dir = join(ROOT, "episodes", ID), url = (path) => pathToFileURL(join(ROOT, path)).href;
const clean = () => { for (const d of [dir, join(ROOT, "cache", "segments", ID)]) rmSync(d, { recursive: true, force: true }); for (const f of existsSync(join(ROOT, "output")) ? readdirSync(join(ROOT, "output")) : []) if (f.startsWith(ID)) rmSync(join(ROOT, "output", f), { force: true }); };
clean();
after(() => { clean(); rmSync(scratch, { recursive: true, force: true }); });
const node = (code, options = {}) => spawn(process.execPath, ["--input-type=module", "-e", code], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], ...options });
const ended = (child) => new Promise((ok) => { let out = "", err = ""; child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (err += d)); child.on("close", (code, signal) => ok({ code, signal, out, err })); });

test("T03 another recording under the same name is another version of the sound, not of the picture", () => {
  const audio = join(scratch, "audio"), clip = join(audio, "recordings", "broom1.flac"), make = (hz) => { mkdirSync(join(audio, "recordings"), { recursive: true }); const r = spawnSync(tools().ffmpeg, ["-v", "error", "-y", "-f", "lavfi", "-i", `sine=f=${hz}:d=0.5:r=48000`, clip]); assert.equal(r.status, 0, String(r.stderr)); };
  writeFileSync(join(scratch, "x"), ""); make(440); writeFileSync(join(audio, "licenses.json"), JSON.stringify({ "recordings/broom1.flac": { source: "test tone", license: "own" } }));
  const scene = { duration: 1, recordings: [[0.2, "broom1.flac", { stem: "foley", dur: 0.4 }]] }, episode = { id: "x", fps: 30, frames: 30, size: config.profiles.full, scenes: [{ name: "s", scene, frames: 30, start: 0 }] };
  const sources = () => soundSources(episode, 30, { dir: audio }), hash = () => sources().map((f) => createHash("sha256").update(readFileSync(f)).digest("hex")).join(), sound = () => createHash("sha256").update(Buffer.from(mix(episode, 30, { library: soundLibrary(audio) })[0].buffer)).digest("hex");
  assert.deepEqual(sources(), [clip]);
  const [a, heard] = [hash(), sound()];
  make(660);
  assert.notEqual(hash(), a, "the version sees the new bytes"); assert.notEqual(sound(), heard, "and they are heard");
});

test("T03 the versions of a film: sound, picture and checks change on their own", async () => {
  const { versionsOf } = await import("../../pipeline/produce.mjs");
  cpSync(join(ROOT, "episodes", "ep001-qua-tao"), dir, { recursive: true });
  const first = await versionsOf(ID), manifest = join(dir, "episode.json"), data = JSON.parse(readFileSync(manifest, "utf8"));
  assert.deepEqual(await versionsOf(ID), first, "nothing changed, nothing to do");
  writeFileSync(manifest, JSON.stringify({ ...data, stems: { sfx: { gain: 0.5 } } }));
  const louder = await versionsOf(ID);
  assert.equal(louder.picture, first.picture, "a gain draws nothing again");
  assert.notEqual(louder.sound, first.sound); assert.notEqual(louder.film, first.film); assert.notEqual(louder.qa, first.qa);
  writeFileSync(manifest, JSON.stringify(data));
});

test("T03 only the promised formats, once each, of this candidate and this very file, are proof", () => {
  const ok = (profile, more = {}) => ({ profile, candidate: "c", passed: true, checks: [{ pass: true }], film: "f", rendered: "f", ...more }), dual = ["full", "vertical"];
  const status = (reports, more = {}) => verdict({ final: true, contract: dual, candidate: "c", reports, stopped: "rounds", changed: false, open: [], ...more }).status;
  assert.equal(status([ok("full"), ok("vertical")]), "COMPLETE");
  for (const [why, reports] of Object.entries({
    "a preview is not the vertical film": [ok("full"), ok("preview")], "one format twice": [ok("full"), ok("full")], "one too many": [ok("full"), ok("vertical"), ok("preview")],
    "no candidate": [ok("full"), ok("vertical", { candidate: undefined })], "two candidates": [ok("full"), ok("vertical", { candidate: "d" })],
    "a report of an earlier render": [ok("full"), ok("vertical", { film: "old" })], "no film named": [ok("full"), ok("vertical", { film: undefined, rendered: undefined })],
    "no checks": [ok("full"), ok("vertical", { checks: [] })], "passed in name only": [ok("full"), ok("vertical", { checks: [{ pass: false }] })], "no format named": [ok("full"), ok(undefined)],
  })) assert.equal(status(reports), "FAILED", why);
  assert.equal(status([]), "INCOMPLETE"); assert.equal(status([ok("full")]), "INCOMPLETE");
  assert.equal(status([ok("full")], { changed: true }), "ROLLED_BACK"); assert.equal(status([ok("full"), ok("vertical")], { stopped: "time" }), "TIMEOUT");
  assert.equal(verdict({ final: true, contract: ["full"], candidate: "c", reports: [ok("full")], stopped: "rounds", changed: false, open: [] }).status, "COMPLETE", "a landscape job promises one");
  assert.throws(() => evidence([], [], "c")); assert.throws(() => evidence(["full", "full"], [], "c"));
});

test("T11 a run is gone only when its process is, and a reused number is somebody else", () => {
  const folder = join(scratch, "runs"), put = (id, card, age = 0) => { mkdirSync(folder, { recursive: true }); const f = join(folder, `${id}.json`), at = new Date(Date.now() - age); writeFileSync(f, JSON.stringify(card)); utimesSync(f, at, at); return id; };
  partialOf(join(scratch, "a.txt"));
  const own = JSON.parse(readFileSync(join(ROOT, "cache", "runs", `${RUN_ID}.json`), "utf8")), alive = (id) => runAlive(id, { folder });
  assert.equal(alive(RUN_ID), true); assert.equal(alive("rffffffffffff"), false, "never signed in");
  assert.equal(alive(put("raaaaaaaaaaa1", own)), true);
  if (own.start !== null) assert.equal(alive(put("raaaaaaaaaaa2", { ...own, start: "1" })), false, "same number, other process");
  assert.equal(alive(put("raaaaaaaaaaa3", { ...own, space: "pid:[other]", pid: 1 })), true, "another container, just heard of");
  assert.equal(alive(put("raaaaaaaaaaa4", { ...own, space: "pid:[other]", pid: 1 }, 3600e3)), false, "another container, silent for an hour");
});

test("T11 five processes writing one JSON file and one folder leave whole files and nothing else", async () => {
  const file = join(scratch, "shared.json");
  const runs = await Promise.all(Array.from({ length: 5 }, (_, n) => ended(node(`import { writeJson } from ${JSON.stringify(url("pipeline/files.mjs"))}; import { workFolder } from ${JSON.stringify(url("pipeline/env.mjs"))}; import { existsSync, writeFileSync, rmSync } from "node:fs";
    for (let i = 0; i < 40; i++) { writeJson(${JSON.stringify(file)}, { by: ${n}, fill: "x".repeat(20000) }); const d = workFolder("zz-v4", "same"); writeFileSync(d + "/ref-1.png", "${n}"); if (!existsSync(d + "/ref-1.png")) throw new Error("lost"); rmSync(d, { recursive: true }); }`))));
  for (const r of runs) assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).fill.length, 20000);
  assert.deepEqual(readdirSync(scratch).filter((f) => f.includes("partial")), []);
  rmSync(join(ROOT, "cache", "zz-v4"), { recursive: true, force: true });
});

test("T11 a lock has one holder at a time, also right after its holder was killed (three times)", async () => {
  const folder = join(scratch, "locks"), log = join(scratch, "held.txt");
  for (let round = 0; round < 3; round++) {
    const child = node(`import { acquire } from ${JSON.stringify(url("pipeline/files.mjs"))}; acquire("film", { folder: ${JSON.stringify(folder)} }); console.log("held"); setInterval(() => {}, 1000);`);
    await new Promise((ok) => child.stdout.once("data", ok));
    assert.throws(() => acquire("film", { folder }), { code: "RESOURCE_LOCKED" });
    const gone = new Promise((ok) => child.once("exit", ok)); child.kill("SIGKILL"); await gone;
    writeFileSync(log, "");
    const runs = await Promise.all(Array.from({ length: 6 }, () => ended(node(`import { acquireWhenFree } from ${JSON.stringify(url("pipeline/files.mjs"))}; import { appendFileSync } from "node:fs";
      const free = await acquireWhenFree("film", { folder: ${JSON.stringify(folder)}, seconds: 30 }); appendFileSync(${JSON.stringify(log)}, "+"); await new Promise((ok) => setTimeout(ok, 40)); appendFileSync(${JSON.stringify(log)}, "-"); free();`))));
    for (const r of runs) assert.equal(r.code, 0, r.err);
    assert.equal(readFileSync(log, "utf8"), "+-".repeat(6), "never two at once");
  }
});

test("T11 what a killed run left is swept, what a living one uses is not", async () => {
  const folder = join(scratch, "sweep"); mkdirSync(folder);
  const child = node(`import { partialOf } from ${JSON.stringify(url("pipeline/files.mjs"))}; import { writeFileSync } from "node:fs"; writeFileSync(partialOf(${JSON.stringify(join(folder, "film.mp4"))}), "x"); console.log("ready"); setInterval(() => {}, 1000);`);
  await new Promise((ok) => child.stdout.once("data", ok));
  writeFileSync(join(folder, "film.mp4"), "good");
  assert.equal(sweep(folder), 0); assert.equal(readdirSync(folder).length, 2);
  const gone = new Promise((ok) => child.once("exit", ok)); child.kill("SIGKILL"); await gone;
  assert.equal(sweep(folder), 1); assert.deepEqual(readdirSync(folder), ["film.mp4"]);
});

test("T11 recovery gives back a good film, but never one that was removed on purpose", () => {
  const place = { stable: join(scratch, "stable"), output: join(scratch, "output"), episodes: join(scratch, "episodes"), failed: join(scratch, "failed") }, film = join(place.output, "X.mp4"), sha = (s) => createHash("sha256").update(s).digest("hex");
  const put = (text) => { mkdirSync(place.output, { recursive: true }); mkdirSync(join(place.episodes, "x"), { recursive: true }); rmSync(film, { force: true }); writeFileSync(film, text); };
  put("old"); stable.begin("x", ["X"], place); rmSync(film);
  assert.deepEqual(stable.restore("x", place, new Set([sha("old")])), []); assert.ok(!existsSync(film));
  put("good"); stable.begin("x", ["X"], place, "x--outer"); stable.begin("x", ["X"], place); rmSync(film); writeFileSync(film, "bad"); stable.commit("x", place);
  assert.deepEqual(stable.restore("x--outer", place, new Set()), ["X.mp4"], "the larger attempt takes back what the smaller one kept");
  assert.equal(readFileSync(film, "utf8"), "good");
});

test("T11 two processes render one film at the same time: both succeed and the film is whole", async () => {
  writeFileSync(join(dir, "scenes", "tone.js"), `export default { duration: 2, light: false, sfx: [[0.5, "pop"]], draw({ c }, t) { c.fillStyle = "#88a"; c.fillRect(0, 0, 1920, 1080); c.fillStyle = "#fff"; c.fillRect(200 + t * 300, 400, 200, 200); } };\n`);
  writeFileSync(join(dir, "episode.json"), JSON.stringify({ scenes: ["tone"] }));
  const runs = await Promise.all([1, 2].map(() => ended(spawn(process.execPath, [join(ROOT, "pipeline", "cli.mjs"), "preview", ID, "--workers", "1"], { cwd: ROOT }))));
  for (const r of runs) assert.equal(r.code, 0, r.err);
  assert.ok(!readdirSync(join(ROOT, "output")).some((f) => f.startsWith(ID) && f.includes("partial")));
  const probe = JSON.parse(spawnSync(tools().ffprobe, ["-v", "error", "-count_frames", "-show_streams", "-of", "json", join(ROOT, "output", `${ID}-preview.mp4`)], { encoding: "utf8" }).stdout);
  assert.equal(Number(probe.streams.find((s) => s.codec_type === "video").nb_read_frames), 60);
  const again = await render(await loadEpisode(ID, 30, { profile: "preview" }), { profile: "preview", log: () => {} });
  assert.equal(again.rendered, 0, "and its segment is a sound cache entry");
});
