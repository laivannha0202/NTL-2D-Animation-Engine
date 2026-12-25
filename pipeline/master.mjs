// Mastering: loudness to target, a true-peak limiter, AAC, then a measurement of the AAC itself.
// Coding moves peaks by up to 1.5 dB either way, so only the encoded file can prove the limit;
// a master that misses it is made again with a lower ceiling, a few times at most.
import { rmSync } from "node:fs";
import { config, tools, run } from "./env.mjs";

export const ATTEMPTS = 5;
const TOLERANCE = 0.5; // LU around the target

/** Integrated loudness (LUFS), true peak (dBTP) and range (LU) of any audio file. */
export async function loudness(file, before = "") {
  const { err } = await run(tools().ffmpeg, ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", `${before}ebur128=peak=true`, "-f", "null", "-"]);
  const text = err.slice(err.lastIndexOf("Summary:"));
  const read = (re) => Number(text.match(re)?.[1] ?? NaN);
  return { I: read(/I:\s+(-?[\d.]+) LUFS/), TP: read(/Peak:\s+(-?[\d.]+|-inf) dBFS/), LRA: read(/LRA:\s+(-?[\d.]+) LU/) };
}

/** What the next attempt should use, or null when `got` meets the target. */
export function correction({ gain, ceiling }, got, target) {
  const over = got.TP - target.maxTP, off = target.I - got.I;
  if (over <= 0 && Math.abs(off) <= TOLERANCE) return null;
  return { gain: gain + (Math.abs(off) > TOLERANCE / 2 ? off : 0), ceiling: over > 0 ? ceiling - over - 0.3 : ceiling };
}

// Oversampled four times, so the limiter sees the peaks between the samples.
const chain = ({ gain, ceiling }) => `volume=${gain.toFixed(3)}dB,aresample=192000,alimiter=limit=${(10 ** (ceiling / 20)).toFixed(6)}:attack=4:release=60:level=false:latency=true,aresample=48000`;

/**
 * Master `wav` into the AAC file `out`. `override` is an episode's own `loudness`: { I, TP
 * (ceiling before coding), maxTP (limit after coding) }. Throws when the limit cannot be met.
 */
export async function master(wav, out, override, { encode, measure = loudness } = {}) {
  const target = { ...config.loudness, ...override };
  const source = await measure(wav);
  encode ??= (filter) => run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-af", filter, "-c:a", "aac", "-b:a", "192k", "-ar", "48000", out]);
  // A deliberately silent film has no loudness to normalise.
  if (!Number.isFinite(source.I) || source.I <= -70) {
    await encode("anull");
    return { target, source, attempts: [], silent: true };
  }
  let setting = { gain: target.I - source.I, ceiling: target.TP };
  const attempts = [];
  for (let n = 0; n < ATTEMPTS; n++) {
    await encode(chain(setting));
    const got = await measure(out);
    attempts.push({ ...setting, ...got });
    const next = correction(setting, got, target);
    if (!next) return { target, source, attempts, ...got };
    setting = next;
  }
  rmSync(out, { force: true });
  const last = attempts.at(-1);
  throw new Error(`mastering failed after ${ATTEMPTS} attempts: ${last.I} LUFS, ${last.TP} dBTP (wanted ${target.I} LUFS, at most ${target.maxTP} dBTP)`);
}
