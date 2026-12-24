// Episode manifest loading, timeline and content hashing.
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./env.mjs";

export async function loadEpisode(id, fps, root = ROOT) {
  const dir = join(root, "episodes", id);
  const file = join(dir, "episode.json");
  if (!/^[\w-]+$/.test(id) || !existsSync(file)) throw new Error(`episode not found: ${id}`);
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  if (!manifest.scenes?.length) throw new Error(`${id}: episode.json lists no scenes`);
  const rate = manifest.fps ?? fps;
  let start = 0;
  const scenes = [];
  for (const name of manifest.scenes) {
    const path = join(dir, "scenes", `${name}.js`);
    const scene = (await import(pathToFileURL(path).href)).default;
    const frames = Math.round(scene.duration * rate);
    if (!(frames > 0)) throw new Error(`${name}: duration must be positive`);
    for (const [t, sound] of scene.sfx ?? []) {
      if (t < 0 || t >= scene.duration) throw new Error(`${name}: sfx "${sound}" at ${t}s is outside the scene`);
    }
    scenes.push({ name, path, scene, frames, start });
    start += frames;
  }
  return { id, dir, ...manifest, fps: rate, scenes, frames: start };
}

// Output name without extension: manifests may set a release `filename`.
export const outputName = (episode, profile) => (episode.filename ? `${episode.filename}-${profile.toUpperCase()}` : `${episode.id}-${profile}`);

// Hash of a file and everything it imports with relative specifiers.
export function sourceHash(entries, extra = "") {
  const seen = new Set();
  const hash = createHash("sha256").update(extra);
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    hash.update(relative(ROOT, file)).update("\0").update(text).update("\0");
    for (const m of text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g)) visit(resolve(dirname(file), m[1]));
  };
  entries.forEach(visit);
  return hash.digest("hex").slice(0, 16);
}
