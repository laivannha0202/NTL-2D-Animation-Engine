// `npm run learn`, `learn:evaluate`, `learn:status`, `learn:rollback`: the record of corrections,
// what it is good for, and who decides. Everything stays in quality/learning/ on this machine.
import { copyFileSync, existsSync, renameSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { ROOT } from "./env.mjs";
import { ORIGINS, addTrials, fileOf, readJson, readTrials, writeJson } from "./learning/history.mjs";
import { ACTIONS, EVALUATION, decides, readPolicy, setPolicy, undoPolicy } from "./learning/policy.mjs";
import { FILMS, evaluate, practise } from "./learning/evaluate.mjs";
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
  const result = await evaluate(trials, { perShot, log });
  writeJson(EVALUATION, result);
  return { status: "COMPLETE", ...result };
}

export function learnStatus() {
  const policy = readPolicy(), data = Object.fromEntries(ORIGINS.map((origin) => { const t = readTrials(origin); return [origin, { trials: t.length, won: t.filter(succeeded).length, episodes: [...new Set(t.map((x) => x.episode))] }]; })), evaluation = readJson(EVALUATION, null);
  const all = ORIGINS.flatMap((origin) => readTrials(origin)).filter(valid), categories = [...new Set(all.map((t) => t.features.category))];
  const known = categories.flatMap((category) => Object.entries(ACTIONS).filter(([, a]) => a.for.includes(category)).map(([action]) => ({ category, action, ...(estimate(action, { category }, all.map((t) => ({ ...t, features: { category: t.features.category } }))) ?? { attempts: all.filter((t) => t.action === action && t.features.category === category).length, value: null }) })));
  return { mode: policy.mode, frozen: policy.frozen, disabled: policy.disabled, deciding: decides(policy, evaluation), minimum: MIN_ATTEMPTS, data, known, evaluation: evaluation && { at: evaluation.at, better: evaluation.better, paired: evaluation.paired, rules: evaluation.rules, learned: evaluation.learned }, approved: Object.keys(approvedEpisodes()) };
}

export function learnMode(change) {
  if (change.mode === "auto") { const { learned, why } = decides({ mode: "auto" }); if (!learned) return { status: "FAILED", why: `rules stay in charge: ${why}` }; }
  return { status: "COMPLETE", policy: setPolicy(change) };
}

/** Undo the last `learn`, the last change of mode, and every attempt that ended half way. */
export function learnRollback() {
  const undone = [], file = fileOf("simulated");
  if (existsSync(backup("simulated"))) { renameSync(backup("simulated"), file); undone.push("the last practice"); }
  const policy = undoPolicy();
  if (policy) undone.push(`the learning mode (now ${policy.mode})`);
  for (const id of recover()) undone.push(`an unfinished run of ${id}`);
  return { status: undone.length ? "ROLLED_BACK" : "SKIPPED", undone };
}

/** A person's word on an episode, kept with the trials that shaped it. */
export function feedback(id, good, note = "") {
  const file = fileOf("production"), last = readTrials("production").filter((t) => t.episode === id && t.accepted);
  addTrials([{ at: new Date().toISOString(), origin: "production", engine: engine(), episode: id, action: "feedback", features: { category: "feedback" }, before: null, after: null, accepted: good, note, about: last.slice(-10).map((t) => t.action) }]);
  return { status: "COMPLETE", file };
}
export const openIssues = measureBoth;
