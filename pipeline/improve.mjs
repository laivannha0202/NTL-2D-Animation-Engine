// Optimisation of a finished episode: measure, propose small corrections, try them, keep only
// what measures better in both formats and breaks nothing, put everything back otherwise.
//
// The corrections and their bounds are in learning/policy.mjs. Rules give the order they are
// tried in; the record of earlier trials may take that over (learning/ranker.mjs) once it has
// been shown to do better. It writes `episodes/<id>/tuning.json` and `quality/`, never a scene,
// a character or the engine. Approved episodes are not touched.
import { createHash } from "node:crypto";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { ROOT, config, pickEncoder } from "./env.mjs";
import { CONTRACTS, evidence } from "./contracts.mjs";
import { assertUnlocked } from "./lock.mjs";
import { loadEpisode, outputName } from "./episode.mjs";
import { inspect, pictureIssues } from "./check.mjs";
import { BLOCKING, count, issue, weight } from "./issues.mjs";
import { addTrials, readJson, readTrials, writeJson } from "./learning/history.mjs";
import { featuresOf } from "./learning/features.mjs";
import { ACTIONS, applyPatch, decides, readPolicy } from "./learning/policy.mjs";
import { rank } from "./learning/ranker.mjs";
import * as stable from "./learning/rollback.mjs";

// How much work one run may spend; `improve` in config/render.json overrides it. `trials` are
// measured without rendering; the two final renders have a budget of their own (`renders`).
export const LIMITS = { rounds: 3, trials: 40, perIssue: 4, minutes: 30, cpuMinutes: 25, memoryGB: 12, renders: 4, attempts: 3, scenes: 6, ...config.improve };
/**
 * How a run ended. COMPLETE: every format of its contract rendered and passed. INCOMPLETE: nothing failed, but
 * not everything was checked. TIMEOUT: a limit was reached first. FAILED: a check failed and no
 * correction was involved. ROLLED_BACK: corrections were taken back. NEEDS_REVIEW: passed, with
 * findings a person should look at.
 */
export const STATUS = ["COMPLETE", "INCOMPLETE", "TIMEOUT", "FAILED", "ROLLED_BACK", "NEEDS_REVIEW"];
export function verdict({ final, contract, candidate, reports, stopped, changed, open }) {
  // Exactly the formats the job was made for, each once, all of this candidate and this render.
  const { wrong, missing } = evidence(contract, reports, candidate), failed = wrong.length > 0 || reports.some((r) => r.passed !== true);
  const ended = failed ? "FAILED" : stopped === "time" ? "TIMEOUT" : missing.length || !final ? "INCOMPLETE" : open.some((i) => i.severity !== "LOW" && i.severity !== "INFO") ? "NEEDS_REVIEW" : "COMPLETE";
  // Corrections nobody has seen rendered and checked in every format do not stay.
  const keep = changed && ["COMPLETE", "NEEDS_REVIEW"].includes(ended);
  return { status: changed && !keep && (final || ended !== "INCOMPLETE") ? "ROLLED_BACK" : ended, keep, wrong, missing };
}
const QUALITY = join(ROOT, "quality");
export const tuningFile = (id) => join(ROOT, "episodes", id, "tuning.json");

/** One problem, whatever moment of the shot it is first seen at: what a correction must not add. */
export const problemKey = (i) => [i.profile, i.scene, i.shot, i.category, i.character, i.prop].join("|");

/**
 * Whether a camera correction is worth measuring: tried on the picture of its own format alone,
 * it adds no blocking problem and makes that picture no worse. The gates of `converge` still
 * judge whatever passes; this only spares them what they would put back.
 */
function promising(entryOf, seen, found, patch, tuning, apply) {
  if (patch.kind !== "camera") return true;
  const size = config.profiles[patch.portrait ? "vertical" : "full"], judge = (t) => {
    const own = t.scenes?.[found.scene]?.camera, entry = entryOf(found.scene, patch.portrait);
    const key = `${found.scene}|${patch.portrait}|${JSON.stringify(own ?? null)}`;
    if (!seen.has(key)) seen.set(key, pictureIssues({ ...entry, extra: { ...entry.extra, ...(own && { tuning: own }) } }, { episode: found.episode, scene: entry.name, start: entry.start, fps: found.fps }, size));
    return seen.get(key);
  };
  const before = judge(tuning), trial = structuredClone(tuning);
  apply(trial);
  const after = judge(trial), known = new Set(before.filter((i) => BLOCKING.has(i.severity)).map(problemKey));
  return !after.some((i) => BLOCKING.has(i.severity) && !known.has(problemKey(i))) && weight(after) <= weight(before);
}

