// Independent check of word onsets: the audio is assembled from separately synthesised words placed
// at known sample positions, so the truth does not come from the aligner.
import { join } from "node:path";
import { openNarrator } from "../tts/index.mjs";
import { readWav, writeWav } from "../tts/wav.mjs";
import { alignLines, openRecognizer } from "./index.mjs";

const RATE = 48000, FRAME = RATE / 30;
export const SENTENCES = [
  "Hôm nay chúng ta tìm hiểu về đại dương",
  "Mặt trời mọc ở phía đông mỗi buổi sáng",
  "Nước sôi khi nhiệt độ đủ cao",
  "Con người đã bay lên mặt trăng",
  "Cây xanh tạo ra khí oxy cho chúng ta",
  "Sông Mê Kông chảy qua nhiều nước",
  "Giá gạo tăng mạnh trong năm qua",
  "Máy tính xử lý dữ liệu rất nhanh",
];

/** The word without the silence around it: between the first and last sample above 1% of its peak. */
function bare(samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const loud = (s) => Math.abs(s) > peak * 0.01;
  const a = samples.findIndex(loud), b = samples.findLastIndex(loud);
  return samples.subarray(a, b + 1);
}

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];
export function errorStats(errorsInSamples) {
  const sorted = errorsInSamples.map((e) => Math.abs(e) / FRAME).sort((a, b) => a - b);
  const round = (v) => Math.round(v * 1000) / 1000;
  return { words: sorted.length, medianFrames: round(quantile(sorted, 0.5)), p95Frames: round(quantile(sorted, 0.95)), maxFrames: round(sorted.at(-1)), unit: "frame ở 30 fps (1600 mẫu)" };
}

/** `gaps`: [min, max] seconds of silence between words. Deterministic for the same voice. */
export async function measureAlignment({ dir, gaps = [0.12, 0.4], sentences = SENTENCES, narrator, recognizer, method } = {}) {
  const ownNarrator = narrator ? null : await openNarrator({ device: "CPU_ONLY", cacheDir: join(dir, "cache") });
  const ownRecognizer = recognizer || method === "estimated" ? null : await openRecognizer();
  narrator ??= ownNarrator;
  recognizer ??= ownRecognizer;
  try {
    const errors = [], rows = [];
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (const [s, sentence] of sentences.entries()) {
      const parts = [], truth = [];
      let at = Math.round(RATE * 0.2);
      for (const [w, word] of sentence.split(" ").entries()) {
        const clip = await narrator.speak({ lineId: `w-${s}-${w}`, displayText: word, spokenText: word });
        const samples = bare(readWav(clip.file).samples);
        if (w) at += Math.round(RATE * (gaps[0] + random() * (gaps[1] - gaps[0])));
        truth.push(at);
        parts.push([at, samples]);
        at += samples.length;
      }
      const audio = new Int16Array(at + Math.round(RATE * 0.2));
      for (const [from, samples] of parts) audio.set(samples, from);
      const file = join(dir, `concat-${s}-${Math.round(gaps[1] * 1000)}.wav`);
      writeWav(file, audio);
      const [result] = await alignLines([{ lineId: `a-${s}`, file, displayText: sentence, spokenText: sentence }], { recognizer, method });
      const error = result.words.map((w, i) => w.start - truth[i]);
      errors.push(...error);
      rows.push({ sentence, file, method: result.method, coverage: result.coverage, errorFrames: error.map((e) => Math.round((e / FRAME) * 100) / 100) });
    }
    return { gapsSeconds: gaps, ...errorStats(errors), rows };
  } finally {
    await ownNarrator?.close();
    await ownRecognizer?.close();
  }
}
