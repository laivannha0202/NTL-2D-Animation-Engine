// Scene segments drawn by parallel Chrome workers, cached by content hash, then concatenated
// and muxed. A frame depends only on its index, so the workers share the frames of one scene
// and a single encoder takes them in order: the same bytes as one worker, with no seams.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { join } from "node:path";
import os from "node:os";
import { ENCODERS, ROOT, config, tools, run, lowPriority, encoderArgs, encoderWorks, pickEncoder } from "./env.mjs";
import { acquireWhenFree, hashFile, partialOf, replaceFile, sweep, writeJson, writeWhole } from "./files.mjs";
import { assertClip } from "./lock.mjs";
import { loadEpisode, sourceHash, outputName } from "./episode.mjs";
import { openRenderer } from "./chrome.mjs";
import { mix, writeWav, cueSheet } from "./audio.mjs";
import { master } from "./master.mjs";

export class EncoderError extends Error {}

// Each worker is Chrome (~1 GB); half of what is free stays with the user.
export const workersFor = (freeGB) => Math.max(1, Math.floor(freeGB / 2));
export function defaultWorkers() {
  if (config.workers !== "auto") return config.workers;
  const bench = join(ROOT, "cache", "bench.json");
  const measured = existsSync(bench) ? JSON.parse(readFileSync(bench, "utf8")).recommendedWorkers : 4;
  // Two logical CPUs are left to the user.
  return Math.max(1, Math.min(measured, config.maxWorkers, os.availableParallelism() - 2, workersFor(os.freemem() / 2 ** 30)));
}

const seconds = (ms) => new Promise((ok) => setTimeout(ok, ms * 1000).unref());

export function startEncoder(file, encoder, fps, { timeout = config.timeouts.encoder, ...options } = {}) {
  const child = lowPriority(spawn(tools().ffmpeg, [
    "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-",
    ...encoderArgs(encoder, fps, options), "-movflags", "+faststart", file,
  ], { stdio: ["pipe", "ignore", "pipe"], windowsHide: true }));
  let err = "", taken = 0;
  child.stderr.on("data", (d) => (err += d));
  child.stdin.on("error", () => {}); // reported through the exit code
  const done = new Promise((ok, fail) => {
    child.on("error", (error) => fail(new EncoderError(`${encoder} did not start: ${error.message}`)));
    child.on("close", (code) => (code === 0 ? ok() : fail(new EncoderError(`${encoder} failed (${code}): ${err.slice(-800)}`))));
  });
  done.catch(() => {});
  const abort = async () => {
    // FFmpeg reading a pipe only notices a signal on some systems: take its input away first.
    child.stdin.destroy();
    child.kill("SIGKILL");
    await Promise.race([done.catch(() => {}), seconds(config.timeouts.close)]);
  };
  const within = async (work, what) => {
    let timer;
    const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new EncoderError(`${encoder} stalled: ${what} took over ${timeout}s`)), timeout * 1000); });
    try {
      return await Promise.race([work, late]);
    } finally {
      clearTimeout(timer);
    }
  };
  return {
    pid: child.pid,
    async write(buffer) {
      // The last gate of the production lock: whoever calls, no more than a clip comes out.
      if (++taken % fps === 1 || fps === 1) assertClip(taken / fps, "đoạn đang mã hóa");
      if (child.exitCode !== null) await done;
      if (child.stdin.write(buffer)) return;
      // A broken pipe means FFmpeg died: report why it did, not the pipe.
      await within(Promise.race([once(child.stdin, "drain"), done]).catch(async (error) => {
        await done;
        throw error;
      }), "a frame");
    },
    async end() { child.stdin.end(); await within(done, "finishing the file"); },
    abort,
  };
}

const RETRIES = 2;

// One browser worker. It is opened on first use, and replaced when it dies or hangs.
export function renderSlot(open = openRenderer) {
  let renderer = null, loaded = null;
  const close = async () => {
    const old = renderer;
    renderer = loaded = null;
    await old?.close();
  };
  return {
    async frame(path, i, size, fps, extra) {
      for (let attempt = 0; ; attempt++) {
        try {
          renderer ??= await open();
          const key = `${path}|${size.width}x${size.height}@${fps}|${JSON.stringify(extra ?? null)}`;
          if (loaded !== key) {
            await renderer.load(path, size.width, size.height, fps, extra);
            loaded = key;
          }
          return await renderer.frame(i, "jpeg");
        } catch (error) {
          // A scene bug fails the same way again; a dead browser does not.
          if ((renderer && !renderer.dead) || attempt >= RETRIES) throw error;
          await close();
        }
      }
    },
    close,
  };
}