/**
 * Corrections for the problems that have any, in the order the rules would try them. With
 * `tuning` (what has been kept so far) each camera correction is first tried on the picture;
 * `entryOf(scene, portrait)` says where to read that picture from.
 */
export function candidates(episode, issues, { disabled = [], tuning, entryOf = (name) => episode.scenes.find((s) => s.name === name) } = {}) {
  const seen = new Map();
  return issues.filter((i) => i.severity !== "INFO").flatMap((found) => {
    const entry = episode.scenes.find((s) => s.name === found.scene);
    if (!entry) return [];
    const options = Object.entries(ACTIONS).filter(([name, a]) => a.for.includes(found.category) && !disabled.includes(name));
    if (!options.length) return [];
    const features = featuresOf(entry, found);
    return options.flatMap(([action, { propose }]) => {
      const patch = propose(entry.scene, found);
      const apply = (t) => applyPatch(t, found.scene, patch);
      if (!patch || (tuning && !promising(entryOf, seen, { ...found, fps: episode.fps }, patch, tuning, apply))) return [];
      return [{ issue: found.id, category: found.category, severity: found.severity, scene: found.scene, action, features, patch, what: `${action} for ${found.category} in ${found.scene} at ${(found.sceneTime ?? 0).toFixed(1)}s${patch.portrait ? ", tall" : ""}`, apply }];
    });
  });
}

/**
 * Try corrections one at a time: keep the ones after which the episode measures better.
 * `measure(tuning)` → issues (with `.formats`, the weight of each format, when there are
 * several), `order(candidates)` → the order to try them in. Bounded by rounds, trials and time.
 */
export async function converge(tuning, { measure, propose, write = async () => {}, order = (list) => list, until = Infinity, rounds = LIMITS.rounds, trials = LIMITS.trials, clock = () => performance.now() }) {
  let best = tuning, issues = await measure(best);
  const before = issues, tried = [], spent = new Map(), touched = (t) => Object.keys(t.scenes ?? {}).length, first = touched(tuning), end = (stopped) => ({ tuning: best, before, after: issues, tried, stopped });
  const spend = (key, most) => { const n = (spent.get(key) ?? 0) + 1; if (n > most) return false; spent.set(key, n); return true; };
  for (let round = 0; round < rounds; round++) {
    const proposed = new Set(issues.map((i) => i.id));
    let better = false;
    const list = order(propose(issues, best));
    for (const candidate of list) {
      // Another correction has already settled it.
      if (proposed.has(candidate.issue) && !issues.some((i) => i.id === candidate.issue)) continue;
      if (!spend(candidate.what, LIMITS.attempts) || (proposed.has(candidate.issue) && !spend(candidate.issue, LIMITS.perIssue))) continue;
      if (clock() > until) return end("time");
      if (tried.length >= trials) return end("trials");
      const trial = structuredClone(best), t0 = performance.now();
      candidate.apply(trial);
      const was = best.scenes?.[candidate.scene] ?? null, now_ = trial.scenes?.[candidate.scene] ?? null, options = list.filter((c) => c.issue === candidate.issue).map((c) => c.action);
      if (touched(trial) - first > LIMITS.scenes) continue;
      await write(trial);
      const now = await measure(trial), known = new Set(issues.filter((i) => BLOCKING.has(i.severity)).map(problemKey));
      const worse = now.filter((i) => BLOCKING.has(i.severity) && !known.has(problemKey(i))), harmed = now.formats?.some((w, i) => w > issues.formats[i]);
      const accepted = weight(now) < weight(issues) && !worse.length && !harmed;
      tried.push({ issue: candidate.issue, what: candidate.what, accepted, before: weight(issues), after: weight(now), ms: Math.round(performance.now() - t0), ...(worse.length && { broke: worse.map((i) => i.category) }), ...(harmed && { harmed: true }), params: { before: was, after: now_ }, options, candidate });
      if (accepted) { best = trial; issues = now; better = true; } else await write(best);
    }
    if (!better) return end("nothing left to improve");
  }
  return end("rounds");
}

