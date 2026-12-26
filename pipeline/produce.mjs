// One episode from its scenes to finished files: validate, check, corrections, both formats, QA,
// artwork, a preview of exactly that version, report. Stops at the first step that cannot stand,
// never leaves a worse film where a good one was, and publishes nothing.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT, config, pickEncoder, run, tools } from "./env.mjs";
import { loadEpisode, outputName, sourceHash } from "./episode.mjs";
import { inspect } from "./check.mjs";
import { BLOCKING, count, line } from "./issues.mjs";
import { segmentJobs } from "./render.mjs";
import { cueSheet } from "./audio.mjs";
import { readJson, writeJson } from "./learning/history.mjs";
import * as stable from "./learning/rollback.mjs";

const PROFILES = ["full", "vertical", "preview"], GOOD = ["COMPLETE", "NEEDS_REVIEW"];
const qualityOf = (profile, quality) => (profile === "preview" ? "balanced" : quality);
const shaOf = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
const shown = (file) => relative(ROOT, file).replaceAll("\\", "/");

/** Everything the finished files of an episode depend on, as one hash. */
export async function versionOf(id, { mode, quality } = {}) {
  const parts = [], encoder = pickEncoder();
  for (const profile of PROFILES) {
    const episode = await loadEpisode(id, config.fps, { profile, mode, quality: qualityOf(profile, quality) });
    parts.push(segmentJobs(episode, profile, encoder, episode.fps).map((j) => j.file), cueSheet(episode, episode.fps), episode.loudness ?? null, episode.stems ?? null, episode.music ?? null);
  }
  return createHash("sha256").update(JSON.stringify(parts)).update(sourceHash(["audio", "master", "render"].map((name) => join(ROOT, "pipeline", `${name}.mjs`)))).digest("hex").slice(0, 16);
}

/** What a finished film is, measured from the file and its QA report. */
export async function describe(file) {
  const base = file.replace(/\.mp4$/, ""), probe = JSON.parse((await run(tools().ffprobe, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file])).out), v = probe.streams.find((s) => s.codec_type === "video"), a = probe.streams.find((s) => s.codec_type === "audio");
  const report = readJson(`${base}.qa.json`, null), sound = readJson(`${base}.master.json`, {}), made = readJson(`${base}.render.json`, {});
  return {
    file: shown(file), bytes: statSync(file).size, sha256: shaOf(file), resolution: `${v.width}x${v.height}`, fps: v.r_frame_rate, seconds: Number(probe.format.duration), video: `${v.codec_name} ${v.pix_fmt} ${v.color_space}`, audio: `${a.codec_name} ${a.sample_rate} Hz ${a.channels}ch`,
    mode: report?.mode ?? made.mode, quality: report?.quality ?? made.quality, encoder: made.encoder ?? null, lufs: sound.I ?? null, truePeak: sound.TP ?? null, sync: report?.checks.find((c) => c.name === "audio/timeline sync")?.detail ?? null,
    contacts: report?.contacts?.length ?? 0, checks: report?.checks.length ?? 0, passed: report?.checks.filter((c) => c.pass).length ?? 0, failed: report?.checks.filter((c) => !c.pass).map((c) => c.name) ?? [], renderSeconds: made.seconds ?? null, report: existsSync(`${base}.qa.json`) ? shown(`${base}.qa.json`) : null,
  };
}

