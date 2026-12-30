// The narrator: one fixed voice, one sentence -> one 48 kHz clip, cached by content.
// The engine behind it is a worker process, so another model means another worker and profile.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, run, tools } from "../env.mjs";
import { writeJson } from "../learning/history.mjs";
import { compareHeard, openRecognizer } from "../alignment/index.mjs";
import { launchWorker, startWorker } from "./client.mjs";
import { hasPython } from "./home.mjs";
import { checkModels, missingError, MODELS } from "./models.mjs";
import { loadLexicon, normalize } from "./normalize.mjs";
import { validateClip } from "./validate.mjs";
import { readWav } from "./wav.mjs";

export { normalize, splitSentences } from "./normalize.mjs";
export { validateClip } from "./validate.mjs";

/** Bump when the audio for the same inputs would differ (trim, post-processing, sampling). */
export const CODE_VERSION = 1;
export const DEVICES = ["AUTO", "CPU_ONLY", "GPU_PREFERRED", "GPU_IF_BENEFICIAL", "HYBRID", "LOW_VRAM", "POWER_SAVING", "MAX_QUALITY"];
const VOICES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "config", "voices");
const PROBE = "Kiểm tra tốc độ tạo giọng đọc trên thiết bị này.";
const LONG = 120; // characters from which HYBRID prefers the GPU

export const loadProfile = (voice = "narrator-vi-v1") => (typeof voice === "object" ? voice : JSON.parse(readFileSync(join(VOICES, `${voice}.json`), "utf8")));
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

