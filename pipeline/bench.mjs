// Measures encoder quality/speed and the best worker count on real episode frames.
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import { ROOT, config, tools, run, encoderArgs, encoderWorks } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { openRenderer } from "./chrome.mjs";
import { startEncoder } from "./render.mjs";

const cpuTimes = () => os.cpus().reduce((a, c) => ({ idle: a.idle + c.times.idle, all: a.all + Object.values(c.times).reduce((x, y) => x + y, 0) }), { idle: 0, all: 0 });

async function measure(work) {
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

async function encoderBench(dir, frames, fps) {
  // Lossless reference so every encoder is compared with the same pixels.
  const ref = join(dir, "ref.mkv");
  await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-i", join(dir, "f%05d.png"),
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "ffv1", ref]);
  const results = [];
  for (const encoder of ["h264_qsv", "libx264"]) {
    if (!encoderWorks(encoder)) { results.push({ encoder, ok: false }); continue; }
    const out = join(dir, `${encoder}.mp4`);
    const m = await measure(() => run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-i", join(dir, "f%05d.png"), ...encoderArgs(encoder, fps), out]));
    const q = (await run(tools().ffmpeg, ["-hide_banner", "-nostats", "-i", out, "-i", ref, "-lavfi",
      // Re-stamp by frame number: MKV's millisecond timestamps would otherwise pair neighbouring frames.
      `[0:v]settb=1/${fps},setpts=N,split[a][b];[1:v]settb=1/${fps},setpts=N,split[c][d];[a][c]ssim;[b][d]libvmaf=n_threads=8`, "-f", "null", "-"])).err;
    results.push({
      encoder, ok: true, fps: +(frames / m.seconds).toFixed(1), seconds: +m.seconds.toFixed(2), cpuPercent: m.cpu, ramMB: m.ramMB,
      sizeMB: +(statSync(out).size / 1e6).toFixed(2), ssim: Number(q.match(/All:([\d.]+)/)?.[1]), vmaf: Number(q.match(/VMAF score: ([\d.]+)/)?.[1]),
    });
  }
  return results;
}

export async function bench(id, { counts = [1, 2, 3, 4, 6], framesPerWorker = 75, log = console.log } = {}) {
  const fps = config.fps;
  const episode = await loadEpisode(id, fps);
  const dir = join(ROOT, "cache", "bench");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const size = config.profiles.full;
  const scene = episode.scenes.reduce((a, b) => (b.frames > a.frames ? b : a));

  const renderer = await openRenderer();
  const sample = Math.min(150, scene.frames);
  try {
    await renderer.load(scene.path, size.width, size.height, fps);
    for (let i = 0; i < sample; i++) writeFileSync(join(dir, `f${String(i).padStart(5, "0")}.png`), await renderer.frame(i));
  } finally {
    await renderer.close();
  }
  const encoders = await encoderBench(dir, sample, fps);
  for (const r of encoders) log(JSON.stringify(r));
  const encoder = encoders[0].ok ? "h264_qsv" : "libx264";

  // Fixed total work split over n workers, so each row is comparable.
  const total = framesPerWorker * 4;
  const workers = [];
  for (const n of counts) {
    const m = await measure(async () => {
      const outcomes = await Promise.allSettled(Array.from({ length: n }, async (_, w) => {
        const r = await openRenderer();
        try {
          await r.load(scene.path, size.width, size.height, fps);
          const enc = startEncoder(join(dir, `w${w}.mp4`), encoder, fps);
          const share = Math.ceil(total / n);
          try {
            for (let i = 0; i < share; i++) await enc.write(await r.frame((w * share + i) % scene.frames, "jpeg"));
            await enc.end();
          } finally {
            enc.abort();
          }
        } finally {
          await r.close();
        }
      }));
      const failed = outcomes.find((o) => o.status === "rejected");
      if (failed) throw failed.reason;
    });
    const row = { workers: n, fps: +((Math.ceil(total / n) * n) / m.seconds).toFixed(1), cpuPercent: m.cpu, ramMB: m.ramMB };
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
