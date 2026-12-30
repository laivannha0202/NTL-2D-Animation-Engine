// What this machine is best at, measured on eight seconds of made-up graphics: encoder and number
// of workers. Writes cache/bench.json, which the renderer reads, and quality/v4/benchmark.json.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import { ROOT, config, workFolder } from "./env.mjs";
import { encoderBench, measure } from "./bench.mjs";
import { openRenderer } from "./chrome.mjs";
import { hashFile, writeJson } from "./files.mjs";
import { renderSegment, renderSlot } from "./render.mjs";
import { resolveRender } from "../src/engine/modes.js";

const LABEL = "DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ", FRAMES = 240, FPS = 30;
const SHOT = {
  id: "bench", duration: FRAMES / FPS, type: "statistics", style: "clean-documentary", watermark: LABEL, source: "Nguồn: dữ liệu mô phỏng", transition: { in: "fade" }, camera: { type: "still" },
  layers: [{ id: "head", component: "title", props: { text: "Bài đo tốc độ dựng hình" }, cues: [] }, { id: "main", component: "barChart", props: { unit: "%", series: ["A", "B", "C", "D", "E"].map((label, i) => ({ id: label, label: `Mẫu ${label}`, value: 20 + i * 5 })) }, cues: [{ t: 3, action: "highlight", target: "C" }] }],
};

export async function benchmark({ counts = [1, 2, 4, 6, 8], log = console.log } = {}) {
  const dir = workFolder("bench", "v4"), path = join(ROOT, "src", "graphics", "shot.js"), size = config.profiles.full, extra = { data: SHOT, render: resolveRender({ mode: "2.5d", quality: "high" }) };
  try {
    const renderer = await openRenderer(), sample = 90;
    try { await renderer.load(path, size.width, size.height, FPS, extra); for (let i = 0; i < sample; i++) writeFileSync(join(dir, `f${String(i).padStart(5, "0")}.png`), await renderer.frame(i * 2)); } finally { await renderer.close(); }
    const encoders = await encoderBench(dir, sample, FPS);
    for (const e of encoders) log(e.ok ? `${e.encoder}: ${e.fps} fps, SSIM ${e.ssim}, PSNR ${e.psnr} dB, ${e.sizeMB} MB` : `${e.encoder}: không dùng được`);
    const { encoder } = encoders.find((e) => e.ok), workers = [];
    for (const n of counts.filter((c) => c <= os.availableParallelism())) {
      const file = join(dir, `w${n}.mp4`), m = await measure(async () => { const slots = Array.from({ length: n }, () => renderSlot()); try { await renderSegment(slots, { path, extra, frames: FRAMES, file, name: "bench" }, size, FPS, encoder); } finally { await Promise.all(slots.map((s) => s.close())); } });
      workers.push({ workers: n, fps: Math.round((FRAMES / m.seconds) * 10) / 10, seconds: Math.round(m.seconds * 100) / 100, cpuPercent: m.cpu, ramMB: m.ramMB, sha256: hashFile(file) });
      log(`${n} worker: ${workers.at(-1).fps} fps, CPU ${m.cpu}%, RAM ${m.ramMB} MB`);
    }
    // Fewer workers when more bring less than a twentieth: the machine stays usable.
    const top = Math.max(...workers.map((w) => w.fps)), best = workers.find((w) => w.fps >= top * 0.95);
    const result = { at: new Date().toISOString(), machine: { cpu: os.cpus()[0].model.trim(), system: `${os.type()} ${os.release()}` }, load: os.loadavg()[0], fixture: `${FRAMES} frame 1920x1080, biểu đồ cột`, encoders, workers, chosen: { encoder, workers: best.workers } };
    mkdirSync(join(ROOT, "cache"), { recursive: true });
    writeJson(join(ROOT, "quality", "v4", "benchmark.json"), result);
    writeJson(join(ROOT, "cache", "bench.json"), { ...result, recommendedWorkers: best.workers });
    return result.chosen;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
