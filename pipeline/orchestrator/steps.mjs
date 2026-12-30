// The way from a question to a film to look at, as steps of dag.mjs. The same steps serve a real
// topic and the technical test; only what they are given differs: `ai`, `provider` and `adapters`.
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, pickEncoder } from "../env.mjs";
import { CONTRACTS, evidence } from "../contracts.mjs";
import { writeJson } from "../files.mjs";
import { loadProfile, openNarrator } from "../tts/index.mjs";
import { loadLexicon } from "../tts/normalize.mjs";
import { alignLines, compareHeard, openRecognizer } from "../alignment/index.mjs";
import { analyzeTopic, checkScreenText, compileShots, critique, direct, extractClaims, judgeSupport, outline, writeScript } from "../editorial/index.mjs";
import { checkClaims, checkLines, checkShots } from "../factcheck/index.mjs";
import { createStore, research } from "../research/index.mjs";
import { credits, findImages } from "../assets/index.mjs";
import { checkSubtitles, subtitles, toSrt, toVtt } from "../subtitles/index.mjs";
import { applyCorrections, buildTimeline } from "../timeline.mjs";
import { validate } from "../schemas/validate.mjs";
import { render } from "../render.mjs";
import { qa } from "../qa.mjs";
import { checkVoice, filmOf, sizeOf } from "./film.mjs";
import { keyOf } from "./dag.mjs";
import { repairShots } from "./repair.mjs";
import { publish } from "./publish.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url)), all = (x) => x;
const schema = (name) => JSON.parse(readFileSync(new URL(`../schemas/${name}.json`, import.meta.url), "utf8"));
const SERIOUS = new Set(["CRITICAL", "HIGH"]);
const failed = (what, problems, code = "CHECK_FAILED") => Object.assign(new Error(`${what}: ${problems.slice(0, 6).map((p) => `${p.ref ? `[${p.ref}] ` : ""}${p.message}`).join("; ")}`), { code, problems });
const hold = (what, problems, code) => { const bad = problems.filter((p) => SERIOUS.has(p.severity)); if (bad.length) throw failed(what, bad, code); return problems; };
const link = (from, to) => { rmSync(to, { force: true }); try { linkSync(from, to); } catch { copyFileSync(from, to); } };

/** What to look for pictures of: places and things of the brief that the narration really names. */
export function imageNeeds(brief, narration, { limit = 6 } = {}) {
  const text = narration.lines.map((l) => l.displayText).join(" ").toLowerCase(), country = brief.countries?.[0];
  const named = [...new Set([...(brief.places ?? []), ...(brief.entities ?? []), ...(brief.countries ?? [])])].filter((n) => text.includes(n.toLowerCase()));
  return named.slice(0, limit).map((subject, i) => ({ needId: `need-${i + 1}`, subject, ...(country && country !== subject && brief.places?.includes(subject) && { location: country }), orientation: "landscape" }));
}

/**
 * `sources`: { ai, provider, adapters, now, limits }; `settings`: { contract, audioMode, style,
 * watermark, burnIn, device, verifyVoice, gains }. Throws nothing itself; returns the steps.
 */
