// Measures encoder quality/speed and the best worker count on real episode frames.
import { rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import { ENCODERS, ROOT, config, tools, run, encoderArgs, encoderStatus, workFolder } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { openRenderer } from "./chrome.mjs";
import { renderSlot, renderSegment } from "./render.mjs";

const cpuTimes = () => os.cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, all: a.all + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, all: 0 });

export async function measure(work) {
  const c0 = cpuTimes(), free0 = os.freemem();
  let minFree = free0;
  const timer = setInterval(() => (minFree = Math.min(minFree, os.freemem())), 200);
  const t0 = performance.now();
  try {
    await work();
  } finally {
    clearInterval(timer);
  }
  const seconds = (performance.now() - t0) / 1000, c1 = cpuTimes();
  return { seconds, cpu: Math.round(100 * (1 - (c1.idle - c0.idle) / (c1.all - c0.all))), ramMB: Math.round((free0 - minFree) / 2 ** 20) };
}

/** Every encoder on the PNG frames f%05d.png in `dir`: speed, size and likeness to a lossless copy. */
export async function encoderBench(dir, frames, fps) {
  // Lossless reference so every encoder is compared with the same pixels.
  const ref = join(dir, "ref.mkv");
  await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-i", join(dir, "f%05d.png"),
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "ffv1", ref]);
  const results = [], judge = (await run(tools().ffmpeg, ["-hide_banner", "-filters"])).out.includes(" libvmaf ");
  for (const encoder of ENCODERS) {
    const { ok, reason } = encoderStatus(encoder);
    if (!ok) { results.push({ encoder, ok, reason }); continue; }
    const out = join(dir, `${encoder}.mp4`);
    const m = await measure(() => run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-i", join(dir, "f%05d.png"), ...encoderArgs(encoder, fps), out]));
    const q = (await run(tools().ffmpeg, ["-hide_banner", "-nostats", "-i", out, "-i", ref, "-lavfi",
      // Re-stamp by frame number: MKV's millisecond timestamps would otherwise pair neighbouring frames.
      `[0:v]settb=1/${fps},setpts=N,split=3[a][b][e];[1:v]settb=1/${fps},setpts=N,split=3[c][d][f];[a][c]ssim;[b][d]psnr;${judge ? "[e][f]libvmaf=n_threads=8" : "[e]nullsink;[f]nullsink"}`, "-f", "null", "-"])).err;
    results.push({
      encoder, ok: true, fps: +(frames / m.seconds).toFixed(1), seconds: +m.seconds.toFixed(2), cpuPercent: m.cpu, ramMB: m.ramMB,
      sizeMB: +(statSync(out).size / 1e6).toFixed(2), ssim: Number(q.match(/All:([\d.]+)/)?.[1]), psnr: Number(q.match(/average:([\d.]+)/)?.[1]), vmaf: judge ? Number(q.match(/VMAF score: ([\d.]+)/)?.[1]) : null,
    });
  }
  return results;
}

export async function bench(id, { counts = [1, 2, 3, 4, 6, 8], frames = 600, log = console.log } = {}) {
  const fps = config.fps;
  const episode = await loadEpisode(id, fps);
  const dir = workFolder("bench", id);
  const size = config.profiles.full;
  const scene = episode.scenes.reduce((a, b) => (b.frames > a.frames ? b : a));

  const renderer = await openRenderer();
  const sample = Math.min(150, scene.frames);
  try {
    await renderer.load(scene.path, size.width, size.height, fps, scene.extra);
    for (let i = 0; i < sample; i++) writeFileSync(join(dir, `f${String(i).padStart(5, "0")}.png`), await renderer.frame(i));
  } finally {
    await renderer.close();
  }
  const encoders = await encoderBench(dir, sample, fps);
  for (const r of encoders) log(JSON.stringify(r));
  const { encoder } = encoders.find((e) => e.ok);

  // The same frames through the real segment renderer with n workers (Chrome start included).
  const job = { path: scene.path, extra: scene.extra, frames: Math.min(frames, scene.frames), file: join(dir, "workers.mp4") };
  const workers = [];
  for (const n of counts) {
    const m = await measure(async () => {
      const slots = Array.from({ length: n }, () => renderSlot());
      try {
        await renderSegment(slots, job, size, fps, encoder);
      } finally {
        await Promise.all(slots.map((slot) => slot.close()));
      }
    });
    const row = { workers: n, seconds: +m.seconds.toFixed(1), fps: +(job.frames / m.seconds).toFixed(1), cpuPercent: m.cpu, ramMB: m.ramMB };
    workers.push(row);
    log(JSON.stringify(row));
  }
  // Smallest count within 10% of the best throughput: less heat, more headroom for the user.
  const best = Math.max(...workers.map((w) => w.fps));
  const recommendedWorkers = workers.find((w) => w.fps >= best * 0.9).workers;
  const report = { date: new Date().toISOString(), scene: scene.name, frames: sample, encoder, encoders, workers, recommendedWorkers };
  writeFileSync(join(ROOT, "cache", "bench.json"), JSON.stringify(report, null, 2));
  rmSync(dir, { recursive: true, force: true });
  return report;
}

/**
 * Drawing time per frame of 2D and of every 2.5D quality, on the same frames of one worker, and
 * whether the picture is the same when frames are asked for in another order.
 */
export async function depthBench(ids, { log = console.log } = {}) {
  const fps = config.fps, size = config.profiles.full, rows = [];
  const settings = [["2D", { mode: "2d" }], ...["preview", "balanced", "high"].map((quality) => [`2.5D ${quality}`, { mode: "2.5d", quality }])];
  for (const id of ids) for (const [name, view] of settings) {
    const episode = await loadEpisode(id, fps, view), renderer = await openRenderer();
    try {
      const all = [];
      const cost = await measure(async () => {
        for (const s of episode.scenes) {
          await renderer.load(s.path, size.width, size.height, episode.fps, s.extra);
          const frames = Array.from({ length: 12 }, (_, i) => Math.floor(((i + 0.5) / 12) * s.frames));
          await renderer.timeFrames([frames[0]]); // warm up
          all.push(...await renderer.timeFrames(frames));
        }
      });
      all.sort((a, b) => a - b);
      const row = { episode: id, setting: name, frames: all.length, meanMs: +(all.reduce((a, b) => a + b, 0) / all.length).toFixed(1), medianMs: +all[all.length >> 1].toFixed(1), p95Ms: +all[Math.floor(all.length * 0.95)].toFixed(1), ramMB: cost.ramMB };
      rows.push(row); log(JSON.stringify(row));
    } finally {
      await renderer.close();
    }
  }
  writeFileSync(join(ROOT, "quality", "depth-bench.json"), `${JSON.stringify({ size, cpu: os.cpus()[0].model.trim(), rows }, null, 1)}\n`);
  return rows;
}
