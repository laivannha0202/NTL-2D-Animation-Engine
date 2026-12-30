// What can be checked about a synthesised clip without anyone listening to it.
import { BLOCKING } from "../issues.mjs";
import { envelope, readWav } from "./wav.mjs";

const RATE = 48000;

/** Syllables to be spoken: one per Vietnamese word, roughly one per vowel group of anything else. */
export function syllables(spokenText) {
  let n = 0;
  for (const word of spokenText.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []) {
    const groups = word.normalize("NFD").replace(/\p{M}/gu, "").match(/[aeiouy]+/g)?.length ?? 1;
    n += Math.max(1, groups);
  }
  return n;
}

/** Median fundamental frequency of the voiced frames (autocorrelation on an 8 kHz copy), or null. */
export function f0Median(samples, rate = RATE) {
  const step = Math.round(rate / 8000);
  const x = new Float64Array(Math.floor(samples.length / step));
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let j = 0; j < step; j++) s += samples[i * step + j];
    x[i] = s / step / 32768;
  }
  const sr = rate / step, size = Math.round(sr * 0.04), min = Math.floor(sr / 400), max = Math.ceil(sr / 70), found = [];
  for (let at = 0; at + size + max < x.length; at += size >> 1) {
    let energy = 0;
    for (let i = 0; i < size; i++) energy += x[at + i] ** 2;
    if (energy / size < 1e-4) continue;
    const corr = new Float64Array(max + 1);
    for (let lag = min; lag <= max; lag++) {
      let c = 0, e = 0;
      for (let i = 0; i < size; i++) { c += x[at + i] * x[at + i + lag]; e += x[at + i + lag] ** 2; }
      corr[lag] = c / Math.sqrt(energy * e + 1e-12);
    }
    let best = 0;
    for (let lag = min; lag <= max; lag++) best = Math.max(best, corr[lag]);
    if (best < 0.6) continue;
    // The first peak near the best one: later ones are sub-octaves.
    for (let lag = min + 1; lag < max; lag++) if (corr[lag] >= 0.9 * best && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) { found.push(sr / lag); break; }
  }
  found.sort((a, b) => a - b);
  return found.length ? found[found.length >> 1] : null;
}

/**
 * clip: path of a 48 kHz mono s16 WAV. `check` = { spokenText, asr?: { coverage, extra } } where asr
 * comes from the recogniser when it was run. Returns { ok, problems, metrics }.
 */
export function validateClip(file, { spokenText, asr = null, ref = null } = {}) {
  const problems = [];
  const problem = (code, severity, message) => problems.push({ code, severity, message, ref });
  const result = (metrics) => ({ ok: !problems.some((p) => BLOCKING.has(p.severity)), problems, metrics });
  let wav;
  try { wav = readWav(file); } catch (error) { problem("TTS_UNREADABLE", "CRITICAL", error.message); return result({}); }
  const { samples, rate } = wav;
  if (rate !== RATE) problem("TTS_RATE", "HIGH", `Tần số ${rate} Hz, cần ${RATE}`);

  const hop = RATE / 100, rms = envelope(samples, hop, hop * 2);
  let peak = 0, clipped = 0;
  for (const s of samples) { const a = Math.abs(s); if (a > peak) peak = a; if (a >= 32700) clipped++; }
  const loud = rms.reduce((m, v) => Math.max(m, v), 0);
  const seconds = samples.length / RATE;
  const count = syllables(spokenText ?? "");
  const metrics = { seconds, syllables: count, peak: peak / 32767, clipped, secondsPerSyllable: count ? seconds / count : null };
  if (!samples.length || loud < 0.003) { problem("TTS_EMPTY", "CRITICAL", "Đoạn âm rỗng hoặc gần như im lặng"); return result(metrics); }

  const per = seconds / Math.max(1, count);
  if (count && (per < 0.11 || (per > 0.75 && seconds > 1.5))) problem("TTS_DURATION", "HIGH", `${seconds.toFixed(2)} s cho ${count} âm tiết (${per.toFixed(2)} s/âm tiết)`);
  if (clipped > 8) problem("TTS_CLIPPING", "HIGH", `${clipped} mẫu chạm đỉnh`);
  // Speech cut off: the very first or last 5 ms is still as loud as speech.
  const edge = (from, to) => { let s = 0; for (let i = from; i < to; i++) s += (samples[i] / 32768) ** 2; return Math.sqrt(s / Math.max(1, to - from)); };
  const n = Math.min(samples.length, RATE / 200);
  if (edge(0, n) > loud * 0.2) problem("TTS_CUT_START", "HIGH", "Đầu đoạn có vẻ bị cắt");
  if (edge(samples.length - n, samples.length) > loud * 0.2) problem("TTS_CUT_END", "HIGH", "Cuối đoạn có vẻ bị cắt");

  const quiet = loud * 0.02;
  let run = 0, longest = 0, started = false;
  for (const v of rms) {
    if (v < quiet) run += started ? 1 : 0;
    else { longest = Math.max(longest, run); run = 0; started = true; }
  }
  metrics.longestSilence = longest / 100;
  if (longest > 120) problem("TTS_SILENCE", "MEDIUM", `Im lặng ${(longest / 100).toFixed(2)} s giữa câu`);

  if (asr) {
    metrics.asrCoverage = asr.coverage;
    metrics.asrExtra = asr.extra;
    if (asr.coverage < 0.5) problem("TTS_WORDS_MISSING", "HIGH", `ASR chỉ nghe được ${Math.round(asr.coverage * 100)}% số từ`);
    else if (asr.coverage < 0.8) problem("TTS_WORDS_MISSING", "MEDIUM", `ASR chỉ nghe được ${Math.round(asr.coverage * 100)}% số từ (cần nghe lại)`);
    if (asr.extra > Math.max(2, count * 0.25)) problem("TTS_WORDS_REPEATED", "HIGH", `ASR nghe thừa ${asr.extra} từ (lặp hoặc nói thêm)`);
  }
  return result(metrics);
}
