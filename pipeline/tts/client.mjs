// The Node side of one worker process: one request at a time, with timeout and cancellation.
// A worker that timed out, was cancelled or died is killed: its state is unknown.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { lowPriority } from "../env.mjs";
import { pythonOf, workerEnv } from "./home.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "worker.py");

/** Command of the real worker. Tests replace this with a script of their own. */
export function launchWorker({ role, repo, device = "cpu", threads = 0, batch = 1 }) {
  return [pythonOf(role === "tts" ? "tts-venv" : "asr-venv"), ["-u", SCRIPT, "--role", role, "--repo", repo, "--device", device, "--threads", String(threads), "--batch", String(batch)]];
}

export class WorkerError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function startWorker([cmd, args], { offline = true, log = () => {} } = {}) {
  // lowPriority also registers the child, so it is killed with this process whatever ends it.
  const child = lowPriority(spawn(cmd, args, { env: workerEnv(offline), stdio: ["pipe", "pipe", "pipe"], windowsHide: true }));
  const pending = new Map();
  let nextId = 1;
  let dead = null;
  let tail = "";
  const fail = (error) => {
    dead ??= error;
    for (const p of pending.values()) p.reject(dead);
    pending.clear();
  };
  const exited = new Promise((resolve) => {
    child.on("error", (e) => { fail(new WorkerError("WORKER_DIED", `không chạy được worker: ${e.message}`)); resolve(); });
    child.on("close", (code, signal) => { fail(new WorkerError("WORKER_DIED", `worker đã thoát (${signal ?? code}): ${tail.slice(-800)}`)); resolve(); });
  });
  child.stdin.on("error", () => {}); // the close handler reports the cause
  child.stderr.on("data", (d) => { tail = (tail + d).slice(-4000); log(String(d).trimEnd()); });
  createInterface({ input: child.stdout }).on("line", (line) => {
    let msg;
    try { msg = JSON.parse(line); } catch { return log(`worker: dòng không phải JSON: ${line.slice(0, 200)}`); }
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if (msg.ok) p.resolve(msg.data);
    else p.reject(new WorkerError(msg.error.code, msg.error.message));
  });

  const kill = () => {
    dead ??= new WorkerError("WORKER_DIED", "worker đã bị dừng");
    child.kill("SIGKILL");
  };

  function request(op, body = {}, { timeout = 120_000, signal } = {}) {
    if (dead) return Promise.reject(dead);
    if (signal?.aborted) return Promise.reject(signal.reason);
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const stop = (error) => { pending.delete(id); done(); kill(); reject(error); };
      const timer = setTimeout(() => stop(new WorkerError("TIMEOUT", `worker không trả lời "${op}" sau ${timeout} ms`)), timeout);
      const abort = () => stop(signal.reason);
      const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", abort); };
      signal?.addEventListener("abort", abort, { once: true });
      pending.set(id, { resolve: (v) => { done(); resolve(v); }, reject: (e) => { done(); reject(e); } });
      child.stdin.write(`${JSON.stringify({ id, op, ...body })}\n`);
    });
  }

  async function close(timeout = 5000) {
    if (!dead) await request("quit", {}, { timeout }).catch(() => {});
    child.stdin.end();
    const timer = setTimeout(kill, timeout);
    await exited;
    clearTimeout(timer);
  }
  return { request, close, kill, get alive() { return !dead; }, pid: child.pid };
}
