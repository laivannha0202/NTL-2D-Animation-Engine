// One episode from its scenes to finished files: validate, check, preview, safe corrections, both
// formats, QA, artwork, report. Stops at the first step that cannot stand; publishes nothing.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT, config } from "./env.mjs";
import { loadEpisode, outputName } from "./episode.mjs";
import { inspect } from "./check.mjs";
import { BLOCKING, count, line } from "./issues.mjs";

export async function produce(id, { mode, quality, log = console.log } = {}) {
  const t0 = performance.now(), steps = [], step = (name, ok, detail) => { steps.push({ name, ok, detail }); log(`${ok ? "ok  " : "STOP"} ${name}: ${detail}`); return ok; };
  const episode = await loadEpisode(id, config.fps, { mode, quality }), files = [];
  const report = join(ROOT, "output", `${outputName(episode, "report")}.md`);
  const finish = (status, open = []) => {
    mkdirSync(join(ROOT, "output"), { recursive: true });
    writeFileSync(report, [`# ${episode.title ?? id}: ${status}`, "", `Chế độ ${episode.mode}${episode.render ? `, chất lượng ${episode.render.quality}` : ""}; ${((performance.now() - t0) / 1000).toFixed(0)} giây.`, "", "| Bước | Kết quả | Chi tiết |", "|---|---|---|", ...steps.map((s) => `| ${s.name} | ${s.ok ? "đạt" : "DỪNG"} | ${String(s.detail).replaceAll("|", "/").replace(/\s+/g, " ")} |`), "", "## File", "", ...files.map((f) => `- \`${relative(ROOT, f).replaceAll("\\", "/")}\``), "", "## Còn cần người xem", "", ...(open.length ? open.map((i) => `- ${line(i)}`) : ["- Không có mục nào do máy tìm thấy."]), "- Xem ở tốc độ thật và nghe toàn bộ: máy không thay được bước này.", ""].join("\n"));
    return { status, report, files, steps };
  };
  const characters = spawnSync(process.execPath, ["--test", "tests/characters.test.mjs"], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (!step("validate", characters.status === 0, characters.status === 0 ? "nhân vật khớp bản khoá" : characters.stdout.slice(-300))) return finish("FAILED");
  const { render } = await import("./render.mjs");
  const preview = await render(id, { profile: "preview", mode, log: () => {} });
  step("preview", true, `${preview.seconds.toFixed(0)} s`); files.push(preview.file);

  // Approved films are only made again, never corrected.
  const { improve, approvedEpisodes } = await import("./improve.mjs");
  let status, open;
  if (approvedEpisodes()[id]) {
    const { qa } = await import("./qa.mjs");
    open = [];
    for (const profile of ["full", "vertical"]) {
      await render(id, { profile, mode, quality, log: (m) => log(`     ${m}`) });
      const r = await qa(id, { profile, mode, quality });
      open.push(...r.issues);
      if (!step(`QA ${profile}`, r.passed, `${r.checks.filter((c) => c.pass).length}/${r.checks.length}${r.passed ? "" : `: ${r.checks.filter((c) => !c.pass).map((c) => c.name).join(", ")}`}`)) return finish("FAILED", open);
    }
    status = open.some((i) => i.severity === "MEDIUM") ? "NEEDS_REVIEW" : "COMPLETE";
  } else {
    const found = (await Promise.all(["full", "vertical"].map((profile) => inspect(id, { profile, mode, quality })))).flat(), hard = found.filter((i) => BLOCKING.has(i.severity) && !i.autoFix);
    if (!step("check", !hard.length, hard.length ? hard.slice(0, 5).map(line).join("; ") : JSON.stringify(count(found)))) return finish("FAILED", found);
    const r = await improve(id, { final: true, mode, quality, log: (m) => log(`     ${m}`) });
    ({ status, open } = r);
    for (const q of r.qa) step(`QA ${q.profile}`, !q.failed.length, `${q.passed}/${q.of}${q.failed.length ? `: ${q.failed.join(", ")}` : ""}`);
    if (!["COMPLETE", "NEEDS_REVIEW"].includes(status)) return finish(status, open);
  }
  for (const profile of ["full", "vertical"]) files.push(join(ROOT, "output", `${outputName(episode, profile)}.mp4`));
  if (existsSync(join(episode.dir, "art"))) {
    const { art } = await import("./art.mjs"), made = await art(id, { mode, quality });
    files.push(...made);
    step("artwork", true, `${made.length} ảnh`);
  }
  return finish(status, open.filter((i) => i.severity !== "INFO"));
}
