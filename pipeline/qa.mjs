// Automated checks on a rendered MP4. No model calls.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config, tools, run } from "./env.mjs";
import { endCards, loadEpisode, outputName } from "./episode.mjs";
import { repeats } from "../src/story/endcard.js";
import { cameraFor, transitionOf } from "../src/engine/stage.js";
import { openRenderer } from "./chrome.mjs";
import { STEMS, cueSheet, mix, writeWav, RATE } from "./audio.mjs";
import { inspect } from "./check.mjs";
import { BLOCKING, count, line } from "./issues.mjs";
import { loudness } from "./master.mjs";
const ff = (args) => run(tools().ffmpeg, ["-hide_banner", "-nostats", ...args]);
const numbers = (text, re) => [...text.matchAll(re)].map((m) => Number(m[1]));

async function pcm(file, work, name) {
  const raw = join(work, `${name}.f32`);
  await ff(["-loglevel", "error", "-y", "-i", file, "-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-f", "f32le", raw]);
  const b = readFileSync(raw);
  return new Float32Array(b.buffer, b.byteOffset, b.length >> 2);
}

// Offset (in samples) that best aligns `b` with `a`.
export function bestLag(a, b, window = 2400, length = RATE * 8) {
  const n = Math.min(length, a.length, b.length) - window;
  let best = 0, score = -Infinity;
  for (let lag = -window; lag <= window; lag++) {
    let s = 0;
    for (let i = window; i < n; i += 3) s += a[i + lag] * b[i];
    if (s > score) { score = s; best = lag; }
  }
  return best;
}

/**
 * Offsets (seconds) between `out` and `ref` in windows across the whole film, wherever there is
 * enough sound to tell: [{ at, lag }].
 */
export function syncWindows(out, ref, { step = 5, length = 2, reach = 0.05 } = {}) {
  const found = [], n = Math.round(length * RATE), window = Math.round(reach * RATE);
  for (let from = window; from + n + window < Math.min(out.length, ref.length); from += step * RATE) {
    let energy = 0;
    for (let i = from; i < from + n; i += 16) energy += ref[i] ** 2;
    if (Math.sqrt(energy / (n / 16)) < 0.004) continue;
    found.push({ at: from / RATE, lag: bestLag(out.subarray(from - window, from + n + window), ref.subarray(from - window, from + n + window), window, n + 2 * window) / RATE });
  }
  return found;
}

const rms = (side, from, to) => { let sum = 0, n = 0; for (let i = Math.max(0, from); i < Math.min(side.length, to); i += 4) { sum += side[i] ** 2; n++; } return Math.sqrt(sum / (n || 1)); };
const peakOf = (stems) => STEMS.reduce((m, name) => Math.max(m, ...stems[name].map((side) => rms(side, 0, side.length))), 0);
const dB = (v) => 20 * Math.log10(v + 1e-9);

/** Longest stretch (seconds) in which everything but the music is silent. */
export function quietWithoutMusic(stems, floor = -66) {
  const block = RATE / 20, total = stems.foley[0].length;
  let run = 0, worst = 0, at = 0;
  for (let i = 0; i < total; i += block) {
    const level = Math.max(...STEMS.filter((name) => name !== "music").flatMap((name) => stems[name].map((side) => rms(side, i, i + block))));
    run = dB(level) < floor ? run + block : 0;
    if (run > worst) { worst = run; at = (i + block - run) / RATE; }
  }
  return { seconds: worst / RATE, at };
}

/** Half-second blocks where the film is far quieter than its own mix, by more than `drop` dB. */
export function dropouts(out, ref, drop = 12) {
  const block = RATE / 2, levels = [];
  for (let i = 0; i + block <= Math.min(out.length, ref.length); i += block) {
    const want = dB(rms(ref, i, i + block));
    if (want > -50) levels.push({ at: i / RATE, gap: want - dB(rms(out, i, i + block)) });
  }
  const usual = levels.map((l) => l.gap).sort((a, b) => a - b)[levels.length >> 1] ?? 0;
  return levels.filter((l) => l.gap - usual > drop).map((l) => l.at);
}

