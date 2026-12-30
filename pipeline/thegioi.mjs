#!/usr/bin/env node
// One question in, one knowledge film to look at out. `npm run thegioi`, the launcher and the
// /thegioi command all come here. The topic is data from the first line to the last: it is never
// part of a command, a path or code, and it cannot open the production lock.
import { createInterface } from "node:readline/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./env.mjs";
import { assertClip, assertUnlocked, readLock } from "./lock.mjs";
import { readProfile } from "./profiles.mjs";
import { cleanTopic, createJob, listJobs, openJob } from "./orchestrator/jobs.mjs";
import { runSteps } from "./orchestrator/dag.mjs";
import { askOmp, insideOmpChild } from "./omp/adapter.mjs";
import { defaults, fixtureProvider, ompProvider, wrapExternal } from "./research/index.mjs";

export const PROFILE = "world-explainer-vi", LABEL = "DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ";
const HELP = `NTL Studio: một chủ đề → video kiến thức tiếng Việt để bạn xem duyệt

  npm run thegioi                         hỏi "Bạn muốn kể chuyện gì?" rồi làm
  npm run thegioi -- "Chủ đề"             làm ngay với chủ đề đó
  npm run thegioi:doctor                  kiểm tra máy, công cụ, model, khóa sản xuất
  npm run thegioi:probe                   thử mạng, OMP và một ảnh mẫu (có dùng Internet)
  npm run thegioi:test                    chạy cả quy trình với dữ liệu mô phỏng, ra video thử dưới 30 giây
  npm run thegioi:status [-- <mã>]        các tác vụ và tiến độ
  npm run thegioi:resume [-- <mã>]        làm tiếp tác vụ bị ngắt, chỉ chạy phần còn thiếu
  npm run thegioi:cancel [-- <mã>]        dừng tác vụ đang chạy, giữ phần đã xong
  npm run thegioi:feedback -- <file>      ghi phản hồi xuất từ REVIEW.html vào dữ liệu học`;

/** The model behind the editorial steps: one headless OMP run each, with a budget for the job. */
export function ompAi({ model = defaults().model, maxCost = defaults().maxCost, ask = askOmp } = {}) {
  const ai = {
    name: "omp", cost: 0, priced: true,
    async ask({ task, input, schema, signal }) {
      const left = maxCost - ai.cost;
      if (left <= 0) throw Object.assign(new Error(`đã dùng hết ngân sách AI ${maxCost} USD của tác vụ`), { code: "OMP_BUDGET" });
      const run = await ask({ task, prompt: `${input.instructions}\n\n${wrapExternal(JSON.stringify(input.EXTERNAL_DATA), "EXTERNAL_DATA")}`, schema, maxTime: 420, maxCost: left, model, signal });
      if (typeof run.usage === "object" && typeof run.usage.cost === "number") ai.cost += run.usage.cost; else ai.priced = false;
      return run.data;
    },
  };
  return ai;
}

/** What a job works with, by its kind. A technical job cannot reach the Internet or a model provider. */
async function sourcesOf(job) {
  const now = new Date(job.manifest.createdAt);
  if (job.manifest.kind === "technical_fixture") {
    const { fixtureAi } = await import("./editorial/fixture-ai.mjs");
    return { ai: fixtureAi(), provider: fixtureProvider(join(ROOT, "tests", "v4", "fixtures", "project", "sources")), adapters: [], now };
  }
  const { defaultAdapters } = await import("./assets/index.mjs"), { maxCost, model, searchProviders } = defaults();
  return { ai: ompAi({ maxCost, model }), provider: ompProvider({ maxCost, model, searchProviders }), adapters: defaultAdapters(), now };
}

/** Run or go on with a job; returns { job, state, ran, reused, files }. */
export async function work(job, { log = console.log } = {}) {
  const technical = job.manifest.kind === "technical_fixture";
  if (technical) assertClip(0, "bài kiểm thử kỹ thuật"); else assertUnlocked(`làm video "${job.manifest.topic}"`);
  const profile = readProfile(job.manifest.profile), { explainerSteps } = await import("./orchestrator/steps.mjs");
  const note = (text) => { log(text); job.log(text); };
  const { data, ran, reused } = await runSteps(job, explainerSteps(job, { profile, settings: job.manifest.settings, sources: await sourcesOf(job) }), { log: note });
  job.set({ state: "READY_FOR_REVIEW" });
  return { job, state: "READY_FOR_REVIEW", ran, reused, data, files: data.publish.files.map((f) => join(job.dir, f)) };
}

