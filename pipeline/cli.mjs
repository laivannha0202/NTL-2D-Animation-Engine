#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import os from "node:os";
import { ENCODERS, ROOT, config, tools, run, encoderStatus } from "./env.mjs";
import { endCards, loadEpisode, outputName } from "./episode.mjs";
import { RENDER_VERSION } from "../src/engine/modes.js";
import { assertUnlocked, readLock } from "./lock.mjs";

const USAGE = `usage: node pipeline/cli.mjs <command>
  doctor                                   check tools and encoders
  new <episode>                            create episodes/<episode>
  scene <episode> <name>                   add a scene from the template
  frame <episode> <seconds> [--profile p]  one PNG frame
  sheet <episode> [--profile p]            contact sheet (4 frames per scene)
  preview <episode>                        fast 640x360 render
  render <episode> [--profile p] [--encoder e] [--workers n]
  audio <episode> [--stems] [--profile p]  audio mix (WAV) only, optionally one WAV per stem
  qa <episode> [--profile p]               automated checks
  check <episode> [--profile p] [--json]   motion, props, continuity, camera and sound events, without rendering
  improve <episode> [--final] [--dry|--suggest]  check, correct what has a safe rule, render, check again, keep or
                                           put back; --dry: try and change nothing, --suggest: only list
  improve-all [episode...] [--dry|--suggest]     the same with --final for every main episode
  approve <episode>                        mark as accepted: improve never changes it
  produce <episode>                        validate, check, improve, render both formats, QA, artwork, preview, report
  produce-all [episode...] [--fresh]       produce each; finished ones are kept, an interrupted run goes on
  report [episode...]                      what the finished films are and how QA judged them (quality/videos.json)
  learn [--dry]                            practise corrections on faults made for it, in memory (quality/learning/)
  learn --off|--observe|--auto             who orders corrections; --auto needs an evaluation better than the rules
  learn --freeze|--unfreeze                use the record without adding to it
  learn-evaluate                           learned order against the rules, one film held out at a time
  learn-status | learn-rollback            what is known; undo the last practice, mode change and unfinished runs
  feedback <episode> good|bad [note]       a person's verdict, kept with the record
  compare <episode> [--profile p]          2D | 2.5D of the same moments: stills and a side-by-side video
  depth [episode...]                       drawing time of 2D and each 2.5D quality (quality/depth-bench.json)
  regress [episode...] [--mode m] [--update]  compare sampled frames of every film with the accepted ones
  motion <episode>                         per-actor continuity report (flags to review, not pass/fail)
  bench <episode>                          encoder and worker benchmark
  sounds                                   inventory of every audio file (quality/audio-inventory.json)
  design [lineup|character]                character approval board and model sheets
  poses                                    acting pose sheets (colour and silhouette, 3 angles)
  registry                                 regenerate ASSET_REGISTRY.json
  catalog [--json]                         regenerate animation and audio catalogs
  storyboard <episode>                     shot list, timeline, boards and animatic
  art <episode>                            thumbnail, poster, Shorts cover PNGs from episodes/<id>/art/
  clean [--all]                            drop stale cached segments (--all: whole cache)

  --mode 2d|2.5d, --quality preview|balanced|high   how the picture is made, for render, preview, frame,
                                                    sheet, qa, check, improve, produce (default: episode.json "render")
  --debug layers|depth                              overlay on frame, sheet and render`;

const { values: opt, positionals: [command, ...args] } = parseArgs({
  allowPositionals: true,
  options: { mode: { type: "string" }, quality: { type: "string" }, debug: { type: "string" }, profile: { type: "string" }, encoder: { type: "string" }, workers: { type: "string" }, all: { type: "boolean" }, stems: { type: "boolean" }, json: { type: "boolean" }, final: { type: "boolean" }, update: { type: "boolean" }, ...Object.fromEntries(["dry", "suggest", "fresh", "off", "observe", "auto", "freeze", "unfreeze"].map((name) => [name, { type: "boolean" }])) },
});
// How the picture is made, for every command that makes or measures one.
const view = () => ({ mode: opt.mode, quality: opt.quality, debug: opt.debug });
const need = (v, what) => { if (!v) throw new Error(`missing ${what}\n${USAGE}`); return v; };
// What is made when no film is named: only what the user has queued in config/production.json.
const queued = () => { const { queue } = readLock(); if (!queue.length) throw new Error("hàng đợi sản xuất đang trống; tap-01, tap-02, tap-03 đã ngừng sản xuất và chỉ còn là dữ liệu kiểm thử hồi quy. Ghi rõ tên tập nếu muốn làm việc với tập đó"); return queue; };
const DONE = ["COMPLETE", "NEEDS_REVIEW"];
const safeName = (v) => { if (!/^[\w-]+$/.test(v)) throw new Error(`use letters, digits, - or _: ${v}`); return v; };