// Draw frames 0..count-1 on every slot and hand them to `write` strictly in order. At most
// a few frames per worker wait in memory.
export async function drawInOrder(slots, path, count, size, fps, write, extra) {
  const ready = new Map(), waiting = [];
  let next = 0, written = 0, failure, chain = Promise.resolve();
  const wake = () => waiting.splice(0).forEach((ok) => ok());
  const fail = (error) => { failure ??= error; wake(); };
  const flush = () => (chain = chain.then(async () => {
    while (!failure && ready.has(written)) {
      await write(ready.get(written));
      ready.delete(written++);
      wake();
    }
  }).catch(fail));
  await Promise.all(slots.map(async (slot) => {
    try {
      while (!failure && next < count) {
        if (next - written >= slots.length * 4) {
          await new Promise((ok) => waiting.push(ok));
          continue;
        }
        const i = next++;
        ready.set(i, await slot.frame(path, i, size, fps, extra));
        flush();
      }
    } catch (error) {
      fail(error);
    }
  }));
  await chain;
  if (failure) throw failure;
}

// A finished segment carries the hash of its bytes: one that was cut short, damaged or edited
// is not a cache hit but a scene to render again.
const seal = hashFile;
const sealOf = (file) => `${file}.sha256`;
export function cachedSegment(file) {
  if (!existsSync(file) || !existsSync(sealOf(file))) return false;
  return readFileSync(sealOf(file), "utf8").trim() === seal(file);
}

// Partial files of a run that no longer exists.
export const sweepPartials = (dir) => sweep(dir, (name) => name.includes(".partial."));

export async function renderSegment(slots, job, size, fps, encoder, fast, progress) {
  assertClip(job.frames / fps, `cảnh ${job.name ?? ""}`.trim());
  const partial = partialOf(job.file);
  const enc = startEncoder(partial, encoder, fps, { fast });
  let done = 0;
  try {
    await drawInOrder(slots, job.path, job.frames, size, fps, async (frame) => {
      await enc.write(frame);
      progress?.(++done, job.frames);
    }, job.extra);
    await enc.end();
  } catch (error) {
    await enc.abort();
    rmSync(partial, { force: true, maxRetries: 10, retryDelay: 100 });
    throw error;
  }
  // Only complete segments ever carry the cache name, so an interrupted run resumes cleanly.
  // Sealed by what this run made, so two runs of the same scene cannot seal each other's bytes.
  const own = seal(partial);
  rmSync(sealOf(job.file), { force: true });
  replaceFile(partial, job.file);
  writeWhole(sealOf(job.file), own);
}

export function segmentJobs(episode, profile, encoder, fps) {
  const size = config.profiles[profile];
  if (!size) throw new Error(`unknown profile "${profile}" (${Object.keys(config.profiles).join(", ")})`);
  const dir = join(episode.segments ?? join(ROOT, "cache", "segments", episode.id), profile);
  return episode.scenes.map((s) => {
    // Everything the page is told besides the code it runs.
    const { previous, ...told } = s.extra ?? {};
    const key = JSON.stringify([size, fps, encoderArgs(encoder, fps, { fast: profile === "preview" }), s.frames, told]);
    // A dissolve draws the scene before it too.
    const hash = sourceHash([s.path, ...(previous ? [previous] : []), join(ROOT, "src", "engine", "stage.js"), join(ROOT, "src", "player.html")], key);
    return { ...s, file: join(dir, `${s.name}-${hash}.mp4`), dir };
  });
}

async function renderJobs(jobs, size, fps, encoder, workers, fast, log, stats) {
  const queue = jobs.filter((j) => !cachedSegment(j.file));
  for (const j of jobs) if (!queue.includes(j)) log(`cached   ${j.name}`);
  stats.cached = jobs.length - queue.length;
  if (!queue.length) return 0;
  const slots = Array.from({ length: workers }, () => renderSlot());
  const watch = setInterval(() => { stats.minFreeGB = Math.min(stats.minFreeGB, os.freemem() / 2 ** 30); }, 500);
  try {
    for (const job of queue) {
      // Short of memory: fewer workers, never a poorer picture. Open browsers already count.
      const fit = workersFor(os.freemem() / 2 ** 30 + 2 * slots.length);
      if (fit < slots.length) { log(`memory is short: ${fit} worker(s) from here`); await Promise.all(slots.splice(fit).map((slot) => slot.close())); }
      const t0 = performance.now();
      const show = process.stderr.isTTY && ((n, of) => n % 15 === 0 && process.stderr.write(`\r${job.name} ${n}/${of}  `));
      await renderSegment(slots, job, size, fps, encoder, fast, show || undefined);
      if (show) process.stderr.write("\r");
      const took = (performance.now() - t0) / 1000;
      stats.segments.push({ name: job.name, frames: job.frames, seconds: Math.round(took * 10) / 10, workers: slots.length });
      log(`rendered ${job.name} ${job.frames}f in ${took.toFixed(1)}s`);
    }
  } finally {
    clearInterval(watch);
    await Promise.all(slots.map((slot) => slot.close()));
  }
  return queue.length;
}

