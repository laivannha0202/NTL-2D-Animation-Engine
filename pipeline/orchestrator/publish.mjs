// The package a person looks at: films, sound, subtitles, script, records, reports and REVIEW.html.
// Built aside and moved into output/ file by file at the end. Nothing here leaves this computer.
import { copyFileSync, existsSync, linkSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run, tools as programs, workFolder } from "../env.mjs";
import { replaceFile } from "../files.mjs";
import { assertClip } from "../lock.mjs";
import { learnStatus } from "../learn.mjs";
import { writeReview } from "../review/index.mjs";

const put = (from, to) => { rmSync(to, { force: true }); try { linkSync(from, to); } catch { copyFileSync(from, to); } };
const table = (head, rows) => ["", `| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map((c) => String(c ?? "").replaceAll("|", "/").replace(/\s+/g, " ")).join(" | ")} |`), ""].join("\n");
const clock = (samples) => { const s = samples / 48000; return `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}`; };

export async function publish({ job, dir, contract, inputs, settings, profile, now, tools }) {
  const { brief, research, facts, outline, script, images, voice, align, storyboard, timeline, subtitles, shots } = inputs, { narration } = script, first = contract[0];
  const films = contract.map((f) => inputs[`film-${f}`]), checks = contract.map((f) => inputs[`check-${f}`]), at = (path) => join(job.dir, path), stage = workFolder("publish", job.jobId), names = [];
  const text = (name, body) => { writeFileSync(join(stage, name), body); names.push(name); }, json = (name, data) => text(name, `${JSON.stringify(data, null, 2)}\n`), rows = (name, list) => text(name, list.map((r) => `${JSON.stringify(r)}\n`).join("")), file = (name, from) => { put(from, join(stage, name)); names.push(name); };
  const label = settings.watermark ? `> **${settings.watermark}**\n\n` : "", cited = new Set(facts.kept.flatMap((c) => c.sourceIds));
  try {
    assertClip(timeline.samples / 48000, "đóng gói phim");
    for (const f of films) file(`VIDEO-${f.format.toUpperCase()}.mp4`, at(f.file));
    const lead = films[0];
    // The preview is the finished film made small, so it can never show another version.
    await run(programs().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", at(lead.file), "-vf", lead.format === "vertical" ? "scale=360:640" : "scale=640:360", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", join(stage, "VIDEO-PREVIEW.mp4")]);
    names.push("VIDEO-PREVIEW.mp4");
    file("NARRATION.wav", at(`${lead.base}.stem-narration.wav`)); file("MASTER.wav", at(`${lead.base}.wav`));
    const stems = ["sfx", "music"].filter((s) => profile.audio.mode.includes(s) || settings.audioMode?.includes(s)).map((s) => { file(`STEM-${s.toUpperCase()}.wav`, at(`${lead.base}.stem-${s}.wav`)); return s; });
    text("SUBTITLES-VI.srt", tools.toSrt(subtitles[first].cues)); text("SUBTITLES-VI.vtt", tools.toVtt(subtitles[first].cues));
    if (contract.includes("vertical") && first !== "vertical") { text("SUBTITLES-VI-VERTICAL.srt", tools.toSrt(subtitles.vertical.cues)); }

    const chapters = outline.chapters.map((c) => ({ chapterId: c.chapterId, title: c.title, start: timeline.lines.find((l) => l.chapterId === c.chapterId)?.start })).filter((c) => c.start !== undefined);
    const lineAt = new Map(timeline.lines.map((l) => [l.lineId, l]));
    text("SCRIPT-VI.md", `# ${brief.topic}\n\n${label}${chapters.map((c) => `## ${c.title}\n\n${narration.lines.filter((l) => l.chapterId === c.chapterId).map((l) => `- \`${clock(lineAt.get(l.lineId).start)}\` ${l.displayText}${l.claimIds.length ? ` _(${l.claimIds.join(", ")})_` : ""}`).join("\n")}`).join("\n\n")}\n`);
    json("STORYBOARD.json", storyboard); json("TIMELINE.json", timeline); json("BRIEF.json", brief); json("OUTLINE.json", outline); json("NARRATION.json", narration);
    rows("SOURCES.jsonl", research.sources); rows("CLAIMS.jsonl", facts.claims); rows("ASSETS.jsonl", images.assets);
    const credit = [tools.credits(images.assets), "Bản đồ: Natural Earth (phạm vi công cộng).", "Phông chữ: Be Vietnam Pro (SIL Open Font License 1.1).", `Giọng thuyết minh: tổng hợp bằng VieNeu-TTS v3 Turbo, giọng dựng sẵn "${profile.narratorId}" (Apache-2.0).`, "Hiệu ứng và nhạc: tổng hợp bằng mã của dự án NTL.", "", "Nguồn dữ liệu:", ...research.sources.filter((s) => cited.has(s.sourceId)).map((s) => `• ${s.publisher || s.title}${s.publishedAt ? ` (${s.publishedAt.slice(0, 10)})` : ""} — ${s.canonicalUrl}`), ""].join("\n");
    text("CREDITS.txt", credit);

    const count = (list, key) => Object.entries(list.reduce((n, x) => ({ ...n, [x[key]]: (n[x[key]] ?? 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(", ") || "không có";
    text("FACT-CHECK-REPORT.md", `# Kiểm chứng dữ kiện\n\n${label}Trạng thái: ${count(facts.claims, "status")}. Có liên kết bằng chứng không đồng nghĩa chính xác tuyệt đối.\n${table(["Mã", "Phát biểu", "Trạng thái", "Lý do", "Nguồn", "Dùng trong phim"], facts.claims.map((c) => [c.claimId, c.statement, c.status, c.reason, c.sourceIds.join(", "), facts.kept.some((k) => k.claimId === c.claimId) ? "có" : "đã loại"]))}\n## Vấn đề\n${table(["Mức", "Mã", "Nội dung"], [...facts.problems, ...script.problems].map((p) => [p.severity, p.code, p.message]))}`);
    const sound = (c) => /audio|clipping|mono|dropout|stereo|sound|contact|lời|nghe|dead air|A\/V/i.test(c.name);
    const verdict = (pick) => checks.map((r) => `## Khổ ${r.format}\n${table(["Phép kiểm", "Kết quả", "Số đo"], r.checks.filter(pick).map((c) => [c.name, c.pass ? "PASS" : "FAIL", c.detail]))}`).join("\n");
    text("AUDIO-QA-REPORT.md", `# Kiểm định âm thanh\n\n${label}Đo trên âm thanh giải mã từ video. Chưa có người nghe: NEEDS_REVIEW.\n\n${verdict(sound)}\n## Câu đọc\n${table(["Câu", "Dài (giây)", "Căn từ", "Máy nghe được từ phim"], voice.clips.map((c) => [c.lineId, (c.samples / 48000).toFixed(2), (({ method, coverage }) => `${method}, ${Math.round(coverage * 100)}%`)(align.find((a) => a.lineId === c.lineId)), checks[0].transcript.find((t) => t.lineId === c.lineId)?.heard ?? "không kiểm"]))}`);
    const layout = [...shots.problems, ...contract.flatMap((f) => subtitles[f].problems.map((p) => ({ ...p, format: f })))];
    text("VISUAL-QA-REPORT.md", `# Kiểm định hình ảnh\n\n${label}Kết quả kỹ thuật, không phải đánh giá nghệ thuật.\n\n${verdict((c) => !sound(c))}\n## Bố cục và phụ đề\n${table(["Mức", "Khổ", "Mã", "Nội dung"], layout.map((p) => [p.severity, p.format, p.code, p.message]))}\n## Tự sửa\n${table(["Cảnh", "Cách sửa", "Trước", "Sau", "Giữ"], shots.repairs.map((r) => [r.shotId, r.what, r.before, r.after, r.accepted ? "có" : "không"]))}`);
    const steps = job.status().steps, spent = Object.entries(steps).filter(([, s]) => s.seconds !== undefined);
    text("PERFORMANCE-REPORT.md", `# Hiệu năng\n\n${label}Bộ mã hóa: ${films.map((f) => `${f.format} ${f.stats.encoder}, ${f.stats.workers} worker, ${f.stats.cached} cảnh lấy từ cache`).join("; ")}. Giọng: ${voice.backend}.\n${table(["Bước", "Trạng thái", "Giây", "CPU (giây)", "RAM (MB)", "Thử lại"], spent.map(([n, s]) => [n, s.status, s.seconds, s.cpuSeconds, s.rssMB, s.retries]))}\nChi phí AI cho tìm kiếm: ${research.stats.cost}.\n`);

    const media = { ...Object.fromEntries(films.map((f) => [f.format, `VIDEO-${f.format.toUpperCase()}.mp4`])), preview: "VIDEO-PREVIEW.mp4" };
    const reviewItems = [
      { title: "Nghe toàn bộ giọng đọc ở tốc độ thật", detail: "Phát âm, ngữ điệu và độ ấm của giọng: máy không chấm thay được." },
      { title: "Xem ở tốc độ thật, cả trên điện thoại", detail: "Nhịp dựng, độ dễ đọc, mức hấp dẫn." },
      ...facts.claims.filter((c) => ["DISPUTED", "OUTDATED", "ATTRIBUTED"].includes(c.status)).map((c) => ({ title: `Dữ kiện ${c.claimId}: ${c.status}`, detail: `${c.statement} (${c.reason})` })),
      ...layout.filter((p) => p.severity === "MEDIUM").map((p) => ({ title: `${p.format ?? ""} ${p.code}`.trim(), detail: p.message, t: timeline.shots.find((s) => s.shotId === p.ref)?.start })),
      ...align.filter((a) => a.method === "estimated").map((a) => ({ title: `Mốc từ của ${a.lineId} chỉ là ước lượng`, t: lineAt.get(a.lineId).start })),
    ];
    text("PRODUCTION-REPORT.md", `# ${brief.topic}\n\n${label}- Tác vụ: ${job.jobId} (${job.manifest.kind === "technical_fixture" ? "kiểm thử kỹ thuật" : "sản xuất"})\n- Trạng thái: chờ người xem duyệt; không tự duyệt, không tự đăng\n- Khổ hình theo hợp đồng: ${contract.join(", ")}\n- Dài: ${clock(timeline.samples)}; ${timeline.lines.length} câu, ${timeline.shots.length} cảnh\n- Nguồn: ${research.sources.length}; dữ kiện dùng: ${facts.kept.length}/${facts.claims.length}; ảnh ngoài: ${images.assets.length}\n- Lập lúc: ${now.toISOString()}\n\n## Cần người xem\n\n${reviewItems.map((r) => `- ${r.title}${r.detail ? `: ${r.detail}` : ""}`).join("\n")}\n`);
    const problems = [...facts.problems, ...script.problems, ...layout, ...research.problems, ...checks.flatMap((r) => r.checks.filter((c) => !c.pass).map((c) => ({ code: c.name, severity: "HIGH", message: c.detail })))];
    const page = { jobId: job.jobId, title: brief.topic, status: "NEEDS_REVIEW", watermark: settings.watermark, videos: media, subtitles: { cues: subtitles[first].cues, ...(subtitles.vertical && { portraitCues: subtitles.vertical.cues }) }, chapters, lines: narration.lines.map((l) => ({ ...l, start: lineAt.get(l.lineId).start })), sources: research.sources, claims: facts.claims, datasets: research.datasets, assets: images.assets.map((a) => ({ ...a, file: join("..", a.file) })), credits: credit, problems, stems: [{ label: "Giọng thuyết minh", file: "NARRATION.wav" }, ...stems.map((s) => ({ label: s === "music" ? "Nhạc nền" : "Hiệu ứng", file: `STEM-${s.toUpperCase()}.wav` })), { label: "Bản phối trước mã hóa", file: "MASTER.wav" }], learning: { mode: learnStatus().mode }, reviewItems, performance: Object.fromEntries(spent.map(([n, s]) => [n, `${s.seconds} giây`])) };
    writeReview(stage, page); names.push("REVIEW.html");

    mkdirSync(dir, { recursive: true });
    return names.map((name) => { const to = join(dir, name), partial = `${to}.moving`; copyFileSync(join(stage, name), partial); replaceFile(partial, to); return to; }).filter((f) => existsSync(f));
  } finally { rmSync(stage, { recursive: true, force: true }); }
}
