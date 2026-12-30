// Who owns a temporary file, and writing files so that no other run can see or spoil half of one.
//
// Every process has a run id, which is in the name of everything temporary it makes, and a card
// in cache/runs/ with its process, machine and a heartbeat. A process number alone proves
// nothing: it is reused, and in another container the same number is somebody else.
import { closeSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, readlinkSync, renameSync, rmSync, statSync, utimesSync, writeFileSync, writeSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RUNS = join(ROOT, "cache", "runs");
export const RUN_ID = `r${randomBytes(6).toString("hex")}`;
const BEAT = 15000;
// A run whose process cannot be seen from here counts as gone after this long without a sign.
const SILENT = 10 * 60000;

const space = (() => { try { return readlinkSync("/proc/self/ns/pid"); } catch { return ""; } })();
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };
/** When process `pid` started, where the system tells: a reused number has another start. */
function startOf(pid) {
  try { const s = readFileSync(`/proc/${pid}/stat`, "utf8"); return s.slice(s.lastIndexOf(")") + 2).split(" ")[19]; } catch { return null; }
}

let registered = false;
/** Sign in this run once: a card and a heartbeat until the process ends. */
export function register() {
  if (registered) return RUN_ID;
  registered = true;
  const card = join(RUNS, `${RUN_ID}.json`);
  mkdirSync(RUNS, { recursive: true });
  writeFileSync(card, JSON.stringify({ runId: RUN_ID, pid: process.pid, start: startOf(process.pid), host: os.hostname(), space, at: new Date().toISOString() }));
  setInterval(() => { try { const now = new Date(); utimesSync(card, now, now); } catch { /* cache cleared meanwhile */ } }, BEAT).unref();
  process.on("exit", () => rmSync(card, { force: true }));
  // Cards of runs that were killed. What they left behind counts as abandoned without a card too.
  for (const name of readdirSync(RUNS)) if (!runAlive(name.slice(0, -5))) rmSync(join(RUNS, name), { force: true });
  return RUN_ID;
}

/** Whether the run may still be using its files. When in doubt: yes. */
export function runAlive(runId, { folder = RUNS, now = Date.now() } = {}) {
  if (runId === RUN_ID) return true;
  let card, beat;
  try { const file = join(folder, `${runId}.json`); card = JSON.parse(readFileSync(file, "utf8")); beat = statSync(file).mtimeMs; } catch { return false; }
  if (card.host === os.hostname() && card.space === space) {
    if (!pidAlive(card.pid)) return false;
    const start = startOf(card.pid);
    if (start !== null && card.start !== null) return start === card.start;
  }
  return now - beat < SILENT;
}

const OWNER = /\.(r[0-9a-f]{12})\./, OLD_OWNER = /\.(\d+)\.(?:partial\.|[^.]+$)/;
/** Whether a temporary file or folder was left behind. Names of older versions have a process number, or nothing. */
export function abandoned(path, { now = Date.now() } = {}) {
  const name = `${path.split(/[\\/]/).at(-1)}.`, run = name.match(OWNER)?.[1];
  if (run) return !runAlive(run, { now });
  const pid = Number(name.slice(0, -1).match(OLD_OWNER)?.[1]);
  if (pid && pidAlive(pid)) return false;
  try { return now - statSync(path).mtimeMs > SILENT; } catch { return false; }
}

/** A name beside `file` that only this run writes to. */
export function partialOf(file) {
  const ext = extname(file);
  return `${ext ? file.slice(0, -ext.length) : file}.${register()}.${randomBytes(3).toString("hex")}.partial${ext}`;
}

/** Remove what gone runs left in `dir`; returns how many. Something still held open stays for the next time. */
export function sweep(dir, match = (name) => name.includes(".partial")) {
  let names;
  try { names = readdirSync(dir); } catch { return 0; }
  let gone = 0;
  for (const name of names) {
    if (!match(name) || !abandoned(join(dir, name))) continue;
    try { rmSync(join(dir, name), { recursive: true, force: true }); gone++; } catch { /* held by another program */ }
  }
  return gone;
}

/** SHA-256 of a file's bytes, read in pieces: films do not have to fit in memory. */
export function hashFile(file) {
  const hash = createHash("sha256"), block = Buffer.alloc(1 << 20), fd = openSync(file, "r");
  try { for (let n; (n = readSync(fd, block, 0, block.length, null)) > 0;) hash.update(block.subarray(0, n)); } finally { closeSync(fd); }
  return hash.digest("hex");
}

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** Rename over whatever is there. Windows refuses for a moment while somebody reads the old file. */
export function replaceFile(from, to) {
  for (let n = 0; ; n++) {
    try { return renameSync(from, to); } catch (error) {
      if (!["EPERM", "EACCES", "EBUSY"].includes(error.code) || n >= 20) throw error;
      pause(50);
    }
  }
}

/** Write a whole file or none of it, whoever else is writing the same one. */
export function writeWhole(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  const partial = partialOf(file);
  try { writeFileSync(partial, data); replaceFile(partial, file); } catch (error) { rmSync(partial, { force: true }); throw error; }
}
export const writeJson = (file, data) => writeWhole(file, `${JSON.stringify(data, null, 2)}\n`);

export class LockedError extends Error { constructor(name, by) { super(`"${name}" đang được một tiến trình khác dùng (${by})`); this.code = "RESOURCE_LOCKED"; } }

/** Take the lock `name`, or throw LockedError while a living run has it. Returns the release. */
export function acquire(name, { folder = join(ROOT, "cache", "locks") } = {}) {
  const file = join(folder, `${name}.lock`), run = register(), token = `${run} ${randomBytes(4).toString("hex")}`;
  mkdirSync(folder, { recursive: true });
  for (let n = 0; n < 50; n++) {
    try {
      const fd = openSync(file, "wx");
      try { writeSync(fd, token); } finally { closeSync(fd); }
      return () => { try { if (readFileSync(file, "utf8") === token) rmSync(file, { force: true }); } catch { /* already gone */ } };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let holder = "", age = 0;
      try { holder = readFileSync(file, "utf8").split(" ")[0]; age = Date.now() - statSync(file).mtimeMs; } catch { continue; }
      // Empty for an instant between being made and being signed.
      if (holder ? runAlive(holder) : age < 5000) throw new LockedError(name, holder || "chưa rõ");
      // Of several runs that find a dead lock only the one whose rename succeeds clears it.
      const stale = `${file}.${run}.${n}.stale`;
      try { renameSync(file, stale); } catch { continue; }
      try { if (readFileSync(stale, "utf8").split(" ")[0] === holder) rmSync(stale, { force: true }); else renameSync(stale, file); } catch { /* another run was faster */ }
    }
  }
  throw new LockedError(name, "tranh chấp");
}

/** The lock as soon as it is free, waiting up to `seconds`. */
export async function acquireWhenFree(name, { seconds = 600, ...options } = {}) {
  for (const until = Date.now() + seconds * 1000; ;) {
    try { return acquire(name, options); } catch (error) {
      if (error.code !== "RESOURCE_LOCKED" || Date.now() > until) throw error;
      await new Promise((ok) => setTimeout(ok, 200));
    }
  }
}
