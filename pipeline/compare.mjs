// Side by side, at half size, with the sound of the second.
//   npm run compare -- <episode> [--profile vertical]         the same film in 2D and in 2.5D
//   node pipeline/compare.mjs <before> <after> [name]         two episodes (both rendered, full)
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config, tools, run, workFolder } from "./env.mjs";
import { loadEpisode, outputName } from "./episode.mjs";
import { openRenderer } from "./chrome.mjs";
import { assertClip } from "./lock.mjs";
import { render } from "./render.mjs";

const label = (text, size = 40) => `drawtext=text='${text}':fontfile='C\\:/Windows/Fonts/segoeuib.ttf':fontsize=${size}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=24:y=24`;

async function beside(left, right, out, [a, b], width, height) {
  await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", left, "-i", right,
    "-filter_complex", `[0:v]scale=${width}:${height},${label(a)}[a];[1:v]scale=${width}:${height},${label(b)}[b];[a][b]hstack[v]`,
    "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out]);
  return out;
}

/** 2D and 2.5D of the same film: a video, and a sheet of the same frames in pairs. */
export async function compareModes(id, { profile = "full", quality } = {}) {
  const size = config.profiles[profile], flat = await render(id, { profile, mode: "2d", log: () => {} }), deep = await render(id, { profile, mode: "2.5d", quality, log: () => {} });
  const base = join(ROOT, "output", `${id.toUpperCase()}-2D-25D-${profile.toUpperCase()}`), video = await beside(flat.file, deep.file, `${base}.mp4`, ["2D", "2.5D"], size.width / 2, size.height / 2);
  const work = workFolder("compare", id), renderer = await openRenderer();
  let n = 0;
  try {
    // The middle of every shot, up to eight.
    const times = flat.episode.scenes.flatMap((s, i) => (s.scene.shots ?? [{ t: 0 }]).map((shot, j, all) => [i, Math.floor(((shot.t + (all[j + 1]?.t ?? s.scene.duration)) / 2) * s.frames / s.scene.duration)])), every = Math.max(1, Math.ceil(times.length / 8));
    for (const [i, frame] of times.filter((_, k) => k % every === 0)) for (const { episode } of [flat, deep]) {
      const s = episode.scenes[i];
      await renderer.load(s.path, size.width, size.height, episode.fps, s.extra);
      writeFileSync(join(work, `${String(n++).padStart(3, "0")}.png`), await renderer.frame(frame));
    }
  } finally {
    await renderer.close();
  }
  const wide = size.height > size.width ? 8 : 2;
  await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", join(work, "%03d.png"), "-vf", `scale=${size.height > size.width ? 270 : 960}:-2,tile=${wide}x${Math.ceil(n / wide)}:padding=6:color=white`, "-frames:v", "1", `${base}.png`]);
  rmSync(work, { recursive: true, force: true });
  return [video, `${base}.png`];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [before, after, name = `${process.argv[3]}-compare`] = process.argv.slice(2);
  const file = async (id) => { const episode = await loadEpisode(id, config.fps); assertClip(episode.frames / episode.fps, `so sánh ${id}`); return join(ROOT, "output", `${outputName(episode, "full")}.mp4`); };
  console.log(await beside(await file(before), await file(after), join(ROOT, "output", `${name}.mp4`), ["TRUOC", "SAU (co tieng)"], 960, 540));
}