const commitId = () => spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).stdout?.trim() ?? "";
const FORMATS = CONTRACTS.dual;

export function remember(entry) {
  const file = join(QUALITY, "history.json"), history = readJson(file, []);
  history.push({ at: new Date().toISOString(), commit: commitId(), ...entry });
  // Enough to compare versions, small enough to read.
  writeJson(file, history.slice(-200));
}
export const approvedEpisodes = () => readJson(join(QUALITY, "approved.json"), { episodes: {} }).episodes;
export function approve(id) {
  const file = join(QUALITY, "approved.json"), data = readJson(file, { episodes: {} });
  data.episodes[id] = { at: new Date().toISOString().slice(0, 10), commit: commitId() };
  writeJson(file, data);
}

/** Both formats measured with a tuning that is only in memory; `.formats` are their weights. */
export async function measureBoth(id, tuning, { mode, quality } = {}) {
  const each = await Promise.all(FORMATS.map((profile) => inspect(id, { profile, mode, quality, tuning })));
  return Object.assign(each.flat().filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i), { formats: each.map(weight) });
}
/** What `tried` says for the record. */
export const trialsOf = (id, tried, { origin, engine, outcome = null, fault }) => tried.map(({ candidate, accepted, before, after, broke, ms, harmed, params, options }) => {
  const at = new Date().toISOString(), profile = candidate.features?.format === "portrait" ? "vertical" : "full";
  return { id: createHash("sha256").update(JSON.stringify([at, id, candidate.scene, candidate.action, candidate.patch, before, after, ms])).digest("hex").slice(0, 12), at, origin, engine, episode: id, profile, scene: candidate.scene, sceneKind: [candidate.features?.setting, candidate.features?.camera].filter(Boolean).join("/"), action: candidate.action, features: candidate.features, patch: candidate.patch, params, options, issue: candidate.issue, severity: candidate.severity, ...(fault && { fault }), before, after, accepted, decision: accepted ? "accepted" : "put back", ...(broke && { broke }), ...(harmed && { harmed }), ms, outcome: accepted ? outcome : null };
});

/**
 * The whole cycle for one episode; `final` also renders and checks both release formats.
 * `act`: "auto" (the default), "dry" (try, measure, change nothing) or "suggest" (only list).
 */
