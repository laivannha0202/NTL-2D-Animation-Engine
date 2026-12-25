// Before | after side by side at half size, with the sound of the second episode:
//   node pipeline/compare.mjs <before> <after> [name]   (both already rendered, profile full)
import { join } from "node:path";
import { ROOT, config, tools, run } from "./env.mjs";
import { loadEpisode, outputName } from "./episode.mjs";

const [before, after, name = `${process.argv[3]}-compare`] = process.argv.slice(2);
const file = async (id) => join(ROOT, "output", `${outputName(await loadEpisode(id, config.fps), "full")}.mp4`);
const out = join(ROOT, "output", `${name}.mp4`);
const font = "fontfile='C\\:/Windows/Fonts/segoeuib.ttf':fontsize=40:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=24:y=24";
await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", await file(before), "-i", await file(after),
  "-filter_complex", `[0:v]scale=960:540,drawtext=text='TRUOC':${font}[a];[1:v]scale=960:540,drawtext=text='SAU (co tieng)':${font}[b];[a][b]hstack[v]`,
  "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out]);
console.log(out);