export async function openNarrator({ voice = "narrator-vi-v1", device = "AUTO", offline = true, cacheDir = join(ROOT, "cache", "tts"), signal, log = () => {}, launch, verify = false, timeout = 180_000, threads, lexicon } = {}) {
  if (!DEVICES.includes(device)) throw new Error(`Thiết bị không hợp lệ "${device}". Chọn một trong: ${DEVICES.join(", ")}`);
  const profile = loadProfile(voice);
  if (!(profile.speed >= 0.8 && profile.speed <= 1.2)) throw new Error("Tốc độ giọng phải trong 0.8–1.2");
  if (!launch) {
    await checkModels(["tts", "codec"]);
    if (!hasPython("tts-venv")) throw missingError("môi trường Python tts-venv");
  }
  lexicon ??= loadLexicon(join(VOICES, profile.lexicon));
  const events = [];
  const note = (text) => { events.push(text); log(text); };
  const cpuThreads = threads ?? (device === "POWER_SAVING" ? 3 : 0);
  const engines = new Map(); // "cpu" | "cuda" -> { worker, info }
  const dropped = new Set();
  let recognizer = null;

  async function start(name, abort = signal) {
    const current = engines.get(name);
    if (current?.worker.alive) return current;
    const worker = startWorker((launch ?? launchWorker)({ role: "tts", repo: MODELS.tts.repo, device: name, threads: cpuThreads, batch: device === "LOW_VRAM" ? 1 : 8 }), { offline, log });
    try {
      const info = await worker.request("hello", { preset: profile.voiceId, params: profile.params }, { timeout, signal: abort });
      if (info.presetSha256 && profile.presetSha256 && info.presetSha256 !== profile.presetSha256) throw Object.assign(new Error(`Giọng "${profile.voiceId}" trong gói vieneu đã khác hồ sơ ${profile.id}; không tự đổi giọng.`), { code: "VOICE_CHANGED" });
      const engine = { worker, info };
      engines.set(name, engine);
      return engine;
    } catch (error) {
      worker.kill();
      throw error;
    }
  }

  const speedOf = async (name) => {
    const engine = await start(name);
    const file = join(cacheDir, `probe.${process.pid}.${name}.wav`);
    const out = await engine.worker.request("speak", { text: PROBE, out: file, preset: profile.voiceId, params: profile.params }, { timeout, signal });
    rmSync(file, { force: true });
    return out.computeSeconds;
  };

  mkdirSync(cacheDir, { recursive: true });
  let active = "cpu";
  if (!["CPU_ONLY", "POWER_SAVING", "MAX_QUALITY"].includes(device)) {
    try {
      await start("cuda"); // includes a real synthesis on the GPU
      active = "cuda";
      if (["AUTO", "GPU_IF_BENEFICIAL", "HYBRID"].includes(device)) {
        const gpu = await speedOf("cuda"), cpu = await speedOf("cpu");
        note(`Đo thử: GPU ${gpu.toFixed(2)} s, CPU ${cpu.toFixed(2)} s`);
        if (device !== "HYBRID" && cpu <= gpu) active = "cpu";
        if (device === "HYBRID" && cpu > gpu * 1.5) active = "cuda";
        if (active === "cpu" && device !== "HYBRID") { await engines.get("cuda").worker.close(); engines.delete("cuda"); }
      }
    } catch (error) {
      if (signal?.aborted || error.code === "VOICE_CHANGED") throw error;
      dropped.add("cuda");
      active = "cpu";
      note(`GPU không dùng được, chuyển sang CPU: ${error.message.split("\n")[0].slice(0, 300)}`);
    }
  }
  await start(active);
  if (verify) recognizer = await openRecognizer({ signal, log, offline });

  const route = (spoken) => (device === "HYBRID" && !dropped.has("cuda") ? (spoken.length > LONG ? "cuda" : "cpu") : active);
  const backendOf = (name) => (name === "cuda" ? "pytorch-cuda" : "onnx-cpu");

  function cachePaths(spoken, used, backend) {
    const key = sha256(JSON.stringify([CODE_VERSION, spoken, profile.voiceId, profile.model, profile.codec, profile.presetSha256, profile.params, profile.speed, backend, Object.entries(used).sort()]));
    const folder = join(cacheDir, key.slice(0, 2));
    return { key, folder, file: join(folder, `${key}.wav`), meta: join(folder, `${key}.json`) };
  }

  function cached({ file, meta }) {
    if (!existsSync(meta) || !existsSync(file)) return null;
    try {
      const entry = JSON.parse(readFileSync(meta, "utf8"));
      if (sha256(readFileSync(file)) === entry.sha256) return entry;
    } catch { /* unreadable metadata: same as damaged */ }
    note(`Bộ nhớ đệm hỏng, tạo lại: ${file}`);
    return null;
  }

  async function check(file, spoken, abort) {
    let asr = null;
    if (recognizer) asr = compareHeard(spoken, await recognizer.recognize(file, "", { signal: abort }), lexicon);
    return validateClip(file, { spokenText: spoken, asr });
  }

  async function atSpeed(file, abort) {
    if (profile.speed === 1) return;
    const out = `${file}.speed.wav`;
    await run(tools().ffmpeg, ["-v", "error", "-y", "-i", file, "-af", `atempo=${profile.speed}`, "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", "-fflags", "+bitexact", out], { signal: abort });
    renameSync(out, file);
  }

  /** Synthesise with one seed on whichever engine works; engine failures never lose the sentence. */
  async function synthesise(name, spoken, params, out, abort) {
    let failures = 0;
    for (;;) {
      try {
        const engine = await start(name, abort);
        const result = await engine.worker.request("speak", { text: spoken, out, preset: profile.voiceId, params }, { timeout, signal: abort });
        return { ...result, name };
      } catch (error) {
        if (abort?.aborted || error.code === "VOICE_CHANGED") throw error;
        failures++;
        note(`Lỗi TTS trên ${name} (lần ${failures}, ${error.code ?? "lỗi"}): ${error.message.split("\n")[0].slice(0, 300)}`);
        // Start again from a fresh process: that also frees the memory the old one held.
        engines.get(name)?.worker.kill();
        engines.delete(name);
        if (failures < 2) continue;
        if (name !== "cuda") throw error;
        dropped.add("cuda");
        active = "cpu";
        name = "cpu";
        failures = 0;
        note("Chuyển hẳn sang CPU cho phần còn lại.");
      }
    }
  }

  async function produce(line, abort) {
    abort?.throwIfAborted();
    const auto = line.spokenText ? null : normalize(line.displayText, { lexicon });
    const spoken = (line.spokenText || auto.spoken).normalize("NFC").trim();
    if (!/[\p{L}\p{N}]/u.test(spoken)) throw Object.assign(new Error(`Câu ${line.lineId} không có gì để đọc`), { code: "TTS_EMPTY_TEXT" });
    const used = auto?.used ?? {};
    const problems = (auto?.problems ?? []).map((p) => ({ ...p, ref: line.lineId }));
    const unsupported = [line.emotion && line.emotion !== "neutral" ? `emotion "${line.emotion}"` : null, line.emphasis?.length ? "emphasis" : null].filter(Boolean);
    if (unsupported.length) problems.push({ code: "TTS_PROSODY_UNSUPPORTED", severity: "INFO", message: `Model không điều khiển được ${unsupported.join(", ")}; đọc theo giọng cố định`, ref: line.lineId });

    const clip = (paths, entry, isCached, name) => {
      const validation = { ok: entry.validation.ok, problems: [...entry.validation.problems.map((p) => ({ ...p, ref: line.lineId })), ...problems] };
      const computeSeconds = isCached ? 0 : entry.computeSeconds;
      return { lineId: line.lineId, file: paths.file, samples: entry.samples, sampleRate: 48000, sha256: entry.sha256, key: paths.key, cached: isCached, computeSeconds, rtf: computeSeconds / (entry.samples / 48000), spokenText: spoken, tokens: auto?.tokens, seed: entry.seed, backend: backendOf(name), validation };
    };

    const wanted = route(spoken);
    let paths = cachePaths(spoken, used, backendOf(wanted));
    const hit = cached(paths);
    if (hit) return clip(paths, hit, true, wanted);

    // A clip that fails its checks is sampled again with the next seed: still deterministic.
    let best = null, computeSeconds = 0;
    const tried = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      const seed = profile.params.seed + attempt;
      const out = join(cacheDir, `part.${process.pid}.${paths.key.slice(0, 16)}.${attempt}.wav`);
      tried.push(out);
      const result = await synthesise(route(spoken), spoken, { ...profile.params, seed }, out, abort);
      computeSeconds += result.computeSeconds;
      await atSpeed(out, abort);
      const validation = await check(out, spoken, abort);
      const score = validation.problems.reduce((s, p) => s + ({ CRITICAL: 1000, HIGH: 100, MEDIUM: 10 }[p.severity] ?? 0), 0);
      if (!best || score < best.score) best = { out, seed, validation, score, name: result.name };
      if (validation.ok) break;
      note(`Câu ${line.lineId}: ${validation.problems.map((p) => p.code).join(", ")} (seed ${seed})`);
    }
    paths = cachePaths(spoken, used, backendOf(best.name));
    mkdirSync(paths.folder, { recursive: true });
    renameSync(best.out, paths.file);
    for (const file of tried) rmSync(file, { force: true });
    const entry = { sha256: sha256(readFileSync(paths.file)), samples: readWav(paths.file).samples.length, seed: best.seed, computeSeconds, spokenText: spoken, voice: profile.id, validation: { ok: best.validation.ok, problems: best.validation.problems } };
    writeJson(paths.meta, entry);
    return clip(paths, entry, false, best.name);
  }

  // The worker is sequential, so are we: a timeout then measures one sentence, not a queue.
  let queue = Promise.resolve();
  let closed = false;
  return {
    voice: profile.id,
    get backend() { return backendOf(active); },
    device,
    events,
    get info() { return engines.get(active)?.info; },
    speak(line, { signal: own = signal } = {}) {
      const job = queue.then(() => {
        if (closed) throw new Error("Narrator đã đóng");
        return produce(line, own);
      });
      queue = job.catch(() => {});
      return job;
    },
    async stats() { return (await start(active)).worker.request("stats"); },
    async firstAudio(text) { return (await start(active)).worker.request("speak", { text, preset: profile.voiceId, params: profile.params, probeStream: true }, { timeout, signal }); },
    async close() {
      closed = true;
      await queue;
      await Promise.all([...engines.values()].map((e) => e.worker.close()));
      await recognizer?.close();
      engines.clear();
    },
  };
}