export async function mux(episode, jobs, profile, fps) {
  assertClip(episode.frames / fps, `phim ${episode.id ?? ""}`.trim());
  const out = episode.out ?? join(ROOT, "output");
  mkdirSync(out, { recursive: true });
  const base = join(out, outputName(episode, profile)), file = `${base}.mp4`;
  const wav = partialOf(`${base}.wav`), aac = partialOf(`${base}.m4a`), list = partialOf(join(jobs[0].dir, "concat.txt")), partial = partialOf(file);
  try {
    const mixed = mix(episode, fps);
    writeWav(wav, mixed);
    if (episode.keepStems) for (const [name, stem] of Object.entries(mixed.stems)) writeWav(`${base}.stem-${name}.wav`, stem);
    const mastered = await master(wav, aac, episode.loudness);
    writeFileSync(list, jobs.map((j) => `file '${j.file.slice(j.dir.length + 1)}'\n`).join(""));
    await run(tools().ffmpeg, [
      "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-i", aac,
      "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "+faststart", partial,
    ]);
    // The old film stays in place until the new one is whole; film, sound and records change
    // hands together, so two runs of one film never leave a mixture.
    const release = await acquireWhenFree(`output-${createHash("sha256").update(base).digest("hex").slice(0, 16)}`);
    try {
      replaceFile(partial, file);
      replaceFile(wav, `${base}.wav`);
      writeJson(`${base}.cues.json`, cueSheet(episode, fps));
      writeJson(`${base}.master.json`, mastered);
    } finally { release(); }
  } finally {
    for (const f of [wav, aac, partial, list]) rmSync(f, { force: true });
  }
  return file;
}

function checkResources() {
  const { bavail, bsize } = statfsSync(ROOT), free = (bavail * bsize) / 2 ** 30;
  if (free < config.minFreeGB) throw new Error(`only ${free.toFixed(1)} GB free on the project disk; ${config.minFreeGB} GB needed (config "minFreeGB")`);
  tools(); // names the missing program before any work starts
}

/** `source`: the id of an episode, or an episode already loaded (as a knowledge video is). */
export async function render(source, { profile = "full", encoder, workers, mode, quality, debug, log = console.log } = {}) {
  const episode = typeof source === "string" ? await loadEpisode(source, config.fps, { profile, mode, quality, debug }) : source, { id, fps } = episode;
  assertClip(episode.frames / fps, `dựng ${id} (${profile})`);
  checkResources();
  const fast = profile === "preview";
  let chosen = pickEncoder(encoder ?? config.encoder);
  const n = workers ?? defaultWorkers();
  const failed = [], stats = { segments: [], cached: 0, minFreeGB: os.freemem() / 2 ** 30 }, cpu0 = os.cpus();
  const attempt = async () => {
    const jobs = segmentJobs(episode, profile, chosen, fps);
    mkdirSync(jobs[0].dir, { recursive: true });
    sweepPartials(jobs[0].dir);
    log(`mode=${episode.mode}${episode.render ? `/${episode.render.quality}` : ""} encoder=${chosen} workers=${n} frames=${episode.frames}`);
    const rendered = await renderJobs(jobs, config.profiles[profile], fps, chosen, n, fast, log, stats);
    return { jobs, rendered };
  };
  const t0 = performance.now();
  let result;
  while (!result) {
    try {
      result = await attempt();
    } catch (error) {
      failed.push(chosen);
      const next = ENCODERS.find((e) => !failed.includes(e) && ENCODERS.indexOf(e) > ENCODERS.indexOf(chosen) && encoderWorks(e));
      if (!(error instanceof EncoderError) || !next) throw error;
      log(`${error.message}\nfalling back to ${next}`);
      chosen = next;
    }
  }
  const drawn = (performance.now() - t0) / 1000, file = await mux(episode, result.jobs, profile, fps), seconds = (performance.now() - t0) / 1000;
  const sum = (list, pick) => list.reduce((all, c) => all + pick(c.times), 0), every = (times) => Object.values(times).reduce((a, b) => a + b, 0), cpu1 = os.cpus(), busy = 1 - (sum(cpu1, (x) => x.idle) - sum(cpu0, (x) => x.idle)) / Math.max(1, sum(cpu1, every) - sum(cpu0, every));
  const summary = { episode: id, profile, mode: episode.mode, quality: episode.render?.quality ?? null, encoder: chosen, workers: n, frames: episode.frames, seconds: Math.round(seconds * 10) / 10, pictureSeconds: Math.round(drawn * 10) / 10, soundSeconds: Math.round((seconds - drawn) * 10) / 10, cpuPercent: Math.round(busy * 100), minFreeGB: Math.round(stats.minFreeGB * 10) / 10, cached: stats.cached, segments: stats.segments };
  // A run that found everything in the cache says nothing about the cost of the film.
  if (stats.segments.length) writeJson(file.replace(/\.mp4$/, ".render.json"), summary);
  return { file, sha256: hashFile(file), episode, encoder: chosen, workers: n, rendered: result.rendered, seconds, stats: summary };
}
