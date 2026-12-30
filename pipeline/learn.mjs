// `npm run learn`, `learn:evaluate`, `learn:status`, `learn:rollback`: the record of corrections,
// what it is good for, and who decides. Everything stays in quality/learning/ on this machine.
import { copyFileSync, existsSync, renameSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { ROOT } from "./env.mjs";
import { ORIGINS, PRACTICE, addTrials, fileOf, readJson, readTrials, writeJson } from "./learning/history.mjs";
import { ACTIONS, EVALUATION, TUNABLES, decides, readPolicy, realTrials, setPolicy, undoPolicy } from "./learning/policy.mjs";
import { FILMS, detection, evaluate, practise } from "./learning/evaluate.mjs";
import { MIN_ATTEMPTS, estimate, succeeded, valid } from "./learning/ranker.mjs";
import { recover } from "./learning/rollback.mjs";
import { approvedEpisodes, measureBoth } from "./improve.mjs";

const engine = () => spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).stdout?.trim() ?? "";
const backup = (origin) => `${fileOf(origin)}.before`;

/** Practise on faults made for it and add the trials to the simulated record. */
export async function learn({ dry = false, perShot = 1, seed, log = console.log } = {}) {
  const policy = readPolicy();
  if (policy.mode === "off") return { status: "SKIPPED", why: "learning is off (npm run learn -- --observe turns it on)" };
  if (policy.frozen && !dry) return { status: "SKIPPED", why: "learning is frozen (npm run learn -- --unfreeze)" };
  const had = readTrials("simulated"), trials = await practise(FILMS, { perShot, seed: seed ?? 2 + new Set(had.map((t) => t.at?.slice(0, 16))).size, engine: engine(), log });
  if (dry) return { status: "SKIPPED", why: "dry run: nothing written", trials: trials.length, won: trials.filter(succeeded).length };
  if (existsSync(fileOf("simulated"))) copyFileSync(fileOf("simulated"), backup("simulated"));
  addTrials(trials);
  return { status: "COMPLETE", trials: trials.length, won: trials.filter(succeeded).length, total: had.length + trials.length };
}

export async function learnEvaluate({ perShot = 3, log = console.log } = {}) {
  const trials = readTrials("simulated");
  if (trials.length < 30) return { status: "INCOMPLETE", why: `${trials.length} trials are too few to judge; run npm run learn first` };
  const result = { ...(await evaluate(trials, { perShot, log })), detection: await detection(FILMS, { perShot, log }) };
  writeJson(EVALUATION, result);
  return { status: "COMPLETE", ...result };
}

export function learnStatus() {
  const policy = readPolicy(), data = Object.fromEntries(ORIGINS.map((origin) => { const t = readTrials(origin); return [origin, { trials: t.length, won: t.filter(succeeded).length, episodes: [...new Set(t.map((x) => x.episode))] }]; })), evaluation = readJson(EVALUATION, null);
  const all = ORIGINS.flatMap((origin) => readTrials(origin)).filter(valid), categories = [...new Set(all.map((t) => t.features.category))];
  const known = categories.flatMap((category) => Object.entries(ACTIONS).filter(([, a]) => a.for.includes(category)).map(([action]) => ({ category, action, ...(estimate(action, { category }, all.map((t) => ({ ...t, features: { category: t.features.category } }))) ?? { attempts: all.filter((t) => t.action === action && t.features.category === category).length, value: null }) })));
  // What the record would try first; only shown, the rules still decide.
  const suggestions = policy.mode === "suggest" ? Object.fromEntries(categories.map((category) => [category, known.filter((k) => k.category === category && k.value !== null).sort((a, b) => b.value - a.value).map((k) => k.action)])) : undefined;
  return { mode: policy.mode, frozen: policy.frozen, disabled: policy.disabled, deciding: decides(policy, evaluation), minimum: MIN_ATTEMPTS, real: { trials: realTrials(), needed: policy.minReal }, data, known, ...(suggestions && { suggestions }), tunables: { observeOnly: true, groups: TUNABLES }, evaluation: evaluation && { at: evaluation.at, better: evaluation.better, paired: evaluation.paired, rules: evaluation.rules, learned: evaluation.learned, detection: evaluation.detection?.layout }, approved: Object.keys(approvedEpisodes()) };
}

export function learnMode(change) {
  if (change.mode === "auto") { const { learned, why } = decides({ ...readPolicy(), ...change }); if (!learned) return { status: "FAILED", why: `rules stay in charge: ${why}` }; }
  return { status: "COMPLETE", policy: setPolicy(change) };
}

/** Undo the last `learn`, the last change of mode, and every attempt that ended half way. */
export function learnRollback() {
  const undone = [];
  for (const origin of PRACTICE) if (existsSync(backup(origin))) { renameSync(backup(origin), fileOf(origin)); undone.push(`the last practice (${origin})`); }
  const policy = undoPolicy();
  if (policy) undone.push(`the learning mode (now ${policy.mode})`);
  for (const id of recover()) undone.push(`an unfinished run of ${id}`);
  return { status: undone.length ? "ROLLED_BACK" : "SKIPPED", undone };
}

/** Delete practice data only; real runs, people's words and the policy stay. */
export function learnReset() {
  const removed = {};
  for (const origin of PRACTICE) {
    const count = readTrials(origin).length;
    for (const file of [fileOf(origin), backup(origin)]) rmSync(file, { force: true });
    if (count) removed[origin] = count;
  }
  return { status: "COMPLETE", removed };
}

/** A person's word on an episode, kept with the trials that shaped it. */
export function feedback(id, good, note = "") {
  const last = readTrials("production").filter((t) => t.episode === id && t.accepted);
  addTrials([{ at: new Date().toISOString(), origin: "human_feedback", engine: engine(), episode: id, action: "feedback", features: { category: "feedback" }, before: null, after: null, accepted: good, note, about: last.slice(-10).map((t) => t.action) }]);
  return { status: "COMPLETE", file: fileOf("human_feedback") };
}

/**
 * The review page's export, as `readFeedback` returns it: { jobId, scores, comments, problems }.
 * Kept once; a file that did not pass its own checks, or says nothing, is not feedback.
 */
export function recordFeedback({ origin, jobId, scores = {}, comments = [], problems = [] }, { folder } = {}) {
  if (origin !== "human_feedback" || !jobId || problems.some((p) => p.severity !== "LOW" && p.severity !== "INFO")) return { status: "FAILED", why: "not a valid feedback export", problems };
  if (!Object.keys(scores).length && !comments.length) return { status: "SKIPPED", why: "no score and no comment" };
  const id = createHash("sha256").update(JSON.stringify([jobId, scores, comments])).digest("hex").slice(0, 12);
  if (readTrials("human_feedback", { folder }).some((t) => t.id === id)) return { status: "SKIPPED", why: "already recorded", id };
  addTrials([{ id, at: new Date().toISOString(), origin: "human_feedback", engine: engine(), episode: jobId, action: "feedback", features: { category: "feedback" }, before: null, after: null, scores, comments }], { folder });
  return { status: "COMPLETE", id, file: fileOf("human_feedback", folder) };
}
export const openIssues = measureBoth;
