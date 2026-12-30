#!/usr/bin/env node
// `npm run v4:*`: looking after the V4 system. Nothing here makes a film, opens the lock by
// itself, or removes anything except `clean --apply` with a list that was checked before.
import { existsSync, readFileSync, statfsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import os from "node:os";
import { ENCODERS, ROOT, config, encoderStatus, tools } from "./env.mjs";
import { writeJson } from "./files.mjs";
import { LOCK_FILE, readLock } from "./lock.mjs";

const HELP = `Lệnh quản lý NTL Studio V4 (npm run v4:<lệnh>)

  doctor                       kiểm tra máy, công cụ, model, OMP, khóa sản xuất
  audit                        các thành phần có mặt, profile hợp lệ, không video nào ngoài danh sách
  clean -- --dry-run           lập danh sách video cũ (không xóa)
  clean -- --apply --manifest <file>   xóa đúng danh sách đã lập
  tts:prepare                  tải model giọng đọc và nhận dạng (cần mạng, làm một lần)
  tts:test -- --offline --device cpu   đọc 20 câu thử khi không có mạng
  tts:bench -- --offline --device auto đo tốc độ giọng đọc
  audio:test  graphics:test  camera:test  research:test  factcheck:test
  qa -- --suite technical --max-seconds 30   kiểm thử kỹ thuật từ đầu đến cuối
  learn:eval                   đánh giá hệ học, không bật tự động
  benchmark                    đo bộ mã hóa và số worker trên đoạn ngắn
  verify                       chạy toàn bộ nhóm kiểm thử T01–T24
  status                       tình trạng nâng cấp
  unlock                       hướng dẫn và mở khóa sản xuất có thời hạn (phải gõ tay xác nhận)`;

const SUITES = { audio: ["mix", "alignment", "subtitles"], graphics: ["graphics"], camera: ["framing"], research: ["research", "assets", "omp"], factcheck: ["factcheck", "editorial"] };
const testFiles = (names) => names.map((n) => join("tests", "v4", `${n}.test.mjs`)).filter((f) => existsSync(join(ROOT, f)));
const runTests = (files) => { if (!files.length) throw new Error("chưa có file kiểm thử cho nhóm này"); process.exitCode = spawnSync(process.execPath, ["--test", "--test-reporter=spec", ...files], { cwd: ROOT, stdio: "inherit", windowsHide: true }).status ?? 1; };

/** Every part of the machine the studio uses: [{ name, state: "ok" | "missing" | "off" | "warn", detail }]. */
export async function inspectMachine() {
  const rows = [], add = (name, state, detail) => rows.push({ name, state, detail }), first = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, timeout: 20000 }); return r.status === 0 ? (r.stdout || r.stderr).split("\n")[0].trim() : null; };
  add("Hệ điều hành", "ok", `${os.type()} ${os.release()}`);
  add("CPU", "ok", `${os.cpus()[0].model.trim()}, ${os.availableParallelism()} luồng`);
  add("RAM", os.freemem() > 8 * 2 ** 30 ? "ok" : "warn", `${(os.totalmem() / 2 ** 30).toFixed(0)} GB, trống ${(os.freemem() / 2 ** 30).toFixed(0)} GB`);
  const disk = statfsSync(ROOT), free = (disk.bavail * disk.bsize) / 2 ** 30;
  add("Ổ đĩa", free > config.minFreeGB ? "ok" : "warn", `trống ${free.toFixed(0)} GB`);
  add("Node.js", Number(process.versions.node.split(".")[0]) >= 22 ? "ok" : "missing", process.version);
  for (const name of ["ffmpeg", "ffprobe", "chrome"]) try { const file = tools()[name]; add(name, "ok", name === "chrome" ? file : first(file, ["-version"])); } catch (error) { add(name, "missing", error.message); }
  for (const e of ENCODERS) { const s = encoderStatus(e); add(`Mã hóa ${e}`, s.ok ? "ok" : "off", s.ok ? "chạy thử được" : s.reason); }
  const smi = first(process.platform === "win32" ? "nvidia-smi.exe" : "nvidia-smi", ["--query-gpu=name,driver_version,memory.total,memory.used", "--format=csv,noheader"]);
  add("GPU NVIDIA (CUDA)", smi ? "ok" : "off", smi ?? "không có driver NVIDIA đang chạy; mọi việc chạy trên CPU");
  const { hasPython, toolHome } = await import("./tts/home.mjs"), { checkModels } = await import("./tts/models.mjs");
  for (const [venv, what] of [["tts-venv", "Python cho giọng đọc"], ["asr-venv", "Python cho căn từ"]]) add(what, hasPython(venv) ? "ok" : "missing", hasPython(venv) ? join(toolHome(), venv) : "chạy npm run v4:tts:prepare");
  for (const [names, what] of [[["tts", "codec"], "Model giọng đọc"], [["asr"], "Model căn từ"]]) await checkModels(names).then(() => add(what, "ok", "đã tải, đúng bản đã khóa"), (error) => add(what, "missing", error.message));
  const { findOmp } = await import("./omp/adapter.mjs"), omp = findOmp();
  add("OMP", omp ? "ok" : "missing", omp ? first(omp, ["--version"]) : "không thấy lệnh omp");
  add("Lệnh /thegioi", existsSync(join(ROOT, ".omp", "commands", "thegioi.md")) ? "ok" : "off", existsSync(join(ROOT, ".omp", "commands", "thegioi.md")) ? "đã cài trong dự án" : "chạy npm run thegioi:install");
  const lock = readLock();
  add("Khóa sản xuất", "ok", lock.locked ? `BẬT (${lock.why})` : `MỞ đến ${lock.unlock.until}`);
  add("Tự xuất bản / tự duyệt", "ok", "không có trong phần mềm");
  const { learnStatus } = await import("./learn.mjs"), learning = learnStatus();
  add("Tự học", "ok", `${learning.mode}${learning.frozen ? ", đang đóng băng" : ""}`);
  return rows;
}
const MARK = { ok: "✓", missing: "✗", off: "○", warn: "!" };
export async function doctor() {
  const rows = await inspectMachine();
  for (const r of rows) console.log(`${MARK[r.state]} ${r.name.padEnd(26)} ${r.detail ?? ""}`);
  console.log("\n✓ dùng được   ○ không có, đã có phương án thay   ! cần chú ý   ✗ thiếu, phải cài");
  if (rows.some((r) => r.state === "missing")) process.exitCode = 1;
}

