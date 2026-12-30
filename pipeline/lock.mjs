// The production lock: one answer, read from config/production.json, asked by every layer that
// could make or replace a film (commands, orchestrator, render, encoder, muxer). Anything that
// cannot be read, or is not exactly as expected, means locked. No environment variable, command
// line option or topic can change the answer.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./env.mjs";

export const LOCK_FILE = join(ROOT, "config", "production.json");
const CLOSED = Object.freeze({ productionLocked: true, autoPublish: false, autoApprove: false, allowFullEpisodeRender: false, allowTechnicalTests: true, maximumTechnicalClipSeconds: 30, queue: [], retired: [], unlock: null });
// Whatever the file says, a technical clip never gets longer than this.
const LONGEST = 30;

export class ProductionLockedError extends Error {
  constructor(what) {
    super(`KHÓA SẢN XUẤT đang bật: ${what}. Chỉ được chạy bài kiểm thử kỹ thuật tối đa ${LONGEST} giây. Cách mở khóa: docs/v4/WORLD_STORYTELLING_GUIDE.md.`);
    this.code = "PRODUCTION_LOCKED";
  }
}

/** The state of the lock: the file's values, with `locked` and `why`. `file` is for tests. */
export function readLock({ file = LOCK_FILE, now = Date.now() } = {}) {
  let own;
  try { own = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; } catch { own = null; }
  if (!own || typeof own !== "object") return { ...CLOSED, locked: true, why: "không đọc được config/production.json" };
  const { unlock } = own, max = Number(own.maximumTechnicalClipSeconds);
  const why = own.productionLocked !== false ? "productionLocked = true"
    : own.allowFullEpisodeRender !== true ? "allowFullEpisodeRender = false"
    : !unlock?.by || !unlock?.reason || !(Date.parse(unlock.at) <= now) ? "thiếu hồ sơ mở khóa (unlock.by, at, reason)"
    : !(Date.parse(unlock.until) > now) ? "giấy mở khóa đã hết hạn" : null;
  return {
    ...CLOSED, ...own, locked: why !== null, why,
    // Nothing in this software publishes or approves; the file cannot switch on what is not there.
    autoPublish: false, autoApprove: false,
    allowTechnicalTests: own.allowTechnicalTests === true,
    maximumTechnicalClipSeconds: max > 0 ? Math.min(max, LONGEST) : LONGEST,
    queue: Array.isArray(own.queue) ? own.queue : [], retired: Array.isArray(own.retired) ? own.retired : [],
  };
}

/** Throws unless films may be produced now. `what` names the work that was asked for. */
export function assertUnlocked(what, options) {
  const lock = readLock(options);
  if (lock.locked) throw new ProductionLockedError(`${what} (${lock.why})`);
  return lock;
}

/** Throws when a clip of this length may not be made now. */
export function assertClip(seconds, what, options) {
  const lock = readLock(options);
  if (!lock.locked) return lock;
  if (!lock.allowTechnicalTests) throw new ProductionLockedError(`${what}: kiểm thử kỹ thuật cũng đang tắt`);
  // Half a frame of tolerance: 30 s at 30 fps is exactly 900 frames.
  if (!(seconds <= lock.maximumTechnicalClipSeconds + 1 / 60)) throw new ProductionLockedError(`${what} dài ${Number(seconds).toFixed(1)} giây`);
  return lock;
}
