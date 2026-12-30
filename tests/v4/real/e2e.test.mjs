// T19, T13, T22 with everything real but the data: the voice model, the aligner, the renderer, the
// encoder and the checks on the decoded film. The sources, claims and sentences are made up and
// say so on every frame. Run by `npm run v4:verify`; takes minutes and leaves one job to look at.
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, tools } from "../../../pipeline/env.mjs";
import { hashFile, writeJson } from "../../../pipeline/files.mjs";
import { readLock } from "../../../pipeline/lock.mjs";
import { LABEL, technicalJob, work } from "../../../pipeline/thegioi.mjs";
import { checkModels } from "../../../pipeline/tts/models.mjs";
import { fixtureAi } from "../../../pipeline/editorial/fixture-ai.mjs";
import { fixtureProvider } from "../../../pipeline/research/index.mjs";
import { explainerSteps } from "../../../pipeline/orchestrator/steps.mjs";
import { runSteps } from "../../../pipeline/orchestrator/dag.mjs";
import { readProfile } from "../../../pipeline/profiles.mjs";
import { parseSrt } from "../../../pipeline/subtitles/index.mjs";
import { loudness } from "../../../pipeline/master.mjs";

const ready = await checkModels(["tts", "codec", "asr"]).then(() => false, (error) => error.message), FIXTURE = join(ROOT, "tests", "v4", "fixtures", "project", "sources");
const options = { skip: ready, timeout: 45 * 60000 }, record = { at: new Date().toISOString(), changes: {}, mixes: {} }, note = (more) => { Object.assign(record, more); writeJson(join(ROOT, "quality", "v4", "e2e.json"), record); };
const profile = readProfile("world-explainer-vi"), sources = (more = {}) => ({ ai: fixtureAi(), provider: fixtureProvider(FIXTURE), adapters: [], now: new Date(job.manifest.createdAt), ...more });
const small = { contract: "landscape", burnIn: true, watermark: LABEL };
let job, base;
const again = async (what, settings = {}, { from = {}, edit = (s) => s } = {}) => {
  const r = await runSteps(job, edit(explainerSteps(job, { profile, settings: { ...small, ...settings }, sources: sources(from) })), {});
  record.changes[what] = { ran: r.ran, reused: r.reused, scenesDrawn: r.ran.includes("film-full") ? r.data["film-full"].rendered : 0, scenes: r.data.timeline.shots.length }; note({});
  return r;
};
const probe = (file) => JSON.parse(spawnSync(tools().ffprobe, ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf8" }).stdout);

before(() => { assert.equal(readLock().locked, true, "the lock stays on through all of this"); });

test("T19 made-up sources become a real film: voice, pictures, subtitles, sound and checks", options, async () => {
  job = technicalJob();
  base = await work(job, { log: () => {} });
  assert.equal(job.status().state, "READY_FOR_REVIEW");
  const out = join(job.dir, "output"), has = (name) => { assert.ok(existsSync(join(out, name)), name); return join(out, name); };
  for (const name of ["VIDEO-FULL.mp4", "VIDEO-VERTICAL.mp4", "VIDEO-PREVIEW.mp4", "NARRATION.wav", "MASTER.wav", "SUBTITLES-VI.srt", "SUBTITLES-VI.vtt", "SCRIPT-VI.md", "STORYBOARD.json", "TIMELINE.json", "SOURCES.jsonl", "CLAIMS.jsonl", "ASSETS.jsonl", "CREDITS.txt", "FACT-CHECK-REPORT.md", "AUDIO-QA-REPORT.md", "VISUAL-QA-REPORT.md", "PERFORMANCE-REPORT.md", "PRODUCTION-REPORT.md", "REVIEW.html"]) has(name);
  for (const [name, w, h] of [["VIDEO-FULL.mp4", 1920, 1080], ["VIDEO-VERTICAL.mp4", 1080, 1920], ["VIDEO-PREVIEW.mp4", 640, 360]]) {
    const p = probe(has(name)), v = p.streams.find((s) => s.codec_type === "video"), a = p.streams.find((s) => s.codec_type === "audio"), seconds = Number(p.format.duration);
    assert.deepEqual([v.codec_name, v.width, v.height, v.pix_fmt, v.color_space, v.r_frame_rate, a.codec_name, a.sample_rate, a.channels], ["h264", w, h, "yuv420p", "bt709", "30/1", "aac", "48000", 2]);
    assert.ok(seconds >= 10 && seconds <= 30, `${name}: ${seconds} s`); assert.equal(Number(v.nb_read_frames), base.data.timeline.frames);
  }
  for (const format of ["full", "vertical"]) { const r = base.data[`check-${format}`]; assert.equal(r.passed, true); assert.ok(r.checks.length >= 25); assert.ok(r.checks.some((c) => c.name === "lời đúng thời điểm")); }
  assert.ok(base.data["check-full"].listened, "the film itself was heard by the recogniser");
  assert.ok(base.data.voice.clips.every((c) => c.samples > 24000)); assert.equal(base.data.script.narration.narratorId, "narrator-vi-v1");
  assert.ok(base.data.align.every((l) => l.method === "asr"));
  const cues = parseSrt(readFileSync(has("SUBTITLES-VI.srt"), "utf8")); assert.equal(cues.map((c) => c.lines.join(" ")).join(" "), base.data.script.narration.lines.map((l) => l.displayText).join(" "));
  for (const name of ["SCRIPT-VI.md", "PRODUCTION-REPORT.md", "REVIEW.html"]) assert.ok(readFileSync(has(name), "utf8").includes("DỮ LIỆU MÔ PHỎNG"), name);
  assert.ok(Object.values(base.data.shots.shots).flat().every((s) => s.watermark === LABEL));
  assert.ok(!/https?:\/\/(?!example)[^"' ]*\.(js|css)/.test(readFileSync(has("REVIEW.html"), "utf8")), "nothing is loaded from the Internet");
  const s = job.status().steps; note({ jobId: job.jobId, seconds: base.data.timeline.samples / 48000, checks: Object.fromEntries(["full", "vertical"].map((f) => [f, base.data[`check-${f}`].checks])), steps: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { seconds: v.seconds, cpuSeconds: v.cpuSeconds, rssMB: v.rssMB }])), render: Object.fromEntries(["full", "vertical"].map((f) => [f, base.data[`film-${f}`].stats])), backend: base.data.voice.backend, transcript: base.data["check-full"].transcript });
});

test("T22 nothing changed: nothing is made again", options, async () => {
  const r = await work(job, { log: () => {} });
  assert.deepEqual(r.ran, []); assert.equal(r.reused.length, base.ran.length);
});

test("T22, T13 the sound changes: no voice is spoken and no frame is drawn again; every mix measures right", options, async () => {
  await again("chuẩn bị bản ngang");
  for (const [mode, settings] of [["voice", { audioMode: "voice" }], ["voice+sfx", { audioMode: "voice+sfx", sfxGain: 0.3 }], ["voice+sfx+music", { audioMode: "voice+sfx+music" }]]) {
    const r = await again(`âm thanh: ${mode}`, settings), film = r.data["film-full"], heard = await loudness(join(job.dir, film.file));
    assert.deepEqual(r.ran.sort(), ["check-full", "film-full", "publish"]); assert.equal(film.rendered, 0, mode);
    assert.ok(Math.abs(heard.I + 16) <= 1 && heard.TP <= -1, `${mode}: ${heard.I} LUFS, ${heard.TP} dBTP`);
    record.mixes[mode] = { lufs: heard.I, truePeak: heard.TP, range: heard.LRA, checks: r.data["check-full"].checks.filter((c) => /mono|dropout|lời|loud|clipping/i.test(c.name)).map((c) => `${c.name}: ${c.detail}`) };
    cpSync(join(job.dir, film.file), join(ROOT, "workspace", `NGHE-THU-${mode.replaceAll("+", "-")}.mp4`));
  }
  note({});
});

test("T22 one sentence changes: only it is spoken again, only its pictures are drawn", options, async () => {
  const text = structuredClone(base.data.script.narration), last = text.lines.at(-1);
  // Clips are kept by content across jobs, so the sentence has to be one never spoken before.
  const things = ["mây", "sông", "núi", "biển", "rừng", "gió", "nắng", "mưa", "hoa", "lá", "cát", "đá", "trăng", "sao", "suối", "đồng"], pick = [0, 4, 8, 12].map((k) => things[(Math.floor(Date.now() / 1000) >> k) & 15]);
  last.displayText = `Câu cuối vừa được sửa để kiểm tra việc cập nhật từng phần, có thêm các từ ${pick.join(", ")}.`;
  writeFileSync(join(job.dir, "script.edit.json"), JSON.stringify(text));
  const r = await again("sửa một câu"), clips = r.data.voice.clips;
  assert.deepEqual(clips.map((c) => c.cached), [...text.lines.slice(1).map(() => true), false]);
  assert.ok(!r.ran.some((s) => ["brief", "research", "claims", "facts", "outline", "images"].includes(s)), r.ran.join());
  assert.ok(r.data["film-full"].rendered < r.data.timeline.shots.length, `${r.data["film-full"].rendered} of ${r.data.timeline.shots.length} scenes drawn`);
});

test("T22 a picture changes: no voice, no research; its scene alone is drawn", options, async () => {
  const picture = (color) => { const file = join(job.dir, "assets", `own-${color}.png`), r = spawnSync(tools().ffmpeg, ["-v", "error", "-y", "-f", "lavfi", "-i", `testsrc2=s=1600x900:d=0.04,drawbox=c=${color}:t=40`, "-frames:v", "1", file]); assert.equal(r.status, 0, String(r.stderr)); return file; };
  const using = (file) => ({ edit: (steps) => steps.map((s) => (s.name !== "images" ? s : { ...s, uses: { picture: hashFile(file) }, run: async () => ({ data: { assets: [{ assetId: "asset-own", file: "assets/" + file.split(/[\\/]/).at(-1), sha256: hashFile(file), width: 1600, height: 900, mime: "image/png", subject: "cập nhật từng phần", attribution: "Ảnh kiểm thử do NTL vẽ", rightsStatus: "APPROVED", licenseId: "CC0-1.0" }], rejected: [], fallbacks: [] }, files: [file] }) })) });
  const first = await again("thêm một ảnh", {}, using(picture("red")));
  assert.ok(first.data.storyboard.shots.some((s) => s.layers.some((l) => l.component === "photo")), "the picture is used");
  const r = await again("thay ảnh đó", {}, using(picture("blue")));
  assert.ok(!r.ran.some((s) => ["voice", "align", "research", "script"].includes(s)), r.ran.join()); assert.equal(r.data["film-full"].rendered, 1);
});

test("T22 the source data changes: facts are checked again and a film with the old figure does not come out", options, async () => {
  const dir = mkdtempSync(join(tmpdir(), "v4 nguồn ")); cpSync(FIXTURE, dir, { recursive: true });
  for (const f of ["thong-ke.html", "dai-hoc.html", "internet.csv"]) writeFileSync(join(dir, f), readFileSync(join(dir, f), "utf8").replaceAll("25", "31"));
  await assert.rejects(again("đổi dữ liệu nguồn", {}, { from: { provider: { ...fixtureProvider(dir), name: "fixture-moi" } } }), (error) => { record.changes["đổi dữ liệu nguồn"] = { stoppedAt: error.step, code: error.code, message: error.message.slice(0, 300) }; return ["claims", "facts", "script", "outline"].includes(error.step); });
  note({}); assert.ok(["NEEDS_RESEARCH", "NEEDS_REVIEW", "FAILED"].includes(job.status().state), job.status().state);
});

test("T22 the way of judging changes: only the judging is done again", options, async () => {
  const { unlinkSync } = await import("node:fs"); unlinkSync(join(job.dir, "script.edit.json"));
  await again("trở lại bản đầu");
  const r = await again("đổi bộ kiểm", {}, { edit: (steps) => steps.map((s) => (s.name === "check-full" ? { ...s, uses: { ...s.uses, stricter: true } } : s)) });
  assert.deepEqual(r.ran, ["check-full"].concat(r.ran.includes("publish") ? ["publish"] : []));
  // The package left for the person is the complete one, in both formats.
  await work(job, { log: () => {} });
  assert.equal(job.status().state, "READY_FOR_REVIEW"); assert.equal(readLock().locked, true);
});