async function audit() {
  const { profileIds, readProfile } = await import("./profiles.mjs"), { plan } = await import("./clean-videos.mjs"), problems = [];
  for (const id of profileIds()) try { readProfile(id); console.log(`✓ profile ${id}`); } catch (error) { problems.push(error.message); }
  for (const part of ["orchestrator/steps", "orchestrator/dag", "research/index", "omp/adapter", "assets/index", "factcheck/index", "editorial/index", "tts/index", "alignment/index", "subtitles/index", "review/index", "timeline", "composition"]) try { await import(pathToFileURL(join(ROOT, "pipeline", `${part}.mjs`)).href); console.log(`✓ module ${part}`); } catch (error) { problems.push(`${part}: ${error.message}`); }
  const dry = plan({ before: Infinity }), films = [...dry.remove, ...dry.keep].filter((f) => f.file.startsWith("output/"));
  console.log(`${films.length ? "!" : "✓"} video trong output/: ${films.length}${films.length ? ` (${films.map((f) => f.file).join(", ")})` : ""}`);
  console.log(`✓ khóa sản xuất: ${readLock().locked ? "BẬT" : "MỞ"}`);
  for (const p of problems) console.log(`✗ ${p}`);
  if (problems.length) process.exitCode = 1;
}

async function clean({ "dry-run": dry, apply: act, manifest }) {
  const { apply, plan } = await import("./clean-videos.mjs"), mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
  if (act) {
    if (!manifest) throw new Error("cần --manifest <file> do lệnh --dry-run lập ra");
    const r = apply(JSON.parse(readFileSync(resolve(ROOT, manifest), "utf8")));
    console.log(`Đã xóa ${r.removed.length} video, ${mb(r.bytes)}. Bỏ qua ${r.skipped.length}, đã không còn từ trước ${r.already.length}.`);
    for (const s of r.skipped) console.log(`  giữ ${s.file}: ${s.why}`);
    return;
  }
  if (!dry) throw new Error("chọn --dry-run để lập danh sách, hoặc --apply --manifest <file>");
  const found = plan(), file = join(ROOT, "quality", "v4", "cleanup-manifest.new.json");
  writeJson(file, found);
  for (const f of found.remove) console.log(`${mb(f.bytes).padStart(10)}  ${f.file}  (${f.why})`);
  for (const f of found.keep) console.log(`       giữ  ${f.file}  (${f.why})`);
  console.log(`${found.remove.length} video, ${mb(found.bytes)}. Chưa xóa gì. Danh sách: ${file}`);
}