export async function produce(id, { mode, quality, log = console.log } = {}) {
  const t0 = performance.now(), steps = [], step = (name, ok, detail) => { steps.push({ name, ok, detail }); log(`${ok ? "ok  " : "STOP"} ${name}: ${detail}`); return ok; };
  for (const saved of stable.recover(id)) log(`     ${saved}: a run that ended early was undone first`);
  const episode = await loadEpisode(id, config.fps, { mode, quality }), files = [], output = (profile) => join(ROOT, "output", `${outputName(episode, profile)}.mp4`);
  const report = join(ROOT, "output", `${outputName(episode, "report")}.md`);
  const finish = async (status, open = []) => {
    mkdirSync(join(ROOT, "output"), { recursive: true });
    const videos = GOOD.includes(status) ? await Promise.all(PROFILES.map((p) => describe(output(p)))) : [];
    writeFileSync(report, [`# ${episode.title ?? id}: ${status}`, "", `Chế độ ${episode.mode}${episode.render ? `, chất lượng ${episode.render.quality}` : ""}; ${((performance.now() - t0) / 1000).toFixed(0)} giây.`, "", "| Bước | Kết quả | Chi tiết |", "|---|---|---|", ...steps.map((s) => `| ${s.name} | ${s.ok ? "đạt" : "DỪNG"} | ${String(s.detail).replaceAll("|", "/").replace(/\s+/g, " ")} |`), "", "## File", "", ...files.map((f) => `- \`${shown(f)}\``), "", "## Còn cần người xem", "", ...(open.length ? open.map((i) => `- ${line(i)}`) : ["- Không có mục nào do máy tìm thấy."]), "- Xem ở tốc độ thật và nghe toàn bộ: máy không thay được bước này.", ""].join("\n"));
    return { episode: id, status, report, files, steps, videos, version: GOOD.includes(status) ? await versionOf(id, { mode, quality }) : null, seconds: Math.round((performance.now() - t0) / 1000) };
  };
  const characters = spawnSync(process.execPath, ["--test", "tests/characters.test.mjs"], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (!step("validate", characters.status === 0, characters.status === 0 ? "nhân vật khớp bản khoá" : characters.stdout.slice(-300))) return finish("FAILED");

  // Approved films are only made again, never corrected.
  const { render } = await import("./render.mjs"), { qa } = await import("./qa.mjs"), { improve, approvedEpisodes } = await import("./improve.mjs");
  let status, open;
  if (approvedEpisodes()[id]) {
    open = [];
    stable.begin(id, ["full", "vertical"].map((p) => outputName(episode, p)));
    try {
      for (const profile of ["full", "vertical"]) {
        await render(id, { profile, mode, quality, log: (m) => log(`     ${m}`) });
        const r = await qa(id, { profile, mode, quality });
        open.push(...r.issues);
        if (!step(`QA ${profile}`, r.passed, `${r.checks.filter((c) => c.pass).length}/${r.checks.length}${r.passed ? "" : `: ${r.checks.filter((c) => !c.pass).map((c) => c.name).join(", ")}`}`)) { stable.restore(id); return finish("FAILED", open); }
      }
    } catch (error) { stable.restore(id); throw error; }
    stable.commit(id);
    status = open.some((i) => i.severity === "MEDIUM") ? "NEEDS_REVIEW" : "COMPLETE";
  } else {
    const found = (await Promise.all(["full", "vertical"].map((profile) => inspect(id, { profile, mode, quality })))).flat(), hard = found.filter((i) => BLOCKING.has(i.severity) && !i.autoFix);
    if (!step("check", !hard.length, hard.length ? hard.slice(0, 5).map(line).join("; ") : JSON.stringify(count(found)))) return finish("FAILED", found);
    const r = await improve(id, { final: true, mode, quality, log: (m) => log(`     ${m}`) });
    ({ status, open } = r);
    for (const q of r.qa) step(`QA ${q.profile}`, !q.failed.length, `${q.passed}/${q.of}${q.failed.length ? `: ${q.failed.join(", ")}` : ""}`);
    if (!GOOD.includes(status)) return finish(status, open);
  }
  files.push(output("full"), output("vertical"));
  if (existsSync(join(episode.dir, "art"))) {
    const { art } = await import("./art.mjs"), made = await art(id, { mode, quality });
    files.push(...made);
    step("artwork", true, `${made.length} ảnh`);
  }
  // Last, so that it shows the film as corrected.
  const small = await render(id, { profile: "preview", mode, quality: "balanced", log: () => {} }), seen = await qa(id, { profile: "preview", mode, quality: "balanced" });
  files.push(small.file);
  if (!step("preview", seen.passed, `${seen.checks.filter((c) => c.pass).length}/${seen.checks.length}${seen.passed ? "" : `: ${seen.checks.filter((c) => !c.pass).map((c) => `${c.name} (${c.detail})`).join(", ")}`}`)) return finish("FAILED", open);
  return finish(status, open.filter((i) => i.severity !== "INFO"));
}

const STATE = join(ROOT, "output", "produce-all.json");
/**
 * Every film in turn. One that was finished from the very same sources, and whose files are still
 * the same bytes, is not made again unless `fresh`; so a run that was stopped goes on where it was.
 */
export async function produceAll(ids, { mode, quality, fresh = false, log = console.log } = {}) {
  const journal = join(ROOT, "output", "produce-all.log"), note = (text) => { log(text); mkdirSync(join(ROOT, "output"), { recursive: true }); appendFileSync(journal, `${new Date().toISOString()} ${text}\n`); };
  const state = readJson(STATE, { episodes: {} }), results = [];
  for (const id of ids) {
    const had = state.episodes[id];
    if (!fresh && GOOD.includes(had?.status) && had.version === await versionOf(id, { mode, quality }) && had.videos.every((v) => existsSync(join(ROOT, v.file)) && shaOf(join(ROOT, v.file)) === v.sha256)) { note(`${id}: ${had.status}, unchanged since the last run`); results.push(had); continue; }
    note(`${id}: started`);
    let r;
    try { r = await produce(id, { mode, quality, log: note }); } catch (error) { r = { episode: id, status: "FAILED", error: error.message, videos: [], files: [] }; }
    note(`${id}: ${r.status}${r.error ? `: ${r.error}` : ""}`);
    state.episodes[id] = { ...r, files: r.files.map(shown), report: r.report && shown(r.report), at: new Date().toISOString() };
    writeJson(STATE, state);
    results.push(state.episodes[id]);
  }
  return results;
}
