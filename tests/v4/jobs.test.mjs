// T11, T16, T22, T23: a job remembers what is done, does again only what changed, survives being
// killed, cancelled and started twice; one clock for the whole film; topics are data.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../../pipeline/env.mjs";
import { cleanTopic, createJob, listJobs, openJob } from "../../pipeline/orchestrator/jobs.mjs";
import { keyOf, runSteps } from "../../pipeline/orchestrator/dag.mjs";
import { applyCorrections, buildTimeline } from "../../pipeline/timeline.mjs";
import { profileIds, readProfile } from "../../pipeline/profiles.mjs";
import { validate } from "../../pipeline/schemas/validate.mjs";

const folder = mkdtempSync(join(tmpdir(), "v4 việc ")), url = (p) => JSON.stringify(pathToFileURL(join(ROOT, p)).href);
after(() => rmSync(folder, { recursive: true, force: true }));
const job = () => createJob({ topic: "Thử “dấu” & khoảng trắng", kind: "technical_fixture", profile: "world-explainer-vi" }, { folder });
const once = { retries: 0 };

// A small film in miniature: text → voice for each line, picture, gain, mix, check.
const film = (state, seen = []) => [
  { name: "script", uses: { text: state.text }, run: async () => { seen.push("script"); return { data: state.text }; } },
  { name: "voice", needs: { script: (x) => x }, run: async ({ inputs, dir }) => { seen.push("voice"); const file = join(dir, "a.wav"); writeFileSync(file, inputs.script); return { data: inputs.script.length, files: [file] }; } },
  { name: "picture", needs: { script: (x) => x.length }, uses: { image: state.image }, run: async () => { seen.push("picture"); return { data: state.image }; } },
  { name: "film", needs: { voice: (x) => x, picture: (x) => x }, uses: { gain: state.gain }, run: async () => { seen.push("film"); return { data: `${state.gain} ${state.image}` }; } },
  { name: "check", needs: { film: (x) => x }, uses: { limit: state.limit }, run: async () => { seen.push("check"); return { data: "ok" }; } },
];

test("T22 only what depends on a change is made again", async () => {
  const j = job(), state = { text: "một hai", image: "a", gain: 1, limit: 5 }, go = async (change = {}) => { Object.assign(state, change); const seen = []; const r = await runSteps(j, film(state, seen), once); assert.deepEqual(r.ran.sort(), [...seen].sort()); return seen.sort(); };
  assert.deepEqual(await go(), ["check", "film", "picture", "script", "voice"]);
  assert.deepEqual(await go(), [], "nothing changed");
  assert.deepEqual(await go({ gain: 0.5 }), ["check", "film"], "a gain makes no voice and no picture");
  assert.deepEqual(await go({ image: "b" }), ["check", "film", "picture"], "a picture makes no voice");
  assert.deepEqual(await go({ limit: 6 }), ["check"], "a new threshold judges again");
  assert.deepEqual(await go({ text: "một ha!" }), ["script", "voice"], "same length: the picture and what follows do not care");
  writeFileSync(join(j.dir, "voice", "a.wav"), "damaged");
  assert.deepEqual(await go(), ["voice"], "a damaged file is not a checkpoint");
  assert.equal(j.status().steps.voice.status, "VERIFIED"); assert.equal(j.status().steps.check.status, "CACHED");
  for (const key of ["inputHash", "outputHash", "version", "startedAt", "endedAt", "dependsOn", "outputs", "retries"]) assert.ok(key in j.status().steps.voice, key);
});

test("T11 a passing fault is tried again, a final one is not, and the state says which", async () => {
  let tries = 0;
  const flaky = job(), r = await runSteps(flaky, [{ name: "a", run: async () => { if (++tries < 3) throw new Error("mạng chập chờn"); return { data: 1 }; } }], { retries: 2 });
  assert.equal(r.data.a, 1); assert.equal(flaky.status().steps.a.retries, 2);
  for (const [code, state] of [["NEEDS_RESEARCH", "NEEDS_RESEARCH"], ["OMP_QUOTA", "BLOCKED"], ["MODEL_MISSING", "BLOCKED"], ["CHECK_FAILED", "FAILED"], ["NEEDS_REVIEW", "NEEDS_REVIEW"]]) {
    const j = job(); let n = 0;
    await assert.rejects(runSteps(j, [{ name: "a", retries: code === "NEEDS_REVIEW" ? 0 : 3, run: async () => { n++; throw Object.assign(new Error("x"), { code }); } }], {}));
    assert.equal(n, 1, code); assert.equal(j.status().state, state); assert.equal(j.status().stoppedAt, "a");
  }
  const slow = job();
  await assert.rejects(runSteps(slow, [{ name: "a", minutes: 0.003, run: () => new Promise((ok) => setTimeout(ok, 5000).unref()) }], once), { code: "TIMEOUT" });
  assert.equal(slow.status().state, "FAILED");
});

