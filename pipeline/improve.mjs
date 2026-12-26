// Rule-based optimisation of a finished episode: measure, propose small corrections, try them,
// keep only what measures better and breaks nothing, put everything back otherwise. No model
// and no learning: a fixed set of rules, plus a record of what was found and what helped.
//
// It writes `episodes/<id>/tuning.json` (camera margins, sound offsets, the limiter's ceiling)
// and `quality/`, never a scene, a character or the engine. Approved episodes are not touched.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, config } from "./env.mjs";
import { loadEpisode } from "./episode.mjs";
import { inspect } from "./check.mjs";
import { BLOCKING, count, issue, weight } from "./issues.mjs";

// Bounds of what may change by itself, and of the work spent on it; `improve` in
// config/render.json overrides them. `cue` is in frames of the film.
export const LIMITS = { rounds: 3, minutes: 30, cpuMinutes: 25, memoryGB: 12, renders: 4, attempts: 3, scenes: 6, shift: 90, widen: 0.86, cue: 4, ...config.improve };
/**
 * How a run ended. COMPLETE: both formats rendered and passed. INCOMPLETE: nothing failed, but
 * not everything was checked. TIMEOUT: a limit was reached first. FAILED: a check failed and no
 * correction was involved. ROLLED_BACK: corrections were taken back. NEEDS_REVIEW: passed, with
 * findings a person should look at.
 */
export const STATUS = ["COMPLETE", "INCOMPLETE", "TIMEOUT", "FAILED", "ROLLED_BACK", "NEEDS_REVIEW"];
export function verdict({ final, expected, reports, stopped, changed, open }) {
  const failed = reports.some((r) => !r.passed), done = reports.length === expected;
  // Corrections nobody has seen rendered and checked in both formats do not stay.
  const keep = changed && !failed && done && final;
  const status = failed ? (changed ? "ROLLED_BACK" : "FAILED") : stopped === "time" || !done ? (changed ? "ROLLED_BACK" : "TIMEOUT") : !final ? "INCOMPLETE" : open.some((i) => i.severity !== "LOW" && i.severity !== "INFO") ? "NEEDS_REVIEW" : "COMPLETE";
  return { status, keep };
}
const QUALITY = join(ROOT, "quality");
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback);
function writeJson(file, data) {
  mkdirSync(join(file, ".."), { recursive: true });
  // Whole or not at all, even if the process dies here.
  writeFileSync(`${file}.partial`, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(`${file}.partial`, file);
}
export const tuningFile = (id) => join(ROOT, "episodes", id, "tuning.json");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** A camera correction that brings a lost subject back, within limits, or null. */
export function cameraFix(scene, found) {
  const { need, portrait } = found.autoFix, shots = scene.shots ?? [], i = shots.findLastIndex((s) => s.t <= found.sceneTime + 1e-6);
  const from = shots[i]?.t ?? 0, to = shots[i + 1]?.t ?? scene.duration, pad = 14;
  const both = need.left > 0 && need.right > 0;
  const dx = both ? 0 : clamp(need.right ? need.right + pad : need.left ? -(need.left + pad) : 0, -LIMITS.shift, LIMITS.shift);
  const dy = need.up && need.down ? 0 : clamp(need.down ? need.down + pad : need.up ? -(need.up + pad) : 0, -LIMITS.shift, LIMITS.shift);
  return dx || dy || both ? { from, to, portrait, dx: Math.round(dx), dy: Math.round(dy), zoom: both ? LIMITS.widen : 1 } : null;
}

/** Corrections for the problems that have a rule. */
export function candidates(episode, issues) {
  const out = [];
  for (const found of issues) {
    if (!found.autoFix || !BLOCKING.has(found.severity)) continue;
    const entry = episode.scenes.find((s) => s.name === found.scene);
    if (found.autoFix.kind === "camera") {
      const fix = cameraFix(entry.scene, found);
      if (fix) out.push({ issue: found.id, what: `camera ${found.scene} shot ${found.shot}: ${JSON.stringify(fix)}`, apply(t) { const list = ((((t.scenes ??= {})[found.scene] ??= {}).camera) ??= []); const at = list.findIndex((c) => c.from === fix.from && c.portrait === fix.portrait); if (at < 0) list.push(fix); else list[at] = { ...fix, dx: clamp(list[at].dx + fix.dx, -LIMITS.shift, LIMITS.shift), dy: clamp(list[at].dy + fix.dy, -LIMITS.shift, LIMITS.shift), zoom: Math.max(LIMITS.widen, Math.min(list[at].zoom, fix.zoom) * (list[at].dx || list[at].dy ? 0.94 : 1)) }; } });
    } else if (found.autoFix.kind === "cue" && Math.abs(found.autoFix.shift) <= LIMITS.cue / (episode.fps ?? 30)) {
      const { key, shift } = found.autoFix;
      out.push({ issue: found.id, what: `sound ${key} by ${(shift * 1000).toFixed(0)} ms`, apply(t) { (((t.scenes ??= {})[found.scene] ??= {}).cues ??= {})[key] = Math.round(shift * 10000) / 10000; } });
    }
  }
  return out;
}

/**
 * Try corrections one at a time: keep the ones after which the episode measures better.
 * `measure(tuning)` → issues, `write(tuning)` persists it. Bounded by rounds and time.
 */
export async function converge(tuning, { measure, propose, write, until = Infinity, rounds = LIMITS.rounds, clock = () => performance.now() }) {
  let best = tuning, issues = await measure(best);
  const before = issues, tried = [], spent = new Map(), touched = (t) => Object.keys(t.scenes ?? {}).length, first = touched(tuning);
  for (let round = 0; round < rounds; round++) {
    let better = false;
    for (const candidate of propose(issues)) {
      const tries = (spent.get(candidate.what) ?? 0) + 1;
      if (tries > LIMITS.attempts) continue;
      spent.set(candidate.what, tries);
      if (clock() > until) return { tuning: best, before, after: issues, tried, stopped: "time" };
      const trial = structuredClone(best);
      candidate.apply(trial);
      if (touched(trial) - first > LIMITS.scenes) continue;
      await write(trial);
      const now = await measure(trial), known = new Set(issues.filter((i) => BLOCKING.has(i.severity)).map((i) => i.id));
      const worse = now.filter((i) => BLOCKING.has(i.severity) && !known.has(i.id));
      const accepted = weight(now) < weight(issues) && !worse.length;
      tried.push({ issue: candidate.issue, what: candidate.what, accepted, before: weight(issues), after: weight(now), ...(worse.length && { broke: worse.map((i) => i.category) }) });
      if (accepted) { best = trial; issues = now; better = true; } else await write(best);
    }
    if (!better) return { tuning: best, before, after: issues, tried, stopped: "nothing left to improve" };
  }
  return { tuning: best, before, after: issues, tried, stopped: "rounds" };
}

const commitId = () => spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).stdout?.trim() ?? "";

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