async function unlock() {
  const lock = readLock();
  if (!lock.locked) return console.log(`Khóa đang MỞ đến ${lock.unlock.until} (người mở: ${lock.unlock.by}). Đóng lại: đặt productionLocked = true trong config/production.json.`);
  // Only a person at a keyboard: no pipe, no script, no model run by this program.
  const { insideOmpChild } = await import("./omp/adapter.mjs");
  if (!process.stdin.isTTY || !process.stdout.isTTY || insideOmpChild()) throw new Error("mở khóa phải do người dùng gõ trực tiếp trong cửa sổ lệnh");
  const { createInterface } = await import("node:readline/promises"), ask = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log("Mở khóa cho phép hệ thống tìm kiếm Internet, dùng AI (có thể tốn phí) và dựng video dài.\nHệ thống vẫn không tự duyệt và không tự đăng.");
    const by = (await ask.question("Tên người mở khóa: ")).trim(), reason = (await ask.question("Lý do: ")).trim(), hours = Number((await ask.question("Mở trong bao nhiêu giờ (1-72): ")).trim());
    if (!by || !reason || !(hours >= 1 && hours <= 72)) throw new Error("thiếu tên, lý do hoặc số giờ không hợp lệ; khóa giữ nguyên");
    if ((await ask.question('Gõ đúng "MỞ KHÓA SẢN XUẤT" để xác nhận: ')).normalize("NFC").trim() !== "MỞ KHÓA SẢN XUẤT") throw new Error("không khớp; khóa giữ nguyên");
    writeJson(LOCK_FILE, { ...JSON.parse(readFileSync(LOCK_FILE, "utf8")), productionLocked: false, allowFullEpisodeRender: true, unlock: { by, reason, at: new Date().toISOString(), until: new Date(Date.now() + hours * 3600e3).toISOString() } });
    console.log("Đã mở. Khóa tự đóng khi hết hạn.");
  } finally { ask.close(); }
}

async function main([command, ...rest]) {
  const { values: opt } = parseArgs({ args: rest, allowPositionals: true, options: { "dry-run": { type: "boolean" }, apply: { type: "boolean" }, manifest: { type: "string" }, offline: { type: "boolean" }, device: { type: "string" }, suite: { type: "string" }, "max-seconds": { type: "string" }, quick: { type: "boolean" }, help: { type: "boolean" } } });
  const device = { cpu: "CPU_ONLY", gpu: "GPU_PREFERRED", auto: "AUTO", undefined: "AUTO" }[opt.device] ?? opt.device.toUpperCase();
  if (opt.help || !command || command === "help") return console.log(HELP);
  if (SUITES[command.replace(/:test$/, "")] && command.endsWith(":test")) return runTests(testFiles(SUITES[command.replace(/:test$/, "")]));
  switch (command) {
    case "doctor": return doctor();
    case "audit": return audit();
    case "clean": return clean(opt);
    case "unlock": return unlock();
    case "tts:prepare": return void (await (await import("./tts/prepare.mjs")).prepare());
    case "tts:test": { const r = await (await import("./tts/test-voice.mjs")).testVoice({ offline: true, device }); if (r?.failed) process.exitCode = 1; return; }
    case "tts:bench": return void (await (await import("./tts/bench.mjs")).bench({ device }));
    case "learn:eval": { const r = await (await import("./learn.mjs")).learnEvaluate(); return console.log(JSON.stringify(r, null, 1)); }
    case "benchmark": { const r = await (await import("./bench-v4.mjs")).benchmark(); return console.log(JSON.stringify(r, null, 1)); }
    case "qa": {
      if ((opt.suite ?? "technical") !== "technical") throw new Error('chỉ có bộ "technical"');
      if (Number(opt["max-seconds"] ?? 30) > readLock().maximumTechnicalClipSeconds) throw new Error(`đoạn thử dài tối đa ${readLock().maximumTechnicalClipSeconds} giây`);
      return (await import("./thegioi.mjs")).main(["test"]);
    }
    case "verify": { const r = await (await import("./verify.mjs")).verify({ quick: opt.quick }); if (r.failed) process.exitCode = 1; return; }
    case "status": {
      const file = join(ROOT, "quality", "v4", "verify.json");
      console.log(`Khóa sản xuất: ${readLock().locked ? "BẬT" : "MỞ"}`);
      if (!existsSync(file)) return console.log("Chưa chạy npm run v4:verify.");
      const r = JSON.parse(readFileSync(file, "utf8"));
      console.log(`Lần kiểm gần nhất: ${r.at}`);
      for (const g of r.groups) console.log(`  ${g.id}  ${g.status.padEnd(20)} ${g.title}`);
      return;
    }
    default: throw new Error(`không có lệnh "${command}"\n\n${HELP}`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch((error) => { console.error(`Lỗi: ${error.message}`); process.exitCode = error.code === "PRODUCTION_LOCKED" ? 3 : 1; });