async function doctor() {
  const t = tools();
  const version = async (cmd) => (await run(cmd, ["-version"])).out.split("\n")[0].trim();
  console.log(`node     ${process.version}`);
  console.log(`cpu      ${os.cpus()[0].model.trim()} (${os.availableParallelism()} threads)`);
  console.log(`ram      ${(os.totalmem() / 2 ** 30).toFixed(1)} GB, free ${(os.freemem() / 2 ** 30).toFixed(1)} GB`);
  const fsinfo = statfsSync(ROOT);
  console.log(`disk     free ${((fsinfo.bavail * fsinfo.bsize) / 2 ** 30).toFixed(0)} GB`);
  console.log(`chrome   ${t.chrome}`);
  console.log(`ffmpeg   ${await version(t.ffmpeg)}`);
  console.log(`ffprobe  ${await version(t.ffprobe)}`);
  for (const e of ENCODERS) {
    const { ok, reason } = encoderStatus(e);
    console.log(`${e.padEnd(11)}${ok ? "ok" : `unavailable: ${reason}`}`);
  }
}

async function createEpisode(id) {
  const dir = join(ROOT, "episodes", safeName(id));
  if (existsSync(dir)) throw new Error(`${id} already exists`);
  const { nextCard } = await import("../src/story/endcard.js");
  const card = Object.entries(nextCard(await endCards())).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join(", ");
  mkdirSync(join(dir, "scenes"), { recursive: true });
  writeFileSync(join(dir, "episode.json"), JSON.stringify({ title: id, mix: "natural", fps: 30, render: { version: RENDER_VERSION, mode: "2.5d", quality: "balanced" }, scenes: [], endcard: true }, null, 2) + "\n");
  for (const name of ["end", "end-vertical"]) writeFileSync(join(dir, "scenes", `${name}.js`), readFileSync(join(ROOT, "templates", `${name}.js`), "utf8").replace("__CARD__", card));
  writeFileSync(join(dir, "storyboard.js"), readFileSync(join(ROOT, "templates", "storyboard.js"), "utf8").replaceAll("__CODE__", id.toUpperCase()));
  addScene(id, "s01");
}

function addScene(id, name) {
  const dir = join(ROOT, "episodes", safeName(id));
  const file = join(dir, "scenes", `${safeName(name)}.js`);
  if (existsSync(file)) throw new Error(`${name} already exists`);
  const manifest = JSON.parse(readFileSync(join(dir, "episode.json"), "utf8"));
  writeFileSync(file, readFileSync(join(ROOT, "templates", "scene.js"), "utf8").replace("__NAME__", name));
  manifest.scenes.push(name);
  writeFileSync(join(dir, "episode.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`created ${file}`);
}

async function stills(id, profile, times) {
  const { openRenderer } = await import("./chrome.mjs");
  const episode = await loadEpisode(id, config.fps, { profile, ...view() });
  const { fps } = episode;
  const size = config.profiles[profile];
  if (!size) throw new Error(`unknown profile ${profile}`);
  const tag = `${id}-${profile}${episode.render ? "-25d" : ""}`, dir = join(ROOT, "renders", tag);
  mkdirSync(dir, { recursive: true });
  const renderer = await openRenderer();
  const files = [];
  try {
    let loaded;
    for (const index of times(episode, fps)) {
      const s = episode.scenes.findLast((x) => x.start <= index);
      if (loaded !== s) { await renderer.load(s.path, size.width, size.height, fps, s.extra); loaded = s; }
      const file = join(dir, `frame-${String(index).padStart(5, "0")}.png`);
      writeFileSync(file, await renderer.frame(index - s.start));
      files.push(file);
    }
  } finally {
    await renderer.close();
  }
  return { dir, files, size, tag };
}

async function sheet(id, profile) {
  const fractions = [0.12, 0.38, 0.64, 0.9];
  const { dir, files, size, tag } = await stills(id, profile, (ep) => ep.scenes.flatMap((s) => fractions.map((f) => s.start + Math.floor(s.frames * f))));
  files.forEach((f, i) => copyFileSync(f, join(dir, `sheet-${String(i).padStart(3, "0")}.png`)));
  const rows = files.length / fractions.length;
  const out = join(ROOT, "renders", `${tag}-sheet.png`);
  const width = size.height > size.width ? 270 : 480;
  await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", join(dir, "sheet-%03d.png"),
    "-vf", `scale=${width}:-1,tile=${fractions.length}x${rows}:padding=4`, "-frames:v", "1", out]);
  rmSync(dir, { recursive: true, force: true });
  console.log(out);
}

