// The 24 groups of the acceptance list, each from tests that were really run or records that
// really exist. A skipped test is never a pass, and what needs a person's ears or eyes says so.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import os from "node:os";
import { ROOT } from "./env.mjs";
import { writeJson } from "./files.mjs";
import { readLock } from "./lock.mjs";

const V = (name) => `tests/v4/${name}.test.mjs`, OLD = (name) => `tests/${name}.test.mjs`, E2E = "tests/v4/real/e2e.test.mjs";
const read = (file) => { try { return JSON.parse(readFileSync(join(ROOT, file), "utf8")); } catch { return null; } };
const git = (...args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8", windowsHide: true }).stdout ?? "";
const fact = (name, pass, detail) => ({ name, status: pass ? "pass" : "fail", detail });

const filmsNow = () => { const found = []; const walk = (dir) => { for (const e of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) { const f = join(dir, e.name); if (e.isDirectory()) walk(f); else if (/\.(mp4|mov|mkv|webm)$/i.test(e.name)) found.push(f); } }; ["output", "renders", "cache/segments", "cache/stable", "cache/failed"].forEach((d) => walk(join(ROOT, d))); return found.map((f) => f.slice(ROOT.length + 1).replaceAll("\\", "/")); };
const cleaned = () => {
  const removed = read("quality/v4/removed-videos.json")?.removed ?? [], back = removed.filter((r) => existsSync(join(ROOT, r.file))), known = new Set((read("quality/v4/cleanup-manifest.json")?.keep ?? []).map((k) => k.file)), extra = filmsNow().filter((f) => !known.has(f) && !/^(output|cache\/segments)\/zz-/.test(f));
  const lost = git("-c", "core.autocrlf=true", "ls-files", "-d").split("\n").filter(Boolean);
  return [fact("video cũ đã xóa theo danh sách", removed.length > 0, `${removed.length} file, ${(removed.reduce((n, r) => n + r.bytes, 0) / 1e6).toFixed(1)} MB`), fact("không video nào quay lại", !back.length, back.map((b) => b.file).join(", ") || "không có"), fact("không có phim mới ngoài bài thử", !extra.length, extra.join(", ") || "không có"), fact("không file nào do git quản lý bị mất", !lost.length, lost.join(", ") || "không có"), fact("mã nguồn ba tập còn nguyên", ["tap-01", "tap-02", "tap-03"].every((id) => existsSync(join(ROOT, "episodes", id, "episode.json"))), "tap-01, tap-02, tap-03")];
};
const whole = async () => {
  const lock = readLock(), { learnStatus } = await import("./learn.mjs"), mode = learnStatus().mode, jobs = join(ROOT, "workspace", "jobs"), kinds = existsSync(jobs) ? readdirSync(jobs).map((j) => read(`workspace/jobs/${j}/manifest.json`)?.kind) : [];
  return [fact("khóa sản xuất bật", lock.locked, lock.why), fact("không tự đăng, không tự duyệt", !lock.autoPublish && !lock.autoApprove, "không có trong phần mềm"), fact("chỉ có tác vụ kiểm thử kỹ thuật", kinds.every((k) => k === "technical_fixture"), `${kinds.length} tác vụ`), fact("hệ học không tự quyết", mode !== "auto", mode), fact("không phê duyệt tập nào", !existsSync(join(ROOT, "quality", "approved.json")), "quality/approved.json không có"), fact("có hướng dẫn và báo cáo", ["WORLD_STORYTELLING_GUIDE", "ROLLBACK_GUIDE", "FULL_BUG_FIX_REPORT", "FINAL_ACCEPTANCE_REPORT"].every((d) => existsSync(join(ROOT, "docs", "v4", `${d}.md`))), "docs/v4"), fact("có lệnh làm tiếp", Boolean(read("package.json")?.scripts["thegioi:resume"]), "npm run thegioi:resume")];
};
const network = () => { const p = read("quality/v4/probe.json"); return (p?.steps ?? []).map((s) => fact(s.name ?? s.step, /^(ok|pass)$/i.test(s.status), s.error ?? s.detail ?? s.status)); };
const voices = () => { const t = read("quality/v4/tts-20.json"), list = t?.rows ?? []; return [fact("đọc thật ít nhất 20 câu khi không có mạng", list.length >= 20, `${list.length} câu`)]; };

/** [id, title, [[file, words in the test name]], more facts, what a person still has to do] */
export const GROUPS = [
  ["T01", "Dọn video an toàn", [[V("lock-clean"), /^T01/]]],
  ["T02", "Khóa sản xuất", [[V("lock-clean"), /^T02/]]],
  ["T03", "Cache và nghiệm thu", [[V("engine"), /^T03/], [OLD("improve")]]],
  ["T04", "Chiều sâu và vật lý", [[OLD("depth")], [OLD("locomotion")], [OLD("props")], [OLD("acting")]]],
  ["T05", "Camera và khung hình", [[V("framing")]]],
  ["T06", "Chuyển cảnh và tiếng va chạm", [[V("contact-audio")], [OLD("soundtrack")]]],
  ["T07", "Giọng đọc tiếng Việt", [[V("tts")]], voices, "nghe giọng và 20 câu thử"],
  ["T08", "Căn thời gian", [[V("alignment")], [E2E, /^T19/]]],
  ["T09", "Màu và nhận diện", [[OLD("characters")], [V("graphics")], [V("jobs"), /^T15/]], null, "duyệt màu và phong cách"],
  ["T10", "Tự học", [[V("learning")]]],
  ["T11", "Hiệu năng và phục hồi", [[V("engine"), /^T11/], [V("jobs"), /^T11/], [OLD("pipeline")]]],
  ["T12", "Sau khi dọn", [], cleaned],
  ["T13", "Phối âm", [[E2E, /T13/]], null, "nghe ba bản phối"],
  ["T14", "Trực quan hóa dữ liệu", [[V("graphics")], [V("factcheck")]]],
  ["T15", "Profile kể chuyện thế giới", [[V("jobs"), /^T15/]]],
  ["T16", "Lệnh một chủ đề", [[V("jobs"), /^T16/], [V("lock-clean"), /topic/]]],
  ["T17", "Kết nối Internet", [], network],
  ["T18", "OMP và schema", [[V("omp")]]],
  ["T19", "Từ đầu đến cuối", [[E2E, /^T19/]], null, "xem và nghe video kỹ thuật"],
  ["T20", "Kiểm chứng dữ kiện", [[V("factcheck")], [V("editorial")]]],
  ["T21", "Quyền và an toàn tài nguyên", [[V("assets")], [V("research")]]],
  ["T22", "Cập nhật từng phần", [[V("jobs"), /^T22/], [E2E, /^T22/]]],
  ["T23", "Timeline dài (mô phỏng)", [[V("jobs"), /^T23/], [V("subtitles")]]],
  ["T24", "Kiểm tra toàn hệ thống", [...["comedy", "depth-film", "endcard", "engine", "motion", "premium"].map((n) => [OLD(n)]), [V("review")]], whole],
];

function runFile(file, log) {
  const t0 = performance.now(), r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], { cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 });
  const tests = [...(r.stdout ?? "").matchAll(/^(not ok|ok) \d+ - (.*)$/gm)].map(([, state, rest]) => { const [name, why] = rest.split(/ # (?:SKIP|TODO) ?/); return { file, name: name.trim(), status: why !== undefined ? "skip" : state === "ok" ? "pass" : "fail", ...(why && { detail: why }) }; });
  if (!tests.length) tests.push({ file, name: "file chạy được", status: "fail", detail: (r.stderr || r.stdout || "").slice(-400) });
  log(`${tests.some((t) => t.status === "fail") ? "✗" : "✓"} ${file}: ${tests.filter((t) => t.status === "pass").length}/${tests.length} (${((performance.now() - t0) / 1000).toFixed(0)} giây)`);
  return tests;
}

export async function verify({ quick = false, log = console.log } = {}) {
  const files = [...new Set(GROUPS.flatMap(([, , list]) => list.map(([f]) => f)))].filter((f) => !quick || f !== E2E), done = new Map();
  for (const f of files) done.set(f, existsSync(join(ROOT, f)) ? runFile(f, log) : [{ file: f, name: "có file kiểm thử", status: "fail" }]);
  const groups = [];
  for (const [id, title, list, more, person] of GROUPS) {
    const tests = [...list.flatMap(([f, words]) => (done.get(f) ?? [{ file: f, name: "chưa chạy (--quick)", status: "skip" }]).filter((t) => !words || words.test(t.name) || t.name.startsWith("chưa chạy") || t.name.startsWith("file chạy"))), ...(more ? await more() : [])], n = (s) => tests.filter((t) => t.status === s).length;
    const status = !tests.length || n("fail") ? "FAIL" : !n("pass") ? "SKIPPED" : n("skip") ? "PARTIAL" : "PASS";
    groups.push({ id, title, status, passed: n("pass"), failed: n("fail"), skipped: n("skip"), ...(person && { needsReview: person }), notPassed: tests.filter((t) => t.status !== "pass") });
  }
  const all = [...done.values()].flat(), total = (s) => all.filter((t) => t.status === s).length, result = { at: new Date().toISOString(), commit: git("rev-parse", "HEAD").trim(), machine: `${os.type()} ${os.release()}, ${os.cpus()[0].model.trim()}`, quick, tests: { pass: total("pass"), fail: total("fail"), skip: total("skip") }, groups };
  writeJson(join(ROOT, "quality", "v4", quick ? "verify-quick.json" : "verify.json"), result);
  for (const g of groups) log(`${g.id}  ${g.status.padEnd(8)} ${g.title}: ${g.passed} đạt, ${g.failed} lỗi, ${g.skipped} bỏ qua${g.needsReview ? `; NEEDS_REVIEW: ${g.needsReview}` : ""}${g.notPassed.slice(0, 3).map((t) => `\n       ${t.status}: ${t.name}${t.detail ? ` (${String(t.detail).slice(0, 160)})` : ""}`).join("")}`);
  log(`\nTổng: ${result.tests.pass} đạt, ${result.tests.fail} lỗi, ${result.tests.skip} bỏ qua. Khóa sản xuất vẫn ${readLock().locked ? "BẬT" : "MỞ"}.`);
  return { ...result, failed: groups.some((g) => g.status === "FAIL") };
}
