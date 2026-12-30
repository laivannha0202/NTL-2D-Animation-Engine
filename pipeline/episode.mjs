// Episode manifest loading, timeline and content hashing.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config } from "./env.mjs";
import { transitionOf } from "../src/engine/stage.js";
import { resolveRender } from "../src/engine/modes.js";

// The closing card of an episode whose manifest says `"endcard": true`: each format has its
// own scene, so the two cuts of a film may differ in length.
const endName = (profile) => (config.profiles[profile]?.height > config.profiles[profile]?.width ? "end-vertical" : "end");

/**
 * `mode` ("2d" | "2.5d"), `quality` and `debug` override the manifest's `render`. The result says
 * for which format it was loaded (`size`): sounds are placed by that format's camera. `tuning`
 * tries corrections without writing them.
 */
export async function loadEpisode(id, fps, { profile = "full", endcard = true, mode, quality, debug, tuning: trial } = {}) {
  const dir = join(ROOT, "episodes", id);
  const file = join(dir, "episode.json");
  if (!/^[\w-]+$/.test(id) || !existsSync(file)) throw new Error(`episode not found: ${id}`);
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  if (!manifest.scenes?.length) throw new Error(`${id}: episode.json lists no scenes`);
  const rate = manifest.fps ?? fps;
  // Small corrections found by `npm run improve`, kept apart from the scenes they adjust.
  const tuned = join(dir, "tuning.json");
  const tuning = trial ?? (existsSync(tuned) ? JSON.parse(readFileSync(tuned, "utf8")) : {});
  const render = resolveRender(manifest.render, { mode, quality: quality ?? (profile === "preview" ? "preview" : undefined), debug });
  let start = 0;
  const scenes = [];
  for (const name of [...manifest.scenes, ...(manifest.endcard && endcard ? [endName(profile)] : [])]) {
    const path = join(dir, "scenes", `${name}.js`);
    const scene = (await import(pathToFileURL(path).href)).default;
    const frames = Math.round(scene.duration * rate);
    if (!(frames > 0)) throw new Error(`${name}: duration must be positive`);
    for (const [t, sound] of scene.sfx ?? []) {
      if (t < 0 || t >= scene.duration) throw new Error(`${name}: sfx "${sound}" at ${t}s is outside the scene`);
    }
    const extra = {
      ...(tuning.scenes?.[name]?.camera && { tuning: tuning.scenes[name].camera }),
      ...(transitionOf(scene.transitionIn)?.type === "dissolve" && scenes.length && { previous: scenes.at(-1).path, ...(scenes.at(-1).extra?.tuning && { previousTuning: scenes.at(-1).extra.tuning }) }),
      ...(render && { render }),
    };
    scenes.push({ name, path, scene, frames, start, ...(Object.keys(extra).length && { extra }), ...(tuning.scenes?.[name]?.cues && { cueShift: tuning.scenes[name].cues }) });
    start += frames;
  }
  return { id, dir, ...manifest, render, mode: render?.mode ?? "2d", size: config.profiles[profile] ?? config.profiles.full, ...(tuning.loudness && { loudness: { ...manifest.loudness, ...tuning.loudness } }), fps: rate, scenes, frames: start };
}

// The end card of every episode that has one, in episode order: [{ id, gag, signature }].
export async function endCards() {
  const cards = [], ids = readdirSync(join(ROOT, "episodes")).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  for (const id of ids) {
    const file = join(ROOT, "episodes", id, "scenes", "end.js");
    if (!existsSync(file)) continue;
    const { gag, signature } = (await import(pathToFileURL(file).href)).default.endcard;
    cards.push({ id, gag, signature });
  }
  return cards;
}

// Output name without extension: manifests may set a release `filename`. A 2.5D film never
// overwrites the 2D one.
export function outputName(episode, profile) {
  if (episode.outputName) return `${episode.outputName}-${profile.toUpperCase()}`;
  if (episode.render) return `${episode.filename ?? episode.id.toUpperCase()}-25D-${profile.toUpperCase()}`;
  return episode.filename ? `${episode.filename}-${profile.toUpperCase()}` : `${episode.id}-${profile}`;
}

// Hash of a file and everything it imports, or loads with `new URL`, by relative path.
export function sourceHash(entries, extra = "") {
  const seen = new Set();
  const hash = createHash("sha256").update(extra);
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    // What only looks like an import (in a message, say) names nothing; a real one that is
    // missing has already stopped the program.
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return;
    const data = readFileSync(file);
    hash.update(relative(ROOT, file)).update("\0").update(data).update("\0");
    if (!/\.m?js$/.test(file)) return;
    for (const m of data.toString("utf8").matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*|\bnew URL\(\s*)["'](\.{1,2}\/[^"']+)["']/g)) visit(resolve(dirname(file), m[1]));
  };
  entries.forEach(visit);
  return hash.digest("hex").slice(0, 16);
}
