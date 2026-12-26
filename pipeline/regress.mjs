// Has a change to the engine moved the picture of any film? A few frames of every scene are
// hashed and compared with the last accepted hashes (quality/baseline.json).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { openRenderer } from "./chrome.mjs";

// Each render mode has accepted pictures of its own; neither can stand in for the other.
const fileOf = (mode) => join(ROOT, "quality", mode === "2.5d" ? "baseline-25d.json" : "baseline.json");
const PROFILES = ["preview", "vertical"];

async function hashes(renderer, id, mode) {
  const out = {};
  for (const profile of PROFILES) {
    const size = config.profiles[profile], small = { width: Math.round(size.width / (profile === "vertical" ? 3 : 1)), height: Math.round(size.height / (profile === "vertical" ? 3 : 1)) };
    const episode = await loadEpisode(id, config.fps, { profile, mode });
    for (const s of episode.scenes) {
      await renderer.load(s.path, small.width, small.height, episode.fps, s.extra);
      for (const share of [0.1, 0.5, 0.9]) {
        const i = Math.floor(s.frames * share);
        out[`${profile}/${s.name}@${i}`] = createHash("sha256").update(await renderer.frame(i)).digest("hex").slice(0, 16);
      }
    }
  }
  return out;
}

/** Compare every episode (or `ids`) with the baseline of `mode`; `update` accepts what is drawn now. */
export async function regress(ids, { update = false, mode = "2d" } = {}) {
  const FILE = fileOf(mode), known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
  const all = readdirSync(join(ROOT, "episodes")).filter((id) => !id.startsWith("zz-") && existsSync(join(ROOT, "episodes", id, "episode.json")));
  const chosen = ids?.length ? ids : all, report = [], renderer = await openRenderer();
  try {
    for (const id of chosen) {
      const now = await hashes(renderer, id, mode), before = known[id];
      const changed = before ? Object.keys(now).filter((k) => before[k] !== now[k]) : [];
      report.push({ id, frames: Object.keys(now).length, changed, status: !before ? "new" : changed.length ? "changed" : "same" });
      if (update) known[id] = now;
    }
  } finally {
    await renderer.close();
  }
  if (update) {
    mkdirSync(join(ROOT, "quality"), { recursive: true });
    writeFileSync(FILE, `${JSON.stringify(known, null, 1)}\n`);
  }
  return report;
}