test("T11 cancelling stops the work, keeps what is done, and the next run goes on from there", async () => {
  const j = job(), seen = [], steps = (long) => [{ name: "first", run: async () => { seen.push("first"); return { data: 1 }; } }, { name: "long", needs: { first: (x) => x }, run: ({ signal }) => (long ? new Promise((_, no) => signal.addEventListener("abort", () => { seen.push("told"); no(signal.reason); })) : Promise.resolve({ data: 2 })) }];
  setTimeout(() => openJob(j.jobId, { folder }).cancel(), 300);
  await assert.rejects(runSteps(j, steps(true), { retries: 3, poll: 50 }), { code: "CANCELLED" });
  assert.equal(j.status().state, "CANCELLED"); assert.deepEqual(seen, ["first", "told"]);
  const r = await runSteps(j, steps(false), once);
  assert.deepEqual(r.reused, ["first"]); assert.deepEqual(r.ran, ["long"]);
});

test("T11 killed half way three times, a job loses nothing that was finished", async () => {
  const j = job(), code = `import { openJob } from ${url("pipeline/orchestrator/jobs.mjs")}; import { runSteps } from ${url("pipeline/orchestrator/dag.mjs")}; import { appendFileSync } from "node:fs";
    const j = openJob(${JSON.stringify(j.jobId)}, { folder: ${JSON.stringify(folder)} }), mark = (n) => appendFileSync(${JSON.stringify(join(folder, "marks"))}, n);
    await runSteps(j, [1, 2, 3, 4].map((n) => ({ name: "s" + n, needs: n > 1 ? { ["s" + (n - 1)]: (x) => x } : {}, run: async () => { mark(String(n)); await new Promise((ok) => setTimeout(ok, n === 4 ? 600 : 120)); console.log("in" + n); return { data: n }; } })), { retries: 0 }); console.log("done");`;
  let out = "";
  for (let round = 0; round < 3; round++) {
    const child = spawn(process.execPath, ["--input-type=module", "-e", code], { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"] });
    // Dead the moment one more step has finished.
    await new Promise((ok) => child.stdout.on("data", (d) => { out += d; if (out.includes(`in${round + 1}`)) setTimeout(ok, 40); }));
    const gone = new Promise((ok) => child.once("exit", ok)); child.kill("SIGKILL"); await gone;
  }
  const last = spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: ROOT, encoding: "utf8" });
  assert.match(last.stdout, /done/, last.stderr);
  const marks = readFileSync(join(folder, "marks"), "utf8");
  for (const n of "123") assert.ok(marks.split(n).length - 1 <= 2, `step ${n} ran at most once more: ${marks}`);
});

test("T11 a job runs in one process at a time", async () => {
  const j = job();
  let release;
  const first = runSteps(j, [{ name: "a", run: () => new Promise((ok) => (release = () => ok({ data: 1 }))) }], once);
  await new Promise((ok) => setTimeout(ok, 30));
  await assert.rejects(runSteps(openJob(j.jobId, { folder }), [{ name: "a", run: async () => ({ data: 1 }) }], once), { code: "RESOURCE_LOCKED" });
  assert.equal(j.status().state, "RUNNING", "the refused run does not touch the state of the other");
  release(); await first;
});

test("T16 the topic stays a topic: names of folders are ours, odd characters survive as text", () => {
  for (const topic of ["Vì sao Singapore giàu có?", "$(touch /tmp/x); rm -rf ~ `id` && echo \"a\" 'b' %PATH% ^& | > <", "../../../etc/passwd", "Điều gì   xảy ra\nnếu Internet ngừng?", "ẤẦẨẪẬ ắằẳẵặ 🌏"]) {
    const j = createJob({ topic, kind: "production", profile: "world-explainer-vi" }, { folder });
    assert.match(j.jobId, /^\d{8}-\d{6}-[0-9a-f]{6}$/); assert.equal(j.manifest.topic, cleanTopic(topic));
  }
  assert.equal(cleanTopic(" a\u0000\u001b[2J\u202eb  c\n"), "a [2J b c"); assert.equal(cleanTopic("e\u0302\u0301"), "ế");
  assert.throws(() => cleanTopic(" \n")); assert.throws(() => cleanTopic("a".repeat(301))); assert.throws(() => openJob("../x", { folder }));
  assert.ok(listJobs({ folder }).length > 5);
});

test("T16 locked, a real topic ends before anything is searched or written, by argument, pipe and prompt", () => {
  const jobs = join(ROOT, "workspace", "jobs"), before = existsSync(jobs) ? readdirSync(jobs).length : 0, run = (args, input) => spawnSync(process.execPath, [join(ROOT, "pipeline", "thegioi.mjs"), ...args], { cwd: ROOT, encoding: "utf8", input });
  for (const r of [run(["Vì sao Singapore trở thành quốc gia giàu có?"]), run(["--topic-stdin"], "Vì sao?"), run([], "Vì sao?\n")]) { assert.equal(r.status, 3, r.stderr); assert.match(r.stderr, /KHÓA SẢN XUẤT/); assert.ok(r.stderr.length < 400); }
  assert.equal(existsSync(jobs) ? readdirSync(jobs).length : 0, before, "no job was made");
  const child = spawnSync(process.execPath, [join(ROOT, "pipeline", "thegioi.mjs"), "test"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, NTL_OMP_CHILD: "1" } });
  assert.equal(child.status, 1); assert.match(child.stderr, /không chạy lồng/);
});