// Scenes that declare subjects(t, portrait) promise they are visible: the centre of each
// must be inside the picture and at least half of its width on screen. Every frame is checked.
export function framingProblems(episode, size, fps) {
  const scenes = episode.scenes.filter((s) => s.scene.subjects);
  if (!scenes.length) return null;
  const portrait = size.height > size.width;
  const lost = [];
  let samples = 0;
  for (const { name, scene, start, frames, extra } of scenes) {
    const view = extra?.tuning ? { ...scene, tuning: extra.tuning } : scene;
    for (let f = 0; f < frames; f++) {
      const t = f / fps;
      const cam = cameraFor(view, t, size.width, size.height);
      for (const s of scene.subjects(t, portrait)) {
        samples++;
        const x = (s.x - cam.x) * cam.scale + size.width / 2, y = (s.y - cam.y) * cam.scale + size.height / 2;
        const half = (s.w * cam.scale) / 4;
        if (x - half < 0 || x + half > size.width || y < 0 || y > size.height) lost.push(`${name} ${(start / fps + t).toFixed(2)}s ${s.name}`);
      }
    }
  }
  return { lost, samples };
}

export async function qa(id, { profile = "full", file } = {}) {
  const episode = await loadEpisode(id, config.fps, { profile });
  const { fps } = episode;
  const size = config.profiles[profile];
  file ??= join(ROOT, "output", `${outputName(episode, profile)}.mp4`);
  if (!existsSync(file)) throw new Error(`nothing to check: ${file} (run render first)`);
  const work = join(ROOT, "cache", "qa", `${id}-${profile}`);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const checks = [];
  const check = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });
  const duration = episode.frames / fps;

  const probe = JSON.parse((await run(tools().ffprobe, ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", file])).out);
  const v = probe.streams.find((s) => s.codec_type === "video");
  const a = probe.streams.find((s) => s.codec_type === "audio");
  check("video codec", v?.codec_name === "h264" && v.pix_fmt === "yuv420p", `${v?.codec_name} ${v?.pix_fmt}`);
  const colour = [v?.color_primaries, v?.color_transfer, v?.color_space, v?.color_range];
  check("colour metadata", colour.join() === "bt709,bt709,bt709,tv", `primaries, transfer, matrix, range = ${colour.join(", ")}`);
  check("resolution", v?.width === size.width && v?.height === size.height, `${v?.width}x${v?.height}`);
  check("frame rate", v?.r_frame_rate === `${fps}/1`, v?.r_frame_rate);
  check("frame count", Number(v?.nb_read_frames) === episode.frames, `${v?.nb_read_frames}/${episode.frames}`);
  check("audio codec", a?.codec_name === "aac" && a.sample_rate === "48000", `${a?.codec_name} ${a?.sample_rate}Hz`);
  check("duration", Math.abs(Number(probe.format.duration) - duration) < 0.1, `${probe.format.duration}s / ${duration}s`);
  check("A/V length", Math.abs(Number(a?.duration) - Number(v?.duration)) < 0.05, `v=${v?.duration} a=${a?.duration}`);

  const decode = await ff(["-v", "error", "-i", file, "-f", "null", "-"]);
  check("decode integrity", !decode.err.trim(), decode.err.trim().slice(0, 200) || "no errors");

  // Black is only legal inside a transition.
  const allowed = episode.scenes.flatMap(({ scene, start, frames }) => [
    ...(scene.transitionIn ? [[start / fps, start / fps + transitionOf(scene.transitionIn).duration]] : []),
    ...(scene.transitionOut ? [[(start + frames) / fps - transitionOf(scene.transitionOut).duration, (start + frames) / fps]] : []),
  // Back-to-back windows (iris out, iris in) form one stretch of darkness.
  ]).reduce((merged, [from, to]) => {
    const last = merged.at(-1);
    if (last && from <= last[1] + 0.05) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
    return merged;
  }, []);
  const black = (await ff(["-i", file, "-vf", "blackdetect=d=0.03:pix_th=0.12:pic_th=0.95", "-an", "-f", "null", "-"])).err;
  const starts = numbers(black, /black_start:([\d.]+)/g), ends = numbers(black, /black_end:([\d.]+)/g);
  const stray = starts.map((s, i) => [s, ends[i] ?? duration]).filter(([s, e]) => !allowed.some(([x, y]) => s >= x - 0.05 && e <= y + 0.05));
  check("no unintended black frames", !stray.length, stray.length ? JSON.stringify(stray) : `${starts.length} inside transitions`);

  const freeze = (await ff(["-i", file, "-vf", "freezedetect=n=-60dB:d=0.7", "-an", "-f", "null", "-"])).err;
  const frozen = numbers(freeze, /freeze_start: ([\d.]+)/g);
  check("no frozen picture", !frozen.length, frozen.length ? `freeze at ${frozen.join(", ")}s` : "none >= 0.7s");

  // Hard jumps are only legal on scene boundaries and the camera cuts a scene declares.
  const cuts = (await ff(["-i", file, "-vf", "select='gt(scene,0.28)',showinfo", "-an", "-f", "null", "-"])).err;
  const boundaries = episode.scenes.flatMap(({ scene, start }) => [0, ...(scene.cuts ?? [])].map((t) => start / fps + t));
  const jumps = numbers(cuts, /pts_time:([\d.]+)/g).filter((t) => !boundaries.some((b) => Math.abs(b - t) < 0.05) && !allowed.some(([x, y]) => t >= x && t <= y));
  check("no unexpected jump cuts", !jumps.length, jumps.length ? `at ${jumps.join(", ")}s` : "only scene boundaries and declared cuts");

  // A picture that goes bright or dark for a frame or two and comes straight back.
  const light = (await ff(["-i", file, "-an", "-vf", "scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"])).err;
  const luma = numbers(light, /signalstats\.YAVG=([\d.]+)/g);
  const flashes = luma.flatMap((v, i) => (i > 1 && i < luma.length - 2 && [i + 1, i + 2].some((j) => Math.abs(v - luma[i - 1]) > 22 && Math.abs(luma[j] - luma[i - 1]) < 5) && !allowed.some(([x, y]) => i / fps >= x - 0.05 && i / fps <= y + 0.05) ? [(i / fps).toFixed(2)] : []));
  check("no flashes", !flashes.length, flashes.length ? `at ${flashes.slice(0, 8).join(", ")}s` : `${luma.length} frames, mean luma ${Math.min(...luma).toFixed(0)}-${Math.max(...luma).toFixed(0)}`);

  // Re-render reference frames and compare with the decoded file: catches colour shifts,
  // wrong segment order, off-by-N timeline errors and encoder damage.
  const renderer = await openRenderer();
  const psnrs = [];
  try {
    for (const s of episode.scenes) {
      await renderer.load(s.path, size.width, size.height, fps, s.extra);
      for (const local of [1, Math.floor(s.frames / 2), s.frames - 2]) {
        const index = s.start + local;
        const ref = join(work, `ref-${index}.png`);
        writeFileSync(ref, await renderer.frame(local));
        const r = await ff(["-i", file, "-i", ref, "-filter_complex",
          `[0:v]select=eq(n\\,${index}),scale=in_color_matrix=bt709:in_range=tv,format=rgb24,setpts=0[x];[1:v]format=rgb24,setpts=0[y];[x][y]psnr`,
          "-frames:v", "1", "-an", "-f", "null", "-"]);
        const value = r.err.match(/average:([\d.]+|inf)/)?.[1];
        psnrs.push({ frame: index, psnr: value === "inf" ? 99 : Number(value) });
      }
    }
  } finally {
    await renderer.close();
  }
  const worst = psnrs.reduce((m, p) => (p.psnr < m.psnr ? p : m));
  check("frames match source (colour/timeline)", psnrs.every((p) => p.psnr >= 30), `min PSNR ${worst.psnr.toFixed(1)} dB at frame ${worst.frame} (${psnrs.length} samples)`);

  // Measured on the encoded film, not on the mix it was made from.
  const target = { ...config.loudness, ...episode.loudness }, heard = await loudness(file), lufs = heard.I;
  check("audio present and normalised", Math.abs(lufs - target.I) <= 1, `${lufs} LUFS (target ${target.I}), range ${heard.LRA} LU`);
  check("no clipping", heard.TP <= target.maxTP, `true peak ${heard.TP} dBTP after AAC (limit ${target.maxTP})`);

  // Downmixed to mono, identical channels read 3 LU lower and unrelated ones 6; much more
  // than that means the two sides cancel each other.
  const mono = (await ff(["-i", file, "-vn", "-af", "pan=mono|c0=0.5*c0+0.5*c1,ebur128", "-f", "null", "-"])).err;
  const folded = Number(mono.slice(mono.lastIndexOf("Summary:")).match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  check("mono compatible", lufs - folded <= 7, `${(lufs - folded).toFixed(1)} LU drop`);

  // Where every scene declares a room tone, silence means a hole in the track.
  if (episode.scenes.every(({ scene }) => scene.ambience)) {
    const quiet = (await ff(["-i", file, "-vn", "-af", "silencedetect=n=-60dB:d=1", "-f", "null", "-"])).err;
    const holes = numbers(quiet, /silence_start: ([\d.]+)/g);
    check("no dead air", !holes.length, holes.length ? `silence at ${holes.join(", ")}s` : "none >= 1s");
  }

  const reference = join(work, "mix.wav"), master = mix(episode, fps);
  writeWav(reference, master);
  const out = await pcm(file, work, "out"), ref = await pcm(reference, work, "ref"), frame = 1 / fps;
  const windows = syncWindows(out, ref), late = windows.filter((w) => Math.abs(w.lag) > frame / 2);
  // Every picked-out contact on its own: is it heard on the frame it is seen?
  const events = episode.scenes.flatMap(({ scene, start }) => (scene.props ?? []).flatMap((p) => p.contacts.filter((c) => c.sound && c.t >= 0 && c.t < scene.duration).map((c) => ({ prop: p.id, at: start / fps + c.t }))));
  const half = Math.round(0.12 * RATE), reach = Math.round(1.5 * frame * RATE);
  const missed = events.flatMap(({ prop, at }) => {
    const from = Math.round(at * RATE) - half - reach, to = from + 2 * (half + reach);
    if (from < 0 || to > Math.min(out.length, ref.length) || rms(ref, from + reach, to - reach) < 0.003) return [];
    const lag = bestLag(out.subarray(from, to), ref.subarray(from, to), reach, to - from) / RATE;
    return Math.abs(lag) > frame ? [`${prop} ${at.toFixed(2)}s (${(lag * 1000).toFixed(0)} ms)`] : [];
  });
  const worstLag = windows.reduce((m, w) => (Math.abs(w.lag) > Math.abs(m) ? w.lag : m), 0);
  check("audio/timeline sync", windows.length ? !late.length && !missed.length : lufs < target.I - 4, late.length || missed.length ? `${late.map((w) => `${w.at.toFixed(1)}s: ${(w.lag * 1000).toFixed(1)} ms`).concat(missed).slice(0, 6).join("; ")}` : `${windows.length} windows and ${events.length} contacts, worst offset ${(worstLag * 1000).toFixed(2)} ms`);

  const holes = dropouts(out, ref);
  check("no dropouts", !holes.length, holes.length ? `at ${holes.slice(0, 8).join(", ")}s` : "level follows the mix");
  // Muting the music must leave the world: room, feet, hands and voices.
  if (episode.scenes.every(({ scene }) => scene.ambience || scene.recordings?.some(([, , o]) => o.bed) || scene.endcard)) {
    const story = episode.scenes.filter(({ scene }) => !scene.endcard), end = story.at(-1), length = Math.round(((end.start + end.frames) / fps) * RATE);
    const quiet = quietWithoutMusic(Object.fromEntries(STEMS.map((name) => [name, master.stems[name].map((side) => side.subarray(0, length))])));
    check("alive without music", quiet.seconds < 1, `longest silence ${quiet.seconds.toFixed(2)} s${quiet.seconds ? ` at ${quiet.at.toFixed(1)}s` : ""}`);
  }
  const sheet = cueSheet(episode, fps), kinds = Object.fromEntries(STEMS.map((name) => [name, sheet.filter((c) => c.stem === name).length]));
  check("every sound is on the cue sheet", sheet.length > 0 || peakOf(master.stems) === 0, `${sheet.length} cues: ${Object.entries(kinds).filter(([, n]) => n).map(([name, n]) => `${name} ${n}`).join(", ")}`);
  const [left, right] = master.map((side) => dB(rms(side, 0, side.length)));
  check("stereo balance", Math.abs(left - right) < 4, `left ${(left - right).toFixed(1)} dB louder than right`);

  const framing = framingProblems(episode, size, fps);
  if (framing) check("subjects stay in frame", !framing.lost.length, framing.lost.length ? framing.lost.slice(0, 12).join("; ") : `${framing.samples} samples, every frame`);

  const issues = await inspect(id, { profile, episode }), blocking = issues.filter((i) => BLOCKING.has(i.severity) && i.category !== "framing");
  // Scenes on the first motion system were approved before these checks existed.
  const directed = episode.scenes.some(({ scene }) => scene.props?.length);
  if (directed) check("movement, props and continuity", !blocking.length, blocking.length ? blocking.slice(0, 6).map(line).join("; ") : Object.entries(count(issues)).filter(([, n]) => n).map(([k, n]) => `${k.toLowerCase()} ${n}`).join(", ") || "nothing found");

  const { endcard } = episode.scenes.at(-1).scene;
  if (endcard) {
    const clash = repeats(await endCards(), id);
    check("end card is this episode's own", !clash, clash ?? endcard.signature);
  }

  const report = { file, episode: id, profile, passed: checks.every((c) => c.pass), checks, issues };
  writeFileSync(join(ROOT, "output", `${outputName(episode, profile)}.qa.json`), JSON.stringify(report, null, 2));
  rmSync(work, { recursive: true, force: true });
  return report;
}