export async function improve(id, { final = false, act = "auto", mode, quality, log = console.log } = {}) {
  if (final && act === "auto") assertUnlocked(`improve ${id} --final`);
  if (approvedEpisodes()[id]) throw new Error(`${id} is approved: its picture and sound are not changed automatically`);
  for (const saved of stable.recover(id)) log(`0. ${saved}: a run that ended early was undone first`);
  const until = performance.now() + LIMITS.minutes * 60000, cpu0 = process.cpuUsage(), file = tuningFile(id), policy = readPolicy(), { learned, why } = decides(policy);
  const episode = await loadEpisode(id, config.fps, { mode, quality }), known = learned ? [...readTrials("production"), ...readTrials("simulated")] : [];
  const order = (list) => (learned ? rank(list, known) : list), propose = (issues, tuning) => candidates(episode, issues, { ...policy, tuning }), measure = (tuning) => measureBoth(id, tuning, { mode, quality });
  log(`1. checking ${id} without rendering; order of corrections: ${learned ? "learned" : `rules (${why})`}`);
  const start = readJson(file, {});
  if (act === "suggest") {
    const open = await measure(start), list = order(propose(open));
    for (const c of list) log(`   ${c.what}${c.estimate ? ` (success ${(c.estimate.success * 100).toFixed(0)}% of ${c.estimate.attempts})` : ""}`);
    return { episode: id, status: "INCOMPLETE", before: count(open), after: count(open), corrections: [], suggestions: list.map(({ what, action, patch }) => ({ what, action, patch })), stopped: "suggestions only", qa: [], kept: false, open };
  }
  const beyond = () => (performance.now() > until ? "time" : process.cpuUsage(cpu0).user / 6e7 > LIMITS.cpuMinutes ? "cpu time" : process.memoryUsage.rss() / 2 ** 30 > LIMITS.memoryGB ? "memory" : null);
  const result = await converge(start, { measure, propose, order, until });
  for (const t of result.tried) log(`   ${t.accepted ? "kept    " : "put back"} ${t.what} (${t.before} -> ${t.after})`);
  const changed = result.tried.some((t) => t.accepted), corrections = result.tried.map(({ candidate, ...t }) => ({ ...t, action: candidate.action, patch: candidate.patch }));
  if (act === "dry") return { episode: id, status: "INCOMPLETE", before: count(result.before), after: count(result.after), corrections, stopped: `dry run: nothing written (${result.stopped})`, qa: [], kept: false, open: result.after };

  const formats = final ? FORMATS : CONTRACTS.preview, engine = commitId();
  const learn = (outcome) => { if (policy.mode !== "off" && !policy.frozen) addTrials(trialsOf(id, result.tried, { origin: "production", engine, outcome })); };
  const { render, segmentJobs } = await import("./render.mjs"), { qa } = await import("./qa.mjs");
  stable.begin(id, formats.map((profile) => outputName(episode, profile)));
  try {
    if (Object.keys(result.tuning).length) writeJson(file, result.tuning); else if (existsSync(file)) rmSync(file);
    // The same pictures and tuning for every report of this run.
    const encoder = pickEncoder(), jobs = await Promise.all(FORMATS.map(async (profile) => segmentJobs(await loadEpisode(id, config.fps, { profile, mode, quality }), profile, encoder, episode.fps).map((j) => j.file)));
    const candidate = createHash("sha256").update(JSON.stringify([result.tuning, jobs])).digest("hex").slice(0, 12);
    log(`2. rendering ${final ? "both formats" : "a preview"} of candidate ${candidate}: only changed scenes are drawn again`);
    const reports = [];
    let { stopped } = result;
    for (const [n, profile] of formats.entries()) {
      const limit = beyond() ?? (n >= LIMITS.renders ? "renders" : null);
      if (limit) { log(`   stopped: out of ${limit}`); stopped = "time"; break; }
      const r = await render(id, { profile, mode, quality, log: (m) => log(`   ${m}`) });
      const report = await qa(id, { profile, mode, quality });
      log(`   ${profile}: ${report.checks.filter((c) => c.pass).length}/${report.checks.length} checks, ${r.rendered} scene(s) drawn in ${r.seconds.toFixed(0)} s`);
      reports.push({ ...report, candidate, rendered: r.sha256 });
    }
    const failed = reports.flatMap((r) => r.checks.filter((c) => !c.pass).map((c) => issue({ episode: id, profile: r.profile, category: c.name, severity: "HIGH", actual: c.detail, expected: "pass" })));
    // Judged over the whole run: a correction that settled nothing in the end is none.
    const { status, keep, wrong, missing } = verdict({ final, contract: formats, candidate, reports, stopped, changed: changed && weight(result.after) < weight(result.before), open: result.after });
    for (const text of [...wrong, ...missing.map((p) => `thiếu khổ ${p}`)]) log(`   ${text}`);
    // Neither an unproven correction nor a film that fails or lacks a format replaces what was good.
    if (["COMPLETE", "NEEDS_REVIEW"].includes(status) || (status === "INCOMPLETE" && !changed && !missing.length)) stable.commit(id);
    else { stable.restore(id); log(`   put back the last good state${changed ? ": corrections not proven on both rendered formats" : ""}`); }
    learn(keep ? "kept" : `rolled back: ${status}`);
    log(`   ${status}`);
    const summary = { episode: id, status, mode: episode.mode, candidate, order: learned ? "learned" : "rules", before: count(result.before), after: count(result.after), corrections, stopped, qa: reports.map((r) => ({ profile: r.profile, passed: r.checks.filter((c) => c.pass).length, of: r.checks.length, failed: r.checks.filter((c) => !c.pass).map((c) => c.name) })), kept: keep };
    remember(summary);
    writeJson(join(QUALITY, "episodes", `${id}.json`), { ...summary, issues: [...failed, ...result.after] });
    return { ...summary, open: [...failed, ...result.after] };
  } catch (error) {
    stable.restore(id);
    learn(`rolled back: ${error.message.slice(0, 120)}`);
    throw error;
  }
}
