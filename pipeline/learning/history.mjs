// What was tried, on what, and how it went: one line of JSON per trial, only ever added to.
// Every origin has a file of its own, so practice never mixes with real films or with a person's
// word: `simulated` (faults made for practice), `technical_fixture` (the same on demo and test
// films), `production` (real runs), `human_feedback` (what a person said after watching).
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../env.mjs";

// NTL_LEARNING_DIR points a run (a test, an evaluation) at a copy of the record.
export const FOLDER = process.env.NTL_LEARNING_DIR || join(ROOT, "quality", "learning");
export const ORIGINS = ["production", "human_feedback", "simulated", "technical_fixture"];
/** What `reset` may delete: data made for practice, never anything real. */
export const PRACTICE = ["simulated", "technical_fixture"];
export const fileOf = (origin, folder = FOLDER) => {
  if (!ORIGINS.includes(origin)) throw new Error(`unknown origin "${origin}" (${ORIGINS.join(", ")})`);
  return join(folder, `trials.${origin}.jsonl`);
};

// Whole or not at all, even if the process dies half way or another run writes the same file.
export { writeJson } from "../files.mjs";
export const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);

/**
 * A trial: { id, at, origin, engine, episode, profile, scene, sceneKind, features, action, patch,
 * params: { before, after }, options, issue, severity, fault, before, after, accepted, decision,
 * broke, harmed, ms, outcome }. `outcome` says how the rendered film ended: null while unknown,
 * "kept", or "rolled back: <why>".
 */
export function addTrials(trials, { folder } = {}) {
  // Data of an unknown origin would otherwise vanish without a word.
  for (const t of trials) fileOf(t.origin, folder);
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
