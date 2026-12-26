// The last good state of an episode, kept aside while something new is tried: its tuning and its
// finished films. Whatever ends the attempt early, the next run finds the journal and puts them
// back before it does anything else.
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, isAlive } from "../env.mjs";
import { readJson, writeJson } from "./history.mjs";

const PLACE = { stable: join(ROOT, "cache", "stable"), output: join(ROOT, "output"), episodes: join(ROOT, "episodes"), failed: join(ROOT, "cache", "failed") };
const PARTS = [".mp4", ".wav", ".cues.json", ".master.json", ".qa.json", ".render.json"];

// Films are replaced by renaming, so a second name for the same bytes is as good as a copy.
function keep(from, to) {
  if (from.endsWith(".mp4")) try { return linkSync(from, to); } catch { /* another disk, or no links here */ }
  copyFileSync(from, to);
}

/** Set aside tuning and films (`names`: output names without extension) of episode `id`. */
export function begin(id, names, place = PLACE) {
  recover(id, place);
  const dir = join(place.stable, id), tuning = join(place.episodes, id, "tuning.json"), files = [];
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const name of names) for (const part of PARTS) if (existsSync(join(place.output, name + part))) { keep(join(place.output, name + part), join(dir, name + part)); files.push(name + part); }
  // Written last: a journal means everything it names is there.
  writeJson(join(dir, "journal.json"), { id, pid: process.pid, at: new Date().toISOString(), names, files, tuning: existsSync(tuning) ? readFileSync(tuning, "utf8") : null });
}

/** What was tried stays; the state set aside is dropped. */
export const commit = (id, place = PLACE) => rmSync(join(place.stable, id), { recursive: true, force: true });

/** Put the good state back. What failed is moved to cache/failed/ for a look; returns the files put back. */
export function restore(id, place = PLACE) {
  const dir = join(place.stable, id), journal = readJson(join(dir, "journal.json"), null);
  if (!journal) return null;
  const tuning = join(place.episodes, id, "tuning.json"), failed = join(place.failed, id);
  if (journal.tuning === null) rmSync(tuning, { force: true }); else if (existsSync(join(place.episodes, id))) writeFileSync(tuning, journal.tuning);
  mkdirSync(failed, { recursive: true });
  for (const name of journal.names) for (const part of PARTS) {
    const now = join(place.output, name + part), good = join(dir, name + part);
    // Nothing to go back to: a first film that failed is still worth seeing where it is.
    if (!journal.files.includes(name + part)) continue;
    if (existsSync(now)) { rmSync(join(failed, name + part), { force: true }); renameSync(now, join(failed, name + part)); }
    copyFileSync(good, now);
  }
  commit(id, place);
  return journal.files;
}

/** Undo an attempt whose process is gone. Returns the ids put right. */
export function recover(id, place = PLACE) {
  if (!existsSync(place.stable)) return [];
  return (id ? [id] : readdirSync(place.stable)).filter((name) => {
    const journal = readJson(join(place.stable, name, "journal.json"), null);
    if (!journal || (journal.pid !== process.pid && isAlive(journal.pid))) return false;
    restore(name, place);
    return true;
  });
}