async function clean(all) {
  if (all) {
    for (const d of ["segments", "qa", "bench"]) rmSync(join(ROOT, "cache", d), { recursive: true, force: true });
    return console.log("cache cleared (output/ untouched)");
  }
  // Remove only segments that no current episode/profile/encoder would reuse.
  const { segmentJobs } = await import("./render.mjs");
  const base = join(ROOT, "cache", "segments");
  if (!existsSync(base)) return console.log("nothing to clean");
  let removed = 0;
  for (const id of readdirSync(base)) {
    const known = existsSync(join(ROOT, "episodes", id));
    for (const profile of readdirSync(join(base, id))) {
      const kept = known && config.profiles[profile] ? await Promise.all(["2d", "2.5d"].map((mode) => loadEpisode(id, config.fps, { profile, mode }))) : [];
      const keep = new Set(kept.flatMap((episode) => ENCODERS.flatMap((e) => segmentJobs(episode, profile, e, episode.fps).flatMap((j) => [j.file, `${j.file}.sha256`]))));
      for (const f of readdirSync(join(base, id, profile))) {
        const full = join(base, id, profile, f);
        if (/\.mp4(\.sha256)?$/.test(f) && !keep.has(full)) { rmSync(full, { force: true }); removed++; }
      }
    }
    // A deleted episode leaves nothing worth keeping (including concat lists).
    if (!known) rmSync(join(base, id), { recursive: true, force: true });
  }
  console.log(`removed ${removed} stale segment(s)`);
}

