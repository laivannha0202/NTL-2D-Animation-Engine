// What was tried, on what, and how it went: one line of JSON per trial, only ever added to.
// Trials on real films and trials on faults made for practice never share a file.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../env.mjs";

export const FOLDER = join(ROOT, "quality", "learning");
export const ORIGINS = ["production", "simulated"];
export const fileOf = (origin, folder = FOLDER) => {
  if (!ORIGINS.includes(origin)) throw new Error(`unknown origin "${origin}" (${ORIGINS.join(", ")})`);
  return join(folder, `trials.${origin}.jsonl`);
};

export function writeJson(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  // Whole or not at all, even if the process dies here.
  writeFileSync(`${file}.partial`, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(`${file}.partial`, file);
}
export const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);

/**
 * A trial: { origin, episode, scene, engine, features, action, patch, issue, severity, before,
 * after, accepted, broke, ms, outcome }. `outcome` says how the rendered film ended: null while
 * unknown, "kept", or "rolled back: <why>".
 */
export function addTrials(trials, { folder } = {}) {
  for (const origin of ORIGINS) {
    const own = trials.filter((t) => t.origin === origin);
    if (!own.length) continue;
    const file = fileOf(origin, folder);
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, own.map((t) => `${JSON.stringify(t)}\n`).join(""));
  }
}

export function readTrials(origin, { folder } = {}) {
  const file = fileOf(origin, folder);
  if (!existsSync(file)) return [];
  // A line cut short by a crash is no trial.
  return readFileSync(file, "utf8").split("\n").flatMap((line) => { try { return line ? [JSON.parse(line)] : []; } catch { return []; } });
}
