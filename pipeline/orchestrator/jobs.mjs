// Jobs on disk, apart from any chat: workspace/jobs/<id>/ with what was asked (manifest.json),
// how far it is (status.json), a checkpoint for each step and a log. The id is made here; the
// topic is only ever data.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "../env.mjs";
import { writeJson } from "../files.mjs";

export const JOBS = join(ROOT, "workspace", "jobs");
export const STATES = ["PENDING", "RUNNING", "CACHED", "VERIFIED", "FAILED", "BLOCKED", "CANCELLED", "ROLLED_BACK", "NEEDS_RESEARCH", "NEEDS_REVIEW", "READY_FOR_REVIEW"];
const ID = /^\d{8}-\d{6}-[0-9a-f]{6}$/;

export function cleanTopic(topic) {
  // Control characters mean nothing in a question and something in a terminal.
  const text = String(topic ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim();
  if (!text) throw new Error("chủ đề đang trống");
  if ([...text].length > 300) throw new Error("chủ đề dài quá 300 ký tự; hãy hỏi một câu ngắn hơn");
  return text;
}

export function createJob({ topic, kind, profile, settings = {} }, { folder = JOBS, now = new Date() } = {}) {
  if (!["production", "technical_fixture"].includes(kind)) throw new Error(`loại tác vụ không hợp lệ: ${kind}`);
  const jobId = `${now.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}-${randomBytes(3).toString("hex")}`, dir = join(folder, jobId);
  mkdirSync(join(dir, "checkpoints"), { recursive: true });
  const engine = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8", windowsHide: true }).stdout?.trim() ?? "";
  writeJson(join(dir, "manifest.json"), { version: 1, jobId, kind, topic: cleanTopic(topic), profile, settings, engine, createdAt: now.toISOString() });
  writeJson(join(dir, "status.json"), { state: "PENDING", at: now.toISOString(), steps: {} });
  return openJob(jobId, { folder });
}

export function openJob(jobId, { folder = JOBS } = {}) {
  if (!ID.test(jobId)) throw new Error(`mã tác vụ không hợp lệ: ${jobId}`);
  const dir = join(folder, jobId), at = (name) => join(dir, name), read = (name) => JSON.parse(readFileSync(at(name), "utf8"));
  if (!existsSync(at("manifest.json"))) throw new Error(`không có tác vụ ${jobId}`);
  return {
    jobId, dir, manifest: read("manifest.json"),
    status: () => read("status.json"),
    set(change) {
      if (change.state && !STATES.includes(change.state)) throw new Error(`trạng thái lạ: ${change.state}`);
      const had = read("status.json");
      writeJson(at("status.json"), { ...had, ...change, steps: { ...had.steps, ...change.steps }, at: new Date().toISOString() });
    },
    checkpoint(step) { try { return read(join("checkpoints", `${step}.json`)); } catch { return null; } },
    save: (step, data) => writeJson(at(join("checkpoints", `${step}.json`)), data),
    log(text, more = {}) { appendFileSync(at("log.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), text, ...more })}\n`); },
    cancel: () => writeFileSync(at("cancel"), new Date().toISOString()),
    get cancelled() { return existsSync(at("cancel")); },
    clearCancel: () => rmSync(at("cancel"), { force: true }),
  };
}

export const listJobs = ({ folder = JOBS } = {}) => (existsSync(folder) ? readdirSync(folder).filter((id) => ID.test(id) && existsSync(join(folder, id, "manifest.json"))).sort().reverse() : []);
