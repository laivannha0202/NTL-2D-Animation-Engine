// Before | after side by side, with the upgraded version's sound:
//   npm run render -- comedy-before && npm run render -- comedy-after && node episodes/comedy-after/compare.mjs
import { join } from "node:path";
import { ROOT, tools, run } from "../../pipeline/env.mjs";

const out = (name) => join(ROOT, "output", name);
const font = "fontfile='C\\:/Windows/Fonts/segoeuib.ttf':fontsize=40:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=14:x=24:y=24";
await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", out("comedy-before-full.mp4"), "-i", out("comedy-after-full.mp4"),
  "-filter_complex", `[0:v]scale=960:540,drawtext=text='TRUOC':${font}[a];[1:v]scale=960:540,drawtext=text='SAU (co tieng)':${font}[b];[a][b]hstack[v]`,
  "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out("comedy-compare.mp4")]);
console.log(out("comedy-compare.mp4"));
