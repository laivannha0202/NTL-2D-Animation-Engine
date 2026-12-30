// Measured, not assumed: start-up, cache, real-time factor, first audio, memory, thread and worker counts.
import { rmSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join } from "node:path";
import { ROOT } from "../env.mjs";
import { writeJson } from "../learning/history.mjs";
import { openNarrator } from "./index.mjs";

const SENTENCES = [
  "Đại dương hấp thụ phần lớn lượng nhiệt dư thừa của Trái Đất.",
  "Tổng vốn đầu tư lên tới 3,7 nghìn tỷ USD trong giai đoạn 2010-2025.",
  "Bạn có biết vì sao bầu trời lại có màu xanh không?",
  "Khi mực nước biển dâng lên, những vùng đất thấp ven bờ sẽ bị ngập trước, và hàng triệu người có thể phải tìm nơi ở mới.",
];
const since = (t) => (performance.now() - t) / 1000;
const round = (v) => Math.round(v * 1000) / 1000;

/** `workers` narrators share the sentences, `threads` each. Every run starts with an empty cache. */
async function run({ device, threads, workers, sentences, cacheDir }) {
  rmSync(cacheDir, { recursive: true, force: true });
  let t = performance.now();
  const narrators = await Promise.all(Array.from({ length: workers }, (_, i) => openNarrator({ device, threads, cacheDir: join(cacheDir, `${i}`) })));
  try {
    const coldStartSeconds = since(t);
    t = performance.now();
    let audio = 0;
    await Promise.all(narrators.map(async (narrator, w) => {
      for (let i = w; i < sentences.length; i += workers) {
        const clip = await narrator.speak({ lineId: `b-${i}`, displayText: sentences[i] });
        audio += clip.samples / 48000;
      }
    }));
    const wall = since(t);
    const peaks = await Promise.all(narrators.map(async (n) => (await n.stats()).peakRssBytes));
    return { backend: narrators[0].backend, workers, threadsPerWorker: narrators[0].info.threads, coldStartSeconds: round(coldStartSeconds), sentences: sentences.length, audioSeconds: round(audio), wallSeconds: round(wall), rtf: round(wall / audio), peakRssMB: Math.round(peaks.reduce((a, b) => a + b, 0) / 2 ** 20) };
  } finally {
    await Promise.all(narrators.map((n) => n.close()));
  }
}

export async function bench({ device = "CPU_ONLY", out = join(ROOT, "quality", "v4", "tts-bench.json"), threads = [1, 2, 4, 6], workers = [1, 2, 4], log = console.log } = {}) {
  const cacheDir = join(ROOT, "cache", "tts-bench");
  // Warm figures and cache hit against miss, in one long-lived narrator.
  rmSync(cacheDir, { recursive: true, force: true });
  let t = performance.now();
  const narrator = await openNarrator({ device, cacheDir });
  const main = { coldStartSeconds: round(since(t)), loadSecondsInWorker: round(narrator.info.loadSeconds), backend: narrator.backend, threads: narrator.info.threads, versions: narrator.info.versions };
  try {
    const clips = [];
    for (const [i, text] of SENTENCES.entries()) {
      t = performance.now();
      const miss = await narrator.speak({ lineId: `m-${i}`, displayText: text });
      const missSeconds = since(t);
      t = performance.now();
      const hit = await narrator.speak({ lineId: `h-${i}`, displayText: text });
      clips.push({ audioSeconds: round(miss.samples / 48000), missSeconds: round(missSeconds), hitSeconds: round(since(t)), rtf: round(miss.rtf), hitCached: hit.cached });
    }
    main.warm = clips;
    main.firstAudioSeconds = round((await narrator.firstAudio(SENTENCES[0])).firstAudioSeconds);
    main.peakRssMB = Math.round((await narrator.stats()).peakRssBytes / 2 ** 20);
  } finally {
    await narrator.close();
  }
  const threadRuns = [], workerRuns = [];
  for (const n of threads) {
    threadRuns.push(await run({ device, threads: n, workers: 1, sentences: SENTENCES, cacheDir }));
    log(`luồng ${n}: RTF ${threadRuns.at(-1).rtf}`);
  }
  const many = [...SENTENCES, ...SENTENCES.map((s) => `Tiếp theo. ${s}`)];
  for (const n of workers) {
    workerRuns.push(await run({ device, threads: Math.max(1, Math.floor(6 / n)), workers: n, sentences: many, cacheDir }));
    log(`worker ${n}: RTF ${workerRuns.at(-1).rtf}, RAM ${workerRuns.at(-1).peakRssMB} MB`);
  }
  rmSync(cacheDir, { recursive: true, force: true });
  const report = { measuredAt: new Date().toISOString(), host: { cpu: cpus()[0].model, logicalCpus: cpus().length, ramGB: Math.round(totalmem() / 2 ** 30), platform: process.platform }, device, ...main, threadRuns, workerRuns,
    notMeasured: ["GPU/VRAM: môi trường TTS không có torch CUDA, nên chưa đo giọng đọc trên GPU", "Chạy batch > 1: đường ONNX CPU sinh từng câu một"] };
  writeJson(out, report);
  return report;
}