/** The whole cycle for one episode; `final` also renders and checks both release formats. */
export async function improve(id, { final = false, mode, quality, log = console.log } = {}) {
  if (approvedEpisodes()[id]) throw new Error(`${id} is approved: its picture and sound are not changed automatically`);
  const until = performance.now() + LIMITS.minutes * 60000, cpu0 = process.cpuUsage(), file = tuningFile(id), original = existsSync(file) ? readFileSync(file, "utf8") : null;
  const restore = () => (original === null ? rmSync(file, { force: true }) : writeFileSync(file, original));
  const save = (tuning) => (Object.keys(tuning).length ? writeJson(file, tuning) : rmSync(file, { force: true }));
  const measure = async () => (await Promise.all(["full", "vertical"].map((profile) => inspect(id, { profile, mode, quality })))).flat().filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i);
  const { render } = await import("./render.mjs"), { qa } = await import("./qa.mjs");
  try {
    const episode = await loadEpisode(id, config.fps, { mode, quality });
    const beyond = () => (performance.now() > until ? "time" : process.cpuUsage(cpu0).user / 6e7 > LIMITS.cpuMinutes ? "cpu time" : process.memoryUsage.rss() / 2 ** 30 > LIMITS.memoryGB ? "memory" : null);
    log(`1. checking ${id} without rendering`);
    const result = await converge(readJson(file, {}), { measure, write: save, propose: (issues) => candidates(episode, issues), until });
    for (const t of result.tried) log(`   ${t.accepted ? "kept    " : "put back"} ${t.what} (${t.before} -> ${t.after})`);
    await save(result.tuning);
    log(`2. rendering ${final ? "both formats" : "a preview"}: only changed scenes are drawn again`);
    const reports = [], formats = final ? ["full", "vertical"] : ["preview"];
    let stopped = result.stopped;
    for (const [n, profile] of formats.entries()) {
      const limit = beyond() ?? (n >= LIMITS.renders ? "renders" : null);
      if (limit) { log(`   stopped: out of ${limit}`); stopped = "time"; break; }
      const r = await render(id, { profile, mode, quality, log: (m) => log(`   ${m}`) });
      const report = await qa(id, { profile, mode, quality });
      log(`   ${profile}: ${report.checks.filter((c) => c.pass).length}/${report.checks.length} checks, ${r.rendered} scene(s) drawn in ${r.seconds.toFixed(0)} s`);
      reports.push(report);
    }
    const failed = reports.flatMap((r) => r.checks.filter((c) => !c.pass).map((c) => issue({ episode: id, profile: r.profile, category: c.name, severity: "HIGH", actual: c.detail, expected: "pass" })));
    const changed = result.tried.some((t) => t.accepted);
    const { status, keep } = verdict({ final, expected: formats.length, reports, stopped, changed, open: result.after });
    // A correction the rendered film does not bear out, or nobody saw rendered in both formats,
    // is no correction.
    if (changed && !keep) { restore(); log("   corrections put back: not proven on both rendered formats"); }
    log(`   ${status}`);
    const summary = { episode: id, status, mode: episode.mode, before: count(result.before), after: count(result.after), corrections: result.tried, stopped, qa: reports.map((r) => ({ profile: r.profile, passed: r.checks.filter((c) => c.pass).length, of: r.checks.length, failed: r.checks.filter((c) => !c.pass).map((c) => c.name) })), kept: keep };
    remember(summary);
    writeJson(join(QUALITY, "episodes", `${id}.json`), { ...summary, issues: [...failed, ...result.after] });
    return { ...summary, open: [...failed, ...result.after] };
  } catch (error) {
    restore();
    throw error;
  }
}