export function explainerSteps(job, { profile, settings = {}, sources }) {
  const { ai, provider, adapters = [], now = new Date(), limits } = sources, contract = CONTRACTS[settings.contract ?? profile.contract], day = now.toISOString().slice(0, 10);
  const audio = { ...profile.audio, mode: settings.audioMode ?? profile.audio.mode, ...(settings.sfxGain !== undefined && { sfxGain: settings.sfxGain }), ...(settings.musicGain !== undefined && { music: { ...profile.audio.music, gain: settings.musicGain } }) };
  const style = settings.style ?? profile.style, voice = loadProfile(profile.narratorId), encoder = pickEncoder(profile.hardware?.encoder ?? "auto"), corrections = join(job.dir, "corrections.json");
  const inJob = (path) => join(job.dir, path), shown = (file) => relative(job.dir, file).replaceAll("\\", "/");
  const who = { ai: ai.name, provider: provider.name };
  // Every film is compared with the clips by waveform, and each clip was heard when it was
  // aligned; hearing the film again costs minutes and is for the technical test, once.
  const listens = (format) => Boolean(settings.verifyVoice) && format === contract[0];
  const steps = [
    { name: "brief", title: "Phân tích chủ đề", lane: "ai", uses: { topic: job.manifest.topic, ...who }, code: [here("../editorial/index.mjs")], run: async () => ({ data: await analyzeTopic(job.manifest.topic, { ai }) }) },
    { name: "research", title: "Nghiên cứu nguồn", lane: "ai", minutes: 40, needs: { brief: all }, uses: { ...who, day, limits }, code: [here("../research/index.mjs")],
      async run({ inputs, dir, signal, log }) {
        const r = await research(inputs.brief, { provider, limits, store: createStore(dir), now, signal, log });
        if (!r.sources.some((s) => !s.leadOnly)) throw failed("không đọc được nguồn nào", r.problems, "NEEDS_RESEARCH");
        return { data: { sources: r.sources, evidence: r.evidence, datasets: r.datasets, problems: r.problems, stats: r.stats } };
      } },
    { name: "claims", title: "Tách từng dữ kiện", lane: "ai", minutes: 15, needs: { brief: all, research: ({ sources, evidence, datasets }) => ({ sources, evidence, datasets }) }, uses: who, code: [here("../editorial/index.mjs")],
      async run({ inputs }) { const claims = await extractClaims(inputs.brief, inputs.research, { ai }); return { data: { claims, judgements: await judgeSupport(claims, inputs.research, { ai }) } }; } },
    { name: "facts", title: "Kiểm chứng dữ kiện", needs: { claims: all, research: ({ sources, evidence, datasets }) => ({ sources, evidence, datasets }) }, uses: { day }, code: [here("../factcheck/index.mjs")],
      async run({ inputs }) {
        const { claims, problems } = checkClaims({ ...inputs.claims, ...inputs.research, now });
        const central = problems.filter((p) => p.code === "NEEDS_RESEARCH");
        if (central.length) throw failed("luận điểm chính chưa đủ bằng chứng", central, "NEEDS_RESEARCH");
        // What is not supported is left out of the film, and stays in the report.
        return { data: { claims, kept: claims.filter((c) => c.policy === "keep"), problems, datasets: inputs.research.datasets } };
      } },
    { name: "outline", title: "Lập dàn ý", lane: "ai", minutes: 10, needs: { brief: all, facts: ({ kept, datasets }) => ({ claims: kept, datasets }) }, uses: who, code: [here("../editorial/index.mjs")], run: async ({ inputs }) => ({ data: await outline(inputs.brief, inputs.facts, { ai }) }) },
    { name: "script", title: "Viết và phản biện kịch bản", lane: "ai", minutes: 25, needs: { outline: all, facts: ({ kept, datasets }) => ({ claims: kept, datasets }), research: ({ evidence }) => ({ evidence }) }, uses: { ...who, narrator: profile.narratorId, override: existsSync(inJob("script.edit.json")) ? readFileSync(inJob("script.edit.json"), "utf8") : null }, code: [here("../editorial/index.mjs"), here("../factcheck/index.mjs")],
      async run({ inputs }) {
        const facts = { ...inputs.facts, evidence: inputs.research.evidence }, edited = inJob("script.edit.json");
        // A person's wording wins over the model's, and is checked just the same.
        const narration = existsSync(edited) ? JSON.parse(readFileSync(edited, "utf8")) : await writeScript(inputs.outline, facts, { ai });
        narration.narratorId = profile.narratorId;
        for (const l of narration.lines) l.narratorId = profile.narratorId;
        const wrong = validate(schema("narration"), narration);
        if (wrong.length) throw failed("kịch bản sai schema", wrong.map((w) => ({ message: `${w.path} ${w.message}` })));
        const problems = existsSync(edited) ? checkLines({ lines: narration.lines, ...inputs.facts }) : await critique(narration, facts, { ai, outline: inputs.outline });
        return { data: { narration, problems: hold("kịch bản chưa đạt kiểm chứng", problems, "NEEDS_REVIEW") } };
      } },
    // A step of its own, so that a reworded sentence that names the same things searches nothing again.
    { name: "image-needs", title: "Chọn thứ cần ảnh", needs: { brief: ({ places, entities, countries }) => ({ places, entities, countries }), script: ({ narration }) => narration.lines.map(({ displayText }) => ({ displayText })) }, uses: { search: adapters.length > 0 }, code: [here("./steps.mjs")],
      run: async ({ inputs }) => ({ data: adapters.length ? imageNeeds(inputs.brief, { lines: inputs.script }) : [] }) },
    { name: "images", title: "Tìm ảnh được phép dùng", lane: "net", minutes: 15, folder: "assets", needs: { "image-needs": all }, uses: { adapters: adapters.map((a) => a.name), day }, code: [here("../assets/index.mjs")],
      async run({ inputs, dir, signal, log }) {
        const assets = [], rejected = [], fallbacks = [];
        for (const need of inputs["image-needs"]) {
          const r = await findImages(need, { adapters, dir, now, log, signal });
          for (const a of r.assets) if (!assets.some((x) => x.assetId === a.assetId)) assets.push(a);
          rejected.push(...r.rejected); if (r.fallback) fallbacks.push({ ...need, ...r.fallback });
        }
        return { data: { assets: assets.map((a) => ({ ...a, file: shown(a.file) })), rejected, fallbacks }, files: assets.map((a) => a.file) };
      } },
    { name: "voice", title: "Đọc thuyết minh (offline)", lane: "cpu", minutes: 60, folder: "narration", needs: { script: ({ narration }) => narration.lines.map(({ lineId, displayText, spokenText, emotion, emphasis }) => ({ lineId, displayText, spokenText, emotion, emphasis })) }, uses: { voice, lexicon: loadLexicon(join(ROOT, "config", "voices", voice.lexicon)) }, code: [here("../tts/index.mjs")],
      async run({ inputs, dir, signal, log }) {
        const narrator = await openNarrator({ voice: profile.narratorId, device: settings.device ?? profile.hardware?.tts ?? "AUTO", offline: true, signal, log });
        try {
          const clips = [];
          for (const line of inputs.script) {
            signal.throwIfAborted();
            const clip = await narrator.speak(line, { signal }), file = join(dir, `${line.lineId}.wav`);
            hold(`giọng đọc câu ${line.lineId}`, clip.validation.problems);
            link(clip.file, file);
            clips.push({ ...clip, file: shown(file) });
            log(`  ${line.lineId}: ${(clip.samples / 48000).toFixed(2)} giây${clip.cached ? " (đã có)" : `, RTF ${clip.rtf.toFixed(2)}`}`);
          }
          return { data: { clips, backend: narrator.backend, events: narrator.events }, files: clips.map((c) => inJob(c.file)) };
        } finally { await narrator.close(); }
      } },
    { name: "align", title: "Căn từng từ theo tiếng", lane: "cpu", minutes: 40, needs: { script: ({ narration }) => narration.lines.map(({ lineId, displayText }) => ({ lineId, displayText })), voice: ({ clips }) => clips.map(({ lineId, file, sha256, spokenText, tokens }) => ({ lineId, file, sha256, spokenText, tokens })) }, uses: { corrections: existsSync(corrections) ? JSON.parse(readFileSync(corrections, "utf8")) : [] }, code: [here("../alignment/index.mjs"), here("../timeline.mjs")],
      async run({ inputs, signal, log }) {
        const lines = await alignLines(inputs.script.map((l, i) => ({ ...inputs.voice[i], ...l, file: inJob(inputs.voice[i].file) })), { signal, log });
        const words = applyCorrections(new Map(lines.map((l) => [l.lineId, l.words])), existsSync(corrections) ? JSON.parse(readFileSync(corrections, "utf8")) : []);
        // The recogniser is no judge of diction: only a sentence it can hardly make out stops the film.
        hold("giọng đọc", lines.filter((l) => l.method === "asr" && l.coverage < 0.5).map((l) => ({ ref: l.lineId, severity: "HIGH", message: `máy chỉ nghe ra ${Math.round(l.coverage * 100)}% số từ` })));
        return { data: lines.map((l) => ({ ...l, words: words.get(l.lineId) })) };
      } },
    { name: "storyboard", title: "Lập storyboard", needs: { script: ({ narration }) => narration, facts: ({ kept, datasets }) => ({ claims: kept, datasets }), images: ({ assets }) => assets }, code: [here("../editorial/direct.mjs")],
      run: async ({ inputs }) => ({ data: direct({ narration: inputs.script, ...inputs.facts, assets: inputs.images.map((a) => ({ ...a, file: inJob(a.file) })), profile }) }) },
    { name: "timeline", title: "Dựng timeline theo tiếng thật", needs: { script: ({ narration }) => narration.lines, voice: ({ clips }) => clips.map(({ lineId, samples }) => ({ lineId, samples })), align: all, storyboard: ({ shots }) => shots.map(({ shotId, lineIds, animation, audioEvents }) => ({ shotId, lineIds, animation, audioEvents })) }, uses: { pacing: profile.pacing }, code: [here("../timeline.mjs")],
      async run({ inputs }) {
        const timeline = buildTimeline({ lines: inputs.script, clips: inputs.voice, words: new Map(inputs.align.map((l) => [l.lineId, l.words])), shots: inputs.storyboard, pacing: profile.pacing });
        const wrong = validate(schema("timeline"), { ...timeline, lines: timeline.lines.map((l) => ({ ...l, words: l.words.map(({ corrected, ...w }) => w) })) });
        if (wrong.length) throw failed("timeline sai schema", wrong.map((w) => ({ message: `${w.path} ${w.message}` })));
        return { data: timeline };
      } },
    { name: "subtitles", title: "Tạo phụ đề", needs: { timeline: all, script: ({ narration }) => narration.lines }, uses: { contract }, code: [here("../subtitles/index.mjs")],
      async run({ inputs }) {
        const made = Object.fromEntries(contract.map((format) => { const portrait = format === "vertical", cues = subtitles(inputs.timeline, inputs.script, { portrait }); return [format, { cues, problems: hold(`phụ đề khổ ${format}`, checkSubtitles(cues, inputs.timeline, inputs.script, { portrait })) }]; }));
        return { data: made };
      } },
    { name: "shots", title: "Biên dịch và soát từng cảnh", needs: { storyboard: all, timeline: all, facts: ({ kept, datasets }) => ({ claims: kept, datasets }), images: ({ assets }) => assets, script: ({ narration }) => narration.lines.map(({ lineId, displayText }) => ({ lineId, displayText })), ...(settings.burnIn && { subtitles: (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.cues])) }) }, uses: { style, contract, watermark: settings.watermark ?? null, burnIn: Boolean(settings.burnIn) }, code: [here("../editorial/compile.mjs"), here("../factcheck/index.mjs"), here("./repair.mjs")],
      async run({ inputs, log }) {
        const { claims, datasets } = inputs.facts, out = {}, problems = [], repairs = [];
        for (const format of contract) {
          const portrait = format === "vertical", assets = inputs.images.map((a) => ({ ...a, file: inJob(a.file) }));
          let shots = compileShots({ storyboard: inputs.storyboard, timeline: inputs.timeline, assets, claims, style, profile: { portrait }, watermark: settings.watermark });
          if (settings.burnIn) shots = shots.map((shot, i) => { const { start, end } = inputs.timeline.shots[i], s = (x) => Math.round(((x - start) / 48000) * 1000) / 1000; return { ...shot, subtitles: inputs.subtitles[format].filter((c) => c.end > start && c.start < end).map((c) => ({ start: Math.max(0, s(c.start)), end: Math.min(shot.duration, s(c.end)), lines: c.lines })) }; });
          const fixed = repairShots(shots, { portrait });
          for (const c of fixed.corrections.filter((x) => x.accepted)) log(`  tự sửa ${c.shotId} (${format}): ${c.what}`);
          problems.push(...hold(`bố cục khổ ${format}`, fixed.problems).map((p) => ({ ...p, format })), ...hold(`số trên hình khổ ${format}`, checkShots({ shots: fixed.shots, claims, datasets })), ...hold(`chữ trên hình khổ ${format}`, checkScreenText(fixed.shots, { lines: inputs.script })));
          repairs.push(...fixed.corrections); out[format] = fixed.shots;
        }
        return { data: { shots: out, problems, repairs } };
      } },
    ...contract.flatMap((format) => [
      { name: `film-${format}`, title: `Dựng hình, phối âm, mã hóa (${format})`, lane: "render", minutes: 240, retries: 1, folder: "segments", needs: { shots: ({ shots }) => shots[format], timeline: ({ rate, fps, samples, frames, lines }) => ({ rate, fps, samples, frames, lines: lines.map(({ lineId, start, end }) => ({ lineId, start, end })) }), voice: ({ clips }) => clips.map(({ lineId, file, sha256 }) => ({ lineId, file, sha256 })) }, uses: { audio, render: profile.render, encoder }, code: [here("./film.mjs"), here("../render.mjs")],
        async run({ inputs, dir, log }) {
          const key = keyOf([inputs, audio]).slice(0, 12), out = join(dir, "films", `${format}-${key}`);
          const episode = filmOf({ jobId: job.jobId, title: job.manifest.topic, shots: inputs.shots, timeline: inputs.timeline, clips: inputs.voice.map((c) => ({ ...c, file: inJob(c.file) })), audio, render: profile.render, size: sizeOf(format), out, segments: dir });
          const r = await render(episode, { profile: format, encoder, workers: typeof profile.hardware?.workers === "number" ? profile.hardware.workers : undefined, log: (m) => log(`  ${m}`) }), base = r.file.replace(/\.mp4$/, "");
          // The same words at the same moments: what makes films of different formats one candidate.
          const candidate = keyOf([inputs.timeline, inputs.voice.map((c) => c.sha256)]).slice(0, 12);
          return { data: { format, file: shown(r.file), base: shown(base), sha256: r.sha256, candidate, rendered: r.rendered, stats: r.stats, mastered: JSON.parse(readFileSync(`${base}.master.json`, "utf8")) }, files: [r.file, `${base}.wav`, ...["narration", "vocal", "foley", "sfx", "ambience", "music"].map((s) => `${base}.stem-${s}.wav`)] };
        } },
      { name: `check-${format}`, title: `Kiểm định phim (${format})`, lane: "render", minutes: 60, folder: "qa", needs: { [`film-${format}`]: ({ file, base, sha256, candidate }) => ({ file, base, sha256, candidate }), shots: ({ shots }) => shots[format], timeline: all, voice: ({ clips }) => clips.map(({ lineId, file, sha256, spokenText }) => ({ lineId, file, sha256, spokenText })) }, uses: { audio, render: profile.render, listen: listens(format) }, code: [here("./film.mjs"), here("../qa.mjs"), here("../alignment/index.mjs")],
        async run({ inputs, signal, log }) {
          const film = inputs[`film-${format}`], file = inJob(film.file), clips = inputs.voice.map((c) => ({ ...c, file: inJob(c.file) }));
          const episode = filmOf({ jobId: job.jobId, title: "", shots: inputs.shots, timeline: inputs.timeline, clips, audio, render: profile.render, size: sizeOf(format), out: join(job.dir, "qa", format), segments: null });
          mkdirSync(episode.out, { recursive: true });
          const report = await qa(episode, { profile: format, file });
          const ears = !listens(format) ? null : await openRecognizer({ signal, log }).catch((error) => { if (error.code !== "MODEL_MISSING") throw error; log(`  ${error.message}`); return null; });
          try {
            const voiced = await checkVoice({ file, base: inJob(film.base), timeline: inputs.timeline, spoken: new Map(clips.map((c) => [c.lineId, c.spokenText])), hear: ears && (async (part, text) => compareHeard(text, await ears.recognize(part, text, { signal }))) });
            const checks = [...report.checks, ...voiced.checks], bad = checks.filter((c) => !c.pass);
            log(`  ${format}: ${checks.length - bad.length}/${checks.length} phép kiểm đạt`);
            const data = { format, profile: format, candidate: film.candidate, film: report.film, passed: !bad.length, checks, issues: report.issues, transcript: voiced.transcript, listened: Boolean(ears) };
            writeJson(join(episode.out, "report.json"), data);
            if (bad.length) throw failed(`phim ${format} không đạt`, bad.map((c) => ({ message: `${c.name}: ${c.detail}`, severity: "HIGH" })));
            return { data };
          } finally { await ears?.close(); }
        } },
    ]),
    { name: "publish", title: "Đóng gói để xem duyệt", lane: "render", minutes: 30, folder: "output", needs: Object.fromEntries([["brief", all], ["research", all], ["facts", all], ["outline", all], ["script", all], ["images", all], ["voice", all], ["align", (a) => a.map(({ lineId, method, coverage }) => ({ lineId, method, coverage }))], ["storyboard", all], ["timeline", all], ["subtitles", all], ["shots", ({ problems, repairs }) => ({ problems, repairs })], ...contract.flatMap((f) => [[`film-${f}`, all], [`check-${f}`, all]])]), uses: { contract, watermark: settings.watermark ?? null }, code: [here("./publish.mjs")],
      async run({ inputs, dir, log }) {
        // Nothing goes out that is not proven for every promised format, by reports of these files.
        const { wrong, missing } = evidence(contract, contract.map((f) => ({ ...inputs[`check-${f}`], rendered: inputs[`film-${f}`].sha256 })), inputs[`film-${contract[0]}`].candidate);
        if (wrong.length || missing.length) throw failed("chưa đủ bằng chứng kiểm định", [...wrong, ...missing.map((m) => `thiếu khổ ${m}`)].map((message) => ({ message })));
        const files = await publish({ job, dir, contract, inputs, settings, profile, now, tools: { credits, toSrt, toVtt } });
        log(`  ${files.length} file trong ${dir}`);
        return { data: { files: files.map(shown) }, files };
      } },
  ];
  return steps;
}
