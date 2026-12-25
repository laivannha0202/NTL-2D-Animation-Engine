// Automated checks on a rendered MP4. No model calls.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config, tools, run } from "./env.mjs";
import { endGags, loadEpisode, outputName } from "./episode.mjs";
import { cameraFor } from "../src/engine/stage.js";
import { openRenderer } from "./chrome.mjs";
import { mix, writeWav, RATE } from "./audio.mjs";

const TRANSITION = 0.6;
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

// Scenes that declare subjects(t, portrait) promise they are visible: the centre of each
// must be inside the picture and at least half of its width on screen. Sampled 5×/s.
export function framingProblems(episode, size, fps) {
  const scenes = episode.scenes.filter((s) => s.scene.subjects);
  if (!scenes.length) return null;
  const portrait = size.height > size.width;
  const lost = [];
  let samples = 0;
  for (const { name, scene, start, frames } of scenes) {
    for (let f = 0; f < frames; f += 6) {
      const t = f / fps;
      const cam = cameraFor(scene, t, size.width, size.height);
      for (const s of scene.subjects(t, portrait)) {
        samples++;
        const x = (s.x - cam.x) * cam.scale + size.width / 2, y = (s.y - cam.y) * cam.scale + size.height / 2;
        const half = (s.w * cam.scale) / 4;
        if (x - half < 0 || x + half > size.width || y < 0 || y > size.height) lost.push(`${name} ${(start / fps + t).toFixed(1)}s ${s.name}`);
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
    ...(scene.transitionIn ? [[start / fps, start / fps + TRANSITION]] : []),
    ...(scene.transitionOut ? [[(start + frames) / fps - TRANSITION, (start + frames) / fps]] : []),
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

  // Re-render reference frames and compare with the decoded file: catches colour shifts,
  // wrong segment order, off-by-N timeline errors and encoder damage.
  const renderer = await openRenderer();
  const psnrs = [];
  try {
    for (const s of episode.scenes) {
      await renderer.load(s.path, size.width, size.height, fps);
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

  const vol = (await ff(["-i", file, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"])).err;
  const summary = vol.slice(vol.lastIndexOf("Summary:"));
  const lufs = Number(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  const peak = Number(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  const target = { ...config.loudness, ...episode.loudness }.I;
  const range = summary.match(/LRA:\s+(-?[\d.]+) LU/)?.[1];
  check("audio present and normalised", lufs > target - 4 && lufs < target + 3, `${lufs} LUFS (target ${target}), range ${range} LU`);
  check("no clipping", peak <= -1, `true peak ${peak} dBFS`);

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

  const reference = join(work, "mix.wav");
  writeWav(reference, mix(episode, fps));
  const lag = bestLag(await pcm(file, work, "out"), await pcm(reference, work, "ref"));
  check("audio/timeline sync", Math.abs(lag) <= RATE / fps / 2, `offset ${((lag / RATE) * 1000).toFixed(2)} ms`);

  const framing = framingProblems(episode, size, fps);
  if (framing) check("subjects stay in frame", !framing.lost.length, framing.lost.length ? framing.lost.slice(0, 12).join("; ") : `${framing.samples} samples`);

  const { endcard } = episode.scenes.at(-1).scene;
  if (endcard) {
    const twins = Object.entries(await endGags()).filter(([other, gag]) => other !== id && gag === endcard.gag).map(([other]) => other);
    check("end card gag is this episode's own", !twins.length, twins.length ? `"${endcard.gag}" is also in ${twins.join(", ")}` : endcard.gag);
  }

  const report = { file, episode: id, profile, passed: checks.every((c) => c.pass), checks };
  writeFileSync(join(ROOT, "output", `${outputName(episode, profile)}.qa.json`), JSON.stringify(report, null, 2));
  rmSync(work, { recursive: true, force: true });
  return report;
}
