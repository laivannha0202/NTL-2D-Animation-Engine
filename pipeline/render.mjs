// Scene segments rendered in parallel, cached by content hash, then concatenated and muxed.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { join } from "node:path";
import os from "node:os";
import { ROOT, config, tools, run, lowPriority, encoderArgs, pickEncoder } from "./env.mjs";
import { loadEpisode, sourceHash, outputName } from "./episode.mjs";
import { openRenderer } from "./chrome.mjs";
import { mix, writeWav, cueSheet } from "./audio.mjs";

export class EncoderError extends Error {}

export function defaultWorkers() {
  if (config.workers !== "auto") return config.workers;
  const bench = join(ROOT, "cache", "bench.json");
  const measured = existsSync(bench) ? JSON.parse(readFileSync(bench, "utf8")).recommendedWorkers : 4;
  // Each worker is Chrome + FFmpeg (~1 GB); leave two logical CPUs and most RAM to the user.
  const byMemory = Math.floor(os.freemem() / 2 ** 30 / 2);
  return Math.max(1, Math.min(measured, config.maxWorkers, os.availableParallelism() - 2, byMemory));
}

export function startEncoder(file, encoder, fps, options) {
  const child = lowPriority(spawn(tools().ffmpeg, [
    "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-",
    ...encoderArgs(encoder, fps, options), "-movflags", "+faststart", file,
  ], { stdio: ["pipe", "ignore", "pipe"], windowsHide: true }));
  let err = "";
  child.stderr.on("data", (d) => (err += d));
  child.stdin.on("error", () => {}); // reported through the exit code
  const done = new Promise((ok, fail) => {
    child.on("error", fail);
    child.on("close", (code) => (code === 0 ? ok() : fail(new EncoderError(`${encoder} failed (${code}): ${err.slice(-800)}`))));
  });
  done.catch(() => {});
  return {
    async write(buffer) {
      if (child.exitCode !== null) await done;
      if (!child.stdin.write(buffer)) await Promise.race([once(child.stdin, "drain"), done]);
    },
    async end() { child.stdin.end(); await done; },
    abort() { child.kill(); },
  };
}

async function renderSegment(renderer, job, size, fps, encoder, fast) {
  await renderer.load(job.path, size.width, size.height, fps);
  const partial = job.file.replace(/\.mp4$/, ".partial.mp4");
  const enc = startEncoder(partial, encoder, fps, { fast });
  try {
    for (let i = 0; i < job.frames; i++) await enc.write(await renderer.frame(i, "jpeg"));
    await enc.end();
  } catch (error) {
    enc.abort();
    rmSync(partial, { force: true });
    throw error;
  }
  // Only complete segments ever carry the cache name, so an interrupted run resumes cleanly.
  renameSync(partial, job.file);
}

export function segmentJobs(episode, profile, encoder, fps) {
  const size = config.profiles[profile];
  if (!size) throw new Error(`unknown profile "${profile}" (${Object.keys(config.profiles).join(", ")})`);
  const dir = join(ROOT, "cache", "segments", episode.id, profile);
  return episode.scenes.map((s) => {
    const key = JSON.stringify([size, fps, encoder, config.quality[encoder], s.frames]);
    const hash = sourceHash([s.path, join(ROOT, "src", "engine", "stage.js"), join(ROOT, "src", "player.html")], key);
    return { ...s, file: join(dir, `${s.name}-${hash}.mp4`), dir };
  });
}

async function renderJobs(jobs, size, fps, encoder, workers, fast, log) {
  const queue = jobs.filter((j) => !existsSync(j.file)).sort((a, b) => b.frames - a.frames);
  for (const j of jobs) if (!queue.includes(j)) log(`cached   ${j.name}`);
  if (!queue.length) return 0;
  let failure;
  const count = queue.length;
  const worker = async () => {
    const renderer = await openRenderer();
    try {
      for (let job; !failure && (job = queue.shift()); ) {
        const t0 = performance.now();
        await renderSegment(renderer, job, size, fps, encoder, fast);
        log(`rendered ${job.name} ${job.frames}f in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
      }
    } catch (error) {
      failure ??= error;
    } finally {
      await renderer.close();
    }
  };
  await Promise.all(Array.from({ length: Math.min(workers, count) }, worker));
  if (failure) throw failure;
  return count;
}

async function measureLoudness(wav) {
  const { I, TP, LRA } = config.loudness;
  const { err } = await run(tools().ffmpeg, ["-hide_banner", "-i", wav, "-af", `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:print_format=json`, "-f", "null", "-"]);
  const m = JSON.parse(err.slice(err.lastIndexOf("{"), err.lastIndexOf("}") + 1));
  return `loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
}

export async function mux(episode, jobs, profile, fps) {
  const out = join(ROOT, "output");
  mkdirSync(out, { recursive: true });
  const base = join(out, outputName(episode, profile));
  const wav = `${base}.wav`, list = join(jobs[0].dir, "concat.txt"), file = `${base}.mp4`;
  writeWav(wav, mix(episode, fps));
  writeFileSync(`${base}.cues.json`, JSON.stringify(cueSheet(episode, fps), null, 2));
  writeFileSync(list, jobs.map((j) => `file '${j.file.slice(j.dir.length + 1)}'\n`).join(""));
  await run(tools().ffmpeg, [
    "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-i", wav,
    "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", await measureLoudness(wav),
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", file,
  ]);
  return file;
}

export async function render(id, { profile = "full", encoder, workers, log = console.log } = {}) {
  const episode = await loadEpisode(id, config.fps);
  const { fps } = episode;
  const fast = profile === "preview";
  let chosen = pickEncoder(encoder ?? config.encoder);
  const n = workers ?? defaultWorkers();
  const attempt = async () => {
    const jobs = segmentJobs(episode, profile, chosen, fps);
    mkdirSync(jobs[0].dir, { recursive: true });
    log(`encoder=${chosen} workers=${n} frames=${episode.frames}`);
    const rendered = await renderJobs(jobs, config.profiles[profile], fps, chosen, n, fast, log);
    return { jobs, rendered };
  };
  const t0 = performance.now();
  let result;
  try {
    result = await attempt();
  } catch (error) {
    if (!(error instanceof EncoderError) || chosen === "libx264") throw error;
    log(`${error.message}\nfalling back to libx264`);
    chosen = "libx264";
    result = await attempt();
  }
  const file = await mux(episode, result.jobs, profile, fps);
  return { file, episode, encoder: chosen, workers: n, rendered: result.rendered, seconds: (performance.now() - t0) / 1000 };
}