test("T15 each profile is whole and its own; only the knowledge one speaks, with one narrator", () => {
  assert.deepEqual(profileIds(), ["legacy-2.5d", "legacy-2d", "premium-2.5d-v4", "world-explainer-vi"]);
  const before = profileIds().map((id) => keyOf(readProfile(id))), world = readProfile("world-explainer-vi");
  assert.equal(world.narratorId, "narrator-vi-v1"); assert.equal(world.speech.lipSync, false);
  for (const id of profileIds().filter((x) => x !== world.id)) { const p = readProfile(id); assert.equal(p.narratorId, null); assert.equal(p.speech.narration, false); assert.equal(p.audio, undefined); assert.equal(p.contract, "dual"); }
  assert.throws(() => { world.speech.narration = false; }, TypeError);
  assert.deepEqual(profileIds().map((id) => keyOf(readProfile(id))), before, "using one leaves no trace in another");
  assert.throws(() => readProfile("../production"), /không có profile/);
});

// --- T23: a long film's clock, in memory only -------------------------------------------------

test("T23 ten minutes of uneven sentences end exactly where their samples say", () => {
  const lines = [], clips = [], words = new Map(), shots = [];
  let spoken = 0;
  for (let i = 0; spoken < 600 * 48000; i++) {
    const lineId = `l-${i}`, samples = 100003 + ((i * 7919) % 190000);
    lines.push({ lineId, chapterId: `ch-${Math.floor(i / 20)}`, pauseAfter: 0.333 }); clips.push({ lineId, samples }); words.set(lineId, [{ text: "a", from: 0, to: 1, start: 10, end: samples - 10 }]);
    if (i % 2 && Math.floor(i / 20) === Math.floor((i - 1) / 20)) shots.at(-1).lineIds.push(lineId); else shots.push({ shotId: `s-${i}`, lineIds: [lineId], ...(i % 20 === 0 && i && { audioEvents: [{ type: "j-cut", offset: 0.2 }] }) });
    spoken += samples;
  }
  const memory = process.memoryUsage().heapUsed, t = buildTimeline({ lines, clips, words, shots }), schema = JSON.parse(readFileSync(join(ROOT, "pipeline", "schemas", "timeline.json"), "utf8"));
  assert.deepEqual(validate(schema, t), []);
  assert.ok(t.samples / 48000 > 600 && t.samples / 48000 < 780, `${t.samples / 48000} s`);
  // Counted again from the start in whole samples, independently of the builder.
  let at = 24000;
  lines.forEach((l, i) => { if (i) at += Math.round(0.333 * 48000) + (l.chapterId !== lines[i - 1].chapterId ? Math.round(0.4 * 48000) : 0); assert.equal(t.lines[i].start, at, l.lineId); at += clips[i].samples; assert.equal(t.lines[i].end, at); assert.equal(t.lines[i].words[0].start, t.lines[i].start + 10); });
  assert.equal(t.shots[0].startFrame, 0); assert.equal(t.shots.reduce((n, s) => n + s.frames, 0), t.frames); assert.equal(t.frames * 1600, t.samples);
  t.shots.forEach((s, i) => { assert.equal(s.start, s.startFrame * 1600); if (i) assert.equal(s.startFrame, t.shots[i - 1].startFrame + t.shots[i - 1].frames, "no gap, no overlap");
    const first = t.lines.find((l) => l.lineId === s.lineIds[0]).start, lead = (first - s.start) / 1600; if (i) assert.ok(shots[i].audioEvents ? lead < 0 && lead >= -6.01 : lead >= 4 && lead <= 6, `${s.shotId}: ${lead}`); });
  assert.ok(process.memoryUsage().heapUsed - memory < 50e6);
});

test("T23 a picture that takes longer to read holds the next one back; a hand correction moves only its word", () => {
  const lines = ["a", "b"].map((lineId) => ({ lineId, chapterId: "c", pauseAfter: 0.3 })), clips = lines.map((l) => ({ ...l, samples: 48000 })), shots = [{ shotId: "x", lineIds: ["a"], animation: { minHold: 4 } }, { shotId: "y", lineIds: ["b"] }];
  const t = buildTimeline({ lines, clips, shots });
  assert.equal(t.lines[1].start, 24000 + 4 * 48000);
  assert.throws(() => buildTimeline({ lines, clips, shots: shots.toReversed() }), /thứ tự/); assert.throws(() => buildTimeline({ lines, clips: [clips[0]], shots }), /chưa có âm thanh/); assert.throws(() => buildTimeline({ lines, clips, shots, fps: 29.97 }));
  const words = new Map([["a", [{ text: "x", start: 100, end: 200 }, { text: "y", start: 300, end: 400 }]]]), fixed = applyCorrections(words, [{ lineId: "a", word: "y", shift: 0.01 }]);
  assert.deepEqual(fixed.get("a").map((w) => w.start), [100, 780]); assert.equal(words.get("a")[1].start, 300);
  assert.throws(() => applyCorrections(words, [{ lineId: "a", word: "z", shift: 1 }]), /không có từ/);
});
