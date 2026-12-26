// Still artwork from episodes/<id>/art/: thumbnail, poster and Shorts cover PNGs.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config } from "./env.mjs";
import { openRenderer } from "./chrome.mjs";
import { loadEpisode, outputName } from "./episode.mjs";

const SIZES = { thumbnail: [1280, 720], poster: [1080, 1620], shorts: [2160, 3840] };

export async function art(id, { mode, quality } = {}) {
  const episode = await loadEpisode(id, config.fps, { mode, quality });
  const out = join(ROOT, "output"), files = [];
  mkdirSync(out, { recursive: true });
  const renderer = await openRenderer();
  try {
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      const source = join(episode.dir, "art", `${name}.js`);
      if (!existsSync(source)) continue;
      await renderer.load(source, width, height, config.fps, { render: episode.render });
      const file = join(out, `${outputName(episode, name)}.png`);
      writeFileSync(file, await renderer.frame(config.fps));
      files.push(file);
    }
  } finally {
    await renderer.close();
  }
  if (!files.length) throw new Error(`${id}: no art/thumbnail.js, art/poster.js or art/shorts.js`);
  return files;
}
