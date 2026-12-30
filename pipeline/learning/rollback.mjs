// The last good state of an episode, kept aside while something new is tried: its tuning and its
// finished films. Whatever ends the attempt early, the next run finds the journal and puts them
// back before it does anything else.
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { ROOT, isAlive } from "../env.mjs";
import { RUN_ID, hashFile, register, replaceFile, runAlive, writeJson, writeWhole } from "../files.mjs";
import { removedHashes } from "../clean-videos.mjs";
import { readJson } from "./history.mjs";

const PLACE = { stable: join(ROOT, "cache", "stable"), output: join(ROOT, "output"), episodes: join(ROOT, "episodes"), failed: join(ROOT, "cache", "failed") };
const PARTS = [".mp4", ".wav", ".cues.json", ".master.json", ".qa.json", ".render.json"];

// Films are replaced by renaming, so a second name for the same bytes is as good as a copy.
function keep(from, to) {
  if (from.endsWith(".mp4")) try { return linkSync(from, to); } catch { /* another disk, or no links here */ }
  copyFileSync(from, to);
}

// Of an attempt: is somebody still at it? Journals of older versions have only a process number.
const owned = (journal) => (journal.runId ? journal.runId !== RUN_ID && runAlive(journal.runId) : journal.pid !== process.pid && isAlive(journal.pid));

/**
 * Set aside tuning and films (`names`: output names without extension) of episode `id`. `key`
 * names the attempt, for one that has smaller ones inside it.
 */
export function begin(id, names, place = PLACE, key = id) {
  recover(key, place);
  const dir = join(place.stable, key), held = readJson(join(dir, "journal.json"), null);
  if (held && owned(held)) throw new Error(`${key}: một tiến trình khác đang dựng tập này (${held.runId ?? held.pid})`);
  const tuning = join(place.episodes, id, "tuning.json"), files = [];
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const name of names) for (const part of PARTS) if (existsSync(join(place.output, name + part))) { keep(join(place.output, name + part), join(dir, name + part)); files.push(name + part); }
  // Written last: a journal means everything it names is there.
  writeJson(join(dir, "journal.json"), { id, runId: register(), pid: process.pid, at: new Date().toISOString(), names, files, tuning: existsSync(tuning) ? readFileSync(tuning, "utf8") : null });
}

/** What was tried stays; the state set aside is dropped. */
export const commit = (id, place = PLACE) => rmSync(join(place.stable, id), { recursive: true, force: true });

/**
 * Put the good state back. What failed is moved to cache/failed/ for a look; returns the files put
 * back. Films removed on purpose (`removed`: their hashes) stay removed.
 */
export function restore(key, place = PLACE, removed = removedHashes()) {
  const dir = join(place.stable, key), journal = readJson(join(dir, "journal.json"), null);
  if (!journal) return null;
  const { id = key } = journal, back = [];
  const tuning = join(place.episodes, id, "tuning.json"), failed = join(place.failed, key);
  if (journal.tuning === null) rmSync(tuning, { force: true }); else if (existsSync(join(place.episodes, id))) writeWhole(tuning, journal.tuning);
  mkdirSync(failed, { recursive: true });
  for (const name of journal.names) for (const part of PARTS) {
    const now = join(place.output, name + part), good = join(dir, name + part);
    // Nothing to go back to: a first film that failed is still worth seeing where it is.
    if (!journal.files.includes(name + part)) continue;
    if (existsSync(now)) { rmSync(join(failed, name + part), { force: true }); replaceFile(now, join(failed, name + part)); }
    if (!existsSync(good) || (part === ".mp4" && removed.size && removed.has(hashFile(good)))) continue;
    copyFileSync(good, now);
    back.push(name + part);
  }
  commit(key, place);
  return back;
}

/** Undo an attempt whose process is gone. Returns the ids put right. */
export function recover(id, place = PLACE) {
  if (!existsSync(place.stable)) return [];
  return (id ? [id] : readdirSync(place.stable)).filter((name) => {
    const journal = readJson(join(place.stable, name, "journal.json"), null);
    if (!journal || owned(journal)) return false;
    restore(name, place);
    return true;
  });
}