async function main() {
  const profile = opt.profile ?? "full";
  switch (command) {
    case "doctor": return doctor();
    case "new": return createEpisode(need(args[0], "episode"));
    case "scene": return addScene(need(args[0], "episode"), need(args[1], "scene name"));
    case "frame": {
      const seconds = Number(need(args[1], "seconds"));
      const { files } = await stills(need(args[0], "episode"), profile, (ep, fps) => {
        const i = Math.round(seconds * fps);
        if (!(i >= 0 && i < ep.frames)) throw new Error(`time must be within 0..${(ep.frames - 1) / fps}s`);
        return [i];
      });
      return console.log(files[0]);
    }
    case "sheet": return sheet(need(args[0], "episode"), profile);
    case "preview":
    case "render": {
      const { render } = await import("./render.mjs");
      const workers = opt.workers === undefined ? undefined : Number(opt.workers);
      if (workers !== undefined && !(Number.isInteger(workers) && workers > 0)) throw new Error("--workers must be a positive integer");
      const r = await render(need(args[0], "episode"), { profile: command === "preview" ? "preview" : profile, encoder: opt.encoder, workers, ...view() });
      return console.log(`${r.file}\n${r.rendered} scene(s) rendered in ${r.seconds.toFixed(1)}s (${r.encoder})`);
    }
    case "audio": {
      const { mix, writeWav } = await import("./audio.mjs");
      const episode = await loadEpisode(need(args[0], "episode"), config.fps, { profile, ...view() });
      mkdirSync(join(ROOT, "output"), { recursive: true });
      const file = join(ROOT, "output", `${outputName(episode, profile)}.wav`);
      const master = mix(episode, episode.fps);
      writeWav(file, master);
      console.log(file);
      if (!opt.stems) return;
      for (const [name, stem] of Object.entries(master.stems)) {
        const part = file.replace(/\.wav$/, `.stem-${name}.wav`);
        writeWav(part, stem);
        console.log(part);
      }
      return;
    }
    case "qa": {
      const { qa } = await import("./qa.mjs");
      const r = await qa(need(args[0], "episode"), { profile, ...view() });
      for (const c of r.checks) console.log(`${c.pass ? "PASS" : "FAIL"}  ${c.name}: ${c.detail}`);
      if (!r.passed) process.exitCode = 1;
      return;
    }
    case "check": {
      const { inspect } = await import("./check.mjs");
      const { BLOCKING, count, line } = await import("./issues.mjs");
      const issues = await inspect(need(args[0], "episode"), { profile, ...view() });
      console.log(opt.json ? JSON.stringify(issues, null, 2) : [...issues.map(line), JSON.stringify(count(issues))].join("\n"));
      if (issues.some((i) => BLOCKING.has(i.severity))) process.exitCode = 1;
      return;
    }
    case "sounds": {
      const { auditAudio } = await import("./audio-audit.mjs");
      const { summary, rows } = await auditAudio();
      console.log(JSON.stringify(summary));
      for (const r of rows.filter((x) => !x.licence || x.broken || x.duplicateOf || x.headSilence > 30)) console.log(`${r.file}: ${[!r.licence && "no licence", r.broken && "broken", r.duplicateOf && `same as ${r.duplicateOf}`, r.headSilence > 30 && `${r.headSilence} ms of silence first`].filter(Boolean).join(", ")}`);
      return;
    }
    case "improve": {
      const { improve } = await import("./improve.mjs");
      const { line } = await import("./issues.mjs");
      const act = opt.dry ? "dry" : opt.suggest ? "suggest" : "auto";
      const r = await improve(need(args[0], "episode"), { final: opt.final, act, mode: opt.mode, quality: opt.quality });
      console.log(`${r.status}\nbefore ${JSON.stringify(r.before)}\nafter  ${JSON.stringify(r.after)}\nstopped: ${r.stopped}${act === "dry" ? "" : `; report: quality/episodes/${args[0]}.json`}`);
      for (const i of r.open.slice(0, 12)) console.log(line(i));
      if (!DONE.includes(r.status) && !(r.status === "INCOMPLETE" && (!opt.final || act !== "auto"))) process.exitCode = 1;
      return;
    }
    case "improve-all": {
      const { improve } = await import("./improve.mjs"), act = opt.dry ? "dry" : opt.suggest ? "suggest" : "auto";
      if (act === "auto") assertUnlocked("improve-all");
      for (const id of args.length ? args : queued()) {
        const r = await improve(id, { final: true, act, mode: opt.mode, quality: opt.quality });
        console.log(`${id}: ${r.status}, ${r.corrections.filter((c) => c.accepted).length} correction(s), ${r.stopped}`);
        if (act === "auto" && !DONE.includes(r.status)) process.exitCode = 1;
      }
      return;
    }
    case "learn": {
      const { learn, learnMode } = await import("./learn.mjs");
      const change = opt.off ? { mode: "off" } : opt.observe ? { mode: "observe" } : opt.auto ? { mode: "auto" } : opt.freeze ? { frozen: true } : opt.unfreeze ? { frozen: false } : null;
      const r = change ? learnMode(change) : await learn({ dry: opt.dry });
      console.log(JSON.stringify(r));
      if (r.status === "FAILED") process.exitCode = 1;
      return;
    }
    case "learn-evaluate": {
      const { learnEvaluate } = await import("./learn.mjs"), r = await learnEvaluate();
      console.log(r.why ?? JSON.stringify({ kinds: r.kinds, rules: r.rules, learned: r.learned, paired: r.paired, better: r.better }, null, 1));
      return;
    }
    case "learn-status": return console.log(JSON.stringify((await import("./learn.mjs")).learnStatus(), null, 1));
    case "learn-rollback": return console.log(JSON.stringify((await import("./learn.mjs")).learnRollback()));
    case "feedback": {
      if (!["good", "bad"].includes(args[1])) throw new Error("say good or bad");
      return console.log(JSON.stringify((await import("./learn.mjs")).feedback(safeName(need(args[0], "episode")), args[1] === "good", args.slice(2).join(" "))));
    }
    case "produce": {
      const { produce } = await import("./produce.mjs");
      const r = await produce(safeName(need(args[0], "episode")), { mode: opt.mode, quality: opt.quality });
      console.log(`${r.status}: ${r.report}`);
      if (!DONE.includes(r.status)) process.exitCode = 1;
      return;
    }
    case "produce-all": {
      assertUnlocked("produce-all");
      const { produceAll } = await import("./produce.mjs"), ids = (args.length ? args : queued()).map(safeName);
      const results = await produceAll(ids, { mode: opt.mode ?? "2.5d", quality: opt.quality ?? "high", fresh: opt.fresh });
      for (const r of results) console.log(`${r.episode}: ${r.status}${r.error ? ` (${r.error})` : ""}\n${[...(r.files ?? []), r.report].filter(Boolean).map((f) => `  ${f}`).join("\n")}`);
      if (results.some((r) => !DONE.includes(r.status))) process.exitCode = 1;
      return;
    }
    case "report": {
      const { describe } = await import("./produce.mjs"), { writeJson } = await import("./learning/history.mjs"), rows = [];
      for (const id of (args.length ? args : queued()).map(safeName)) for (const profile of ["full", "vertical", "preview"]) {
        const file = join(ROOT, "output", `${outputName(await loadEpisode(id, config.fps, { profile, ...view() }), profile)}.mp4`);
        rows.push(existsSync(file) ? { episode: id, profile, ...(await describe(file)) } : { episode: id, profile, missing: true });
      }
      writeJson(join(ROOT, "quality", "videos.json"), rows);
      for (const r of rows) console.log(r.missing ? `${r.episode} ${r.profile}: no film` : `${r.file}: ${r.passed}/${r.checks} checks, ${r.resolution}, ${r.seconds.toFixed(2)} s, ${r.lufs} LUFS, ${r.truePeak} dBTP, ${(r.bytes / 1e6).toFixed(1)} MB${r.failed.length ? `; FAILED ${r.failed.join(", ")}` : ""}`);
      if (rows.some((r) => r.missing || r.failed.length || !r.checks)) process.exitCode = 1;
      return;
    }
    case "depth": {
      const { depthBench } = await import("./bench.mjs");
      return void (await depthBench(args.length ? args : ["tap-01", "tap-02", "tap-03"]));
    }
    case "compare": {
      const { compareModes } = await import("./compare.mjs");
      return console.log((await compareModes(need(args[0], "episode"), { profile })).join("\n"));
    }
    case "approve": {
      const { approve } = await import("./improve.mjs");
      await loadEpisode(need(args[0], "episode"), config.fps);
      approve(args[0]);
      return console.log(`${args[0]} is approved: npm run improve will leave it alone`);
    }
    case "regress": {
      const { regress } = await import("./regress.mjs");
      const report = await regress(args, { update: opt.update, mode: opt.mode });
      for (const r of report) console.log(`${r.status.padEnd(8)}${r.id}: ${r.changed.length}/${r.frames} frames differ${r.changed.length ? ` (${r.changed.slice(0, 4).join(", ")})` : ""}`);
      if (!opt.update && report.some((r) => r.status === "changed")) process.exitCode = 1;
      return;
    }
    case "motion": {
      const { motionCheck } = await import("./motion-check.mjs");
      for (const { scene, actors } of await motionCheck(need(args[0], "episode"))) {
        for (const a of actors) console.log(`${scene}\t${a.id}\tbone ${a.boneError}\tlimits ${a.limitFrames}\tfoot ${a.feet ? `slide ${a.feet.slide} (mean ${a.feet.mean}) float ${a.feet.float} px` : "-"}\t${a.flags.join("; ") || "ok"}`);
      }
      return;
    }
    case "bench": {
      const { bench } = await import("./bench.mjs");
      const r = await bench(need(args[0], "episode"));
      return console.log(`recommended workers: ${r.recommendedWorkers}`);
    }
    case "design": {
      const { design } = await import("./design.mjs");
      return design(args[0]);
    }
    case "poses": {
      const { poses } = await import("./design.mjs");
      return console.log((await poses()).join("\n"));
    }
    case "registry": {
      const { writeRegistry } = await import("./registry.mjs");
      return console.log(writeRegistry());
    }
    case "catalog": {
      const { writeCatalog, animations, sounds } = await import("./catalog.mjs");
      return console.log(opt.json ? JSON.stringify({ animations: animations(), sounds: sounds() }) : writeCatalog().join("\n"));
    }
    case "art": {
      const { art } = await import("./art.mjs");
      return console.log((await art(safeName(need(args[0], "episode")), view())).join("\n"));
    }
    case "storyboard": {
      const { storyboard } = await import("./storyboard.mjs");
      const r = await storyboard(safeName(need(args[0], "episode")));
      return console.log(`${r.shots} shots, ${r.seconds}s, ${r.pages} board page(s) in ${r.dir}`);
    }
    case "clean": return clean(opt.all);
    case "lock": { const lock = readLock(); console.log(JSON.stringify(lock, null, 2)); if (lock.locked) process.exitCode = 3; return; }
    default: console.log(USAGE); if (command) process.exitCode = 1;
  }
}

main().catch((error) => { console.error(`error: ${error.message}`); process.exitCode = error.code === "PRODUCTION_LOCKED" ? 3 : 1; });
