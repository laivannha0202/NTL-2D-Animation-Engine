// Inventory of every audio file in the repository: format, level, silence at the ends, licence,
// duplicates, and which episodes play it.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config, tools, run } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { RATE, cueSheet } from "./audio.mjs";
import { spawnSync } from "node:child_process";

const DIR = join(ROOT, "src", "assets", "audio");
const dB = (v) => Math.round(200 * Math.log10(v + 1e-9)) / 10;

export async function auditAudio() {
  const licences = JSON.parse(readFileSync(join(DIR, "licenses.json"), "utf8"));
  const files = readdirSync(DIR, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.(flac|wav|ogg|mp3)$/.test(f)).sort();
  const played = new Map();
  for (const id of readdirSync(join(ROOT, "episodes")).filter((d) => existsSync(join(ROOT, "episodes", d, "episode.json")) && !d.startsWith("zz-"))) for (const profile of ["full", "vertical"]) {
    const episode = await loadEpisode(id, config.fps, { profile });
    for (const c of cueSheet(episode, episode.fps)) if (c.file) { const key = `recordings/${c.file}`, had = played.get(key) ?? { count: 0, stems: new Set(), episodes: new Set() }; if (profile === "full") had.count++; had.stems.add(c.stem); had.episodes.add(id); played.set(key, had); }
  }
  const hashes = new Map(), rows = [];
  for (const file of files) {
    const path = join(DIR, file), probe = JSON.parse((await run(tools().ffprobe, ["-v", "error", "-show_streams", "-of", "json", path])).out).streams[0];
    const raw = spawnSync(tools().ffmpeg, ["-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", String(RATE), "-"], { maxBuffer: 2 ** 29, windowsHide: true });
    const data = new Float32Array(raw.stdout.buffer, raw.stdout.byteOffset, raw.stdout.length >> 2), hash = createHash("sha256").update(raw.stdout).digest("hex").slice(0, 16);
    let peak = 0, sum = 0, first = -1, last = 0;
    for (let i = 0; i < data.length; i++) { const v = Math.abs(data[i]); peak = Math.max(peak, v); sum += v * v; if (v > 0.003) { if (first < 0) first = i; last = i; } }
    const use = played.get(file);
    rows.push({
      file, codec: probe.codec_name, rate: Number(probe.sample_rate), channels: probe.channels, seconds: Math.round((data.length / 2 / RATE) * 1000) / 1000, peak: dB(peak), rms: dB(Math.sqrt(sum / data.length)),
      headSilence: Math.round((Math.max(first, 0) / 2 / RATE) * 1000), tailSilence: Math.round(((data.length - 1 - last) / 2 / RATE) * 1000),
      licence: licences[file]?.license ?? null, source: licences[file]?.source ?? null, broken: raw.status !== 0 || peak < 0.001, clipped: peak >= 0.999,
      duplicateOf: hashes.get(hash) ?? null, uses: use?.count ?? 0, stems: [...(use?.stems ?? [])], episodes: [...(use?.episodes ?? [])],
    });
    if (!hashes.has(hash)) hashes.set(hash, file);
  }
  const tally = (test) => rows.filter(test).length;
  const summary = { files: rows.length, unlicensed: tally((r) => !r.licence), broken: tally((r) => r.broken), clipped: tally((r) => r.clipped), duplicates: tally((r) => r.duplicateOf), unused: tally((r) => !r.episodes.length), notAt48k: tally((r) => r.rate !== 48000), staleLicences: Object.keys(licences).filter((f) => !files.includes(f)).length, longSilentHead: tally((r) => r.headSilence > 30) };
  mkdirSync(join(ROOT, "quality"), { recursive: true });
  writeFileSync(join(ROOT, "quality", "audio-inventory.json"), `${JSON.stringify({ summary, files: rows }, null, 1)}\n`);
  return { summary, rows };
}
