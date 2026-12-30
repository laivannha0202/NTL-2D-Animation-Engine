// Runs the steps of a job. A step is made again only when what it reads, or the code it runs, is
// not what its checkpoint was made from: its key is a hash of both. `needs` names the steps it
// reads and picks from each only the part it uses, so a change elsewhere in there costs nothing.
//
//   { name, needs: { step: (data) => part }, uses: { any other input }, code: [files], lane,
//     minutes, retries, run({ inputs, dir, signal, log }) → { data, files?: [paths], state? } }
import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { sourceHash } from "../episode.mjs";
import { acquire, hashFile } from "../files.mjs";

// Order of keys is not a difference.
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === "object" ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join()}}` : JSON.stringify(v) ?? "null");
export const keyOf = (value) => createHash("sha256").update(stable(value)).digest("hex");

/** Failures that would only happen again: another attempt is no use. */
const FINAL = new Set(["PRODUCTION_LOCKED", "NEEDS_RESEARCH", "MODEL_MISSING", "RECURSION", "OMP_MISSING", "OMP_BUDGET", "OMP_QUOTA", "VOICE_CHANGED", "TTS_EMPTY_TEXT", "CHECK_FAILED", "RESOURCE_LOCKED"]);
const BLOCKS = new Set(["PRODUCTION_LOCKED", "MODEL_MISSING", "RECURSION", "OMP_MISSING", "OMP_BUDGET", "OMP_QUOTA", "OMP_PROVIDER"]);
export const stateOf = (error) => (error.name === "AbortError" || error.code === "CANCELLED" ? "CANCELLED" : error.code === "NEEDS_RESEARCH" ? "NEEDS_RESEARCH" : error.code === "NEEDS_REVIEW" ? "NEEDS_REVIEW" : BLOCKS.has(error.code) ? "BLOCKED" : "FAILED");

function reuse(job, step, key) {
  const had = job.checkpoint(step.name);
  if (!had || had.key !== key) return null;
  // The files of a checkpoint are part of it: gone or damaged means made again.
  return had.files.every((f) => { const file = join(job.dir, f.file); return existsSync(file) && hashFile(file) === f.sha256; }) ? had : null;
}

export async function runSteps(job, steps, { retries = 1, lanes = {}, log = () => {}, poll = 400 } = {}) {
  const names = new Set();
  for (const s of steps) { if (names.has(s.name)) throw new Error(`bước ${s.name} bị trùng`); for (const need of Object.keys(s.needs ?? {})) if (!names.has(need)) throw new Error(`bước ${s.name} cần ${need}, chưa có trước nó`); names.add(s.name); }
  const release = acquire(`job-${job.jobId}`), stop = new AbortController(), done = new Map(), ran = [], reused = [];
  job.clearCancel();
  const watch = setInterval(() => { if (job.cancelled) stop.abort(Object.assign(new Error("đã hủy theo yêu cầu"), { code: "CANCELLED" })); else if (existsSync(job.dir)) job.set({ heartbeat: new Date().toISOString() }); }, poll);
  const free = new Map(), waiting = new Map();
  const enter = async (lane) => { const n = free.get(lane) ?? lanes[lane] ?? 1; if (n > 0) { free.set(lane, n - 1); return; } await new Promise((ok) => waiting.set(lane, [...(waiting.get(lane) ?? []), ok])); };
  const leave = (lane) => { const next = waiting.get(lane)?.shift(); if (next) next(); else free.set(lane, (free.get(lane) ?? 0) + 1); };

  const one = async (step) => {
    const inputs = {};
    for (const [need, pick] of Object.entries(step.needs ?? {})) inputs[need] = pick((await done.get(need)).data);
    const code = sourceHash(step.code ?? []), key = keyOf([step.name, code, inputs, step.uses ?? null]);
    const had = reuse(job, step, key);
    if (had) { reused.push(step.name); job.set({ steps: { [step.name]: { ...job.status().steps[step.name], status: "CACHED" } } }); return had; }
    const lane = step.lane ?? "code";
    await enter(lane);
    const row = { status: "RUNNING", inputHash: key, version: code, dependsOn: Object.keys(step.needs ?? {}), startedAt: new Date().toISOString(), retries: 0 };
    try {
      stop.signal.throwIfAborted();
      log(`▶ ${step.title ?? step.name}`);
      job.set({ steps: { [step.name]: row } });
      for (;;) {
        const cpu = process.cpuUsage(), t0 = performance.now(), limit = AbortSignal.timeout((step.minutes ?? 10) * 60000), signal = AbortSignal.any([stop.signal, limit]);
        try {
          const dir = join(job.dir, step.folder ?? step.name);
          mkdirSync(dir, { recursive: true });
          const aborted = new Promise((_, no) => signal.addEventListener("abort", () => no(stop.signal.aborted ? stop.signal.reason : Object.assign(new Error(`${step.name} quá ${step.minutes ?? 10} phút`), { code: "TIMEOUT" })), { once: true }));
          aborted.catch(() => {});
          const { data, files = [], state = "VERIFIED" } = await Promise.race([step.run({ inputs, dir, signal, log }), aborted]);
          const made = { key, data, files: files.map((f) => ({ file: relative(job.dir, f).replaceAll("\\", "/"), sha256: hashFile(f) })) };
          job.save(step.name, made);
          const used = process.cpuUsage(cpu);
          Object.assign(row, { status: state, endedAt: new Date().toISOString(), seconds: Math.round((performance.now() - t0) / 100) / 10, cpuSeconds: Math.round((used.user + used.system) / 1e5) / 10, rssMB: Math.round(process.memoryUsage.rss() / 2 ** 20), outputHash: keyOf([data, made.files]), outputs: made.files.map((f) => f.file) });
          job.set({ steps: { [step.name]: row } });
          ran.push(step.name);
          log(`✓ ${step.title ?? step.name} (${row.seconds} giây)`);
          return made;
        } catch (error) {
          if (stop.signal.aborted || FINAL.has(error.code) || row.retries >= (step.retries ?? retries)) throw error;
          row.retries++;
          row.lastError = `${error.code ?? ""} ${error.message}`.trim().slice(0, 500);
          job.set({ steps: { [step.name]: row } });
          log(`↻ ${step.title ?? step.name}: thử lại lần ${row.retries} (${row.lastError.slice(0, 160)})`);
        }
      }
    } catch (error) {
      if (!error.step) { error.step = step.name; job.set({ steps: { [step.name]: { ...row, status: stateOf(error), endedAt: new Date().toISOString(), error: `${error.code ?? ""} ${error.message}`.trim().slice(0, 1500), ...(error.problems && { problems: error.problems.slice(0, 50) }) } } }); }
      throw error;
    } finally { leave(lane); }
  };

  try {
    job.set({ state: "RUNNING", error: null, stoppedAt: null });
    for (const step of steps) { const p = one(step); p.catch(() => {}); done.set(step.name, p); }
    // The first failure stops what is still running; nothing is left working behind it.
    await Promise.all(done.values()).catch(async (error) => { if (!stop.signal.aborted) stop.abort(error); await Promise.allSettled(done.values()); throw error; });
    return { data: Object.fromEntries(await Promise.all([...done].map(async ([name, p]) => [name, (await p).data]))), ran, reused };
  } catch (error) {
    job.set({ state: stateOf(error), stoppedAt: error.step ?? null, error: `${error.code ?? ""} ${error.message}`.trim().slice(0, 1500) });
    job.log("dừng", { step: error.step, code: error.code, message: error.message });
    throw error;
  } finally { clearInterval(watch); release(); }
}