export function startTopic(topic, { settings = {} } = {}) {
  // Before anything is searched, asked or even written down.
  assertUnlocked("làm video từ chủ đề");
  return createJob({ topic: cleanTopic(topic), kind: "production", profile: PROFILE, settings });
}
export const technicalJob = (settings = {}, options) => { assertClip(0, "bài kiểm thử kỹ thuật"); return createJob({ topic: "Kiểm thử kỹ thuật: internet trong hộ gia đình ở Quốc gia Mẫu A", kind: "technical_fixture", profile: PROFILE, settings: { contract: "dual", burnIn: true, verifyVoice: true, ...settings, watermark: LABEL } }, options); };

const readStdin = async () => { let text = ""; for await (const part of process.stdin.setEncoding("utf8")) { text += part; if (text.length > 4000) break; } return text; };
async function askTopic() {
  const lines = createInterface({ input: process.stdin, output: process.stdout });
  try { return await lines.question("Bạn muốn kể chuyện gì?\n> "); } finally { lines.close(); }
}
const chosen = (id) => { const found = id ?? listJobs()[0]; if (!found) throw new Error("chưa có tác vụ nào"); return openJob(found); };

function describe(job, full) {
  const s = job.status(), quiet = s.state === "RUNNING" && !(Date.now() - Date.parse(s.heartbeat ?? s.at) < 15000);
  console.log(`${job.jobId}  ${quiet ? "BỊ NGẮT (chạy thegioi:resume để làm tiếp)" : s.state}  ${job.manifest.topic}${s.error ? `\n  dừng ở ${s.stoppedAt}: ${s.error}` : ""}`);
  if (full) for (const [name, step] of Object.entries(s.steps)) console.log(`  ${step.status.padEnd(16)} ${name}${step.seconds !== undefined ? ` ${step.seconds}s` : ""}${step.retries ? `, thử lại ${step.retries}` : ""}${step.error ? ` — ${step.error}` : ""}`);
}
const finish = ({ job, state, files, ran, reused }) => console.log(`\n${state}: ${job.jobId}\nChạy ${ran.length} bước, dùng lại ${reused.length} bước.\nMở file này để xem duyệt: ${files.find((f) => f.endsWith("REVIEW.html"))}`);

export async function main([command, ...rest]) {
  if (insideOmpChild()) throw Object.assign(new Error("đang ở trong một lượt OMP do chính chương trình gọi: không chạy lồng nhau"), { code: "RECURSION" });
  switch (command) {
    case "--help": case "help": return console.log(HELP);
    case "status": { const ids = rest[0] ? [rest[0]] : listJobs(); if (!ids.length) console.log("Chưa có tác vụ nào."); ids.slice(0, 20).forEach((id) => describe(openJob(id), Boolean(rest[0]) || ids.length === 1)); const lock = readLock(); return console.log(lock.locked ? `Khóa sản xuất: BẬT (${lock.why})` : `Khóa sản xuất: MỞ đến ${lock.unlock.until}`); }
    case "resume": return finish(await work(chosen(rest[0])));
    case "cancel": { const job = chosen(rest[0]), s = job.status(); if (s.state !== "RUNNING") return console.log(`Tác vụ ${job.jobId} không chạy (${s.state}).`); job.cancel(); return console.log(`Đã yêu cầu dừng ${job.jobId}. Phần đã xong được giữ; làm tiếp bằng thegioi:resume.`); }
    case "test": return finish(await work(technicalJob()));
    case "probe": { const { probe } = await import("./research/probe.mjs"), r = await probe({ log: console.log }); return console.log(JSON.stringify(r, null, 2)); }
    case "doctor": { const { doctor } = await import("./v4.mjs"); return doctor(); }
    case "feedback": { const { readFeedback } = await import("./review/index.mjs"), { recordFeedback } = await import("./learn.mjs"); return console.log(JSON.stringify(recordFeedback(readFeedback(rest[0] ?? "")), null, 2)); }
  }
  // Anything else is a topic. While the lock is on it is not even read.
  assertUnlocked("làm video từ chủ đề");
  const topic = command === "--topic-stdin" ? await readStdin() : command === undefined ? await askTopic() : [command, ...rest].join(" ");
  finish(await work(startTopic(topic)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch((error) => {
  console.error(error.code === "PRODUCTION_LOCKED" ? error.message : `Dừng: ${error.message}${error.step ? ` (bước ${error.step})` : ""}`);
  process.exitCode = error.code === "PRODUCTION_LOCKED" ? 3 : error.code === "CANCELLED" ? 130 : 1;
});
