// From compiled shots and spoken clips to an episode the existing renderer, mixer and checks take
// as they are; and the checks only a narrated film needs, all made on the coded film.
import { join } from "node:path";
import { rmSync } from "node:fs";
import { ROOT, config, run, tools, workFolder } from "../env.mjs";
import { resolveRender } from "../../src/engine/modes.js";
import { fromData } from "../../src/graphics/shot.js";
import { bestLag } from "../qa.mjs";
import { RATE, readWav } from "../wav-read.mjs";

const SHOT = join(ROOT, "src", "graphics", "shot.js");

// Sounds for what moves, never two close together, always far under the voice.
function soundsOf(shot, gain, first) {
  const out = [], add = (t, name, g) => { if (t >= 0 && t < shot.duration - 0.1 && !out.some(([at]) => Math.abs(at - t) < 0.45)) out.push([Math.round(t * 1000) / 1000, name, { gain: gain * g, pan: 0 }]); };
  if (!first && !["cut", "match"].includes(shot.transition?.in)) add(0.05, "whoosh", 0.7);
  for (const cue of shot.layers.flatMap((l) => l.cues ?? [])) if (cue.action === "highlight") add(cue.t, "n_tick", 1);
  return out.sort((a, b) => a[0] - b[0]);
}

/** `audio`: { mode, music, sfxGain, voiceFilter }; `clips`: [{ lineId, file }] with absolute paths. */
export function filmOf({ jobId, title, shots, timeline, clips, audio, render, size, out, segments }) {
  const settings = resolveRender(render), clip = new Map(clips.map((c) => [c.lineId, c]));
  let start = 0;
  const scenes = shots.map((shot, i) => {
    const frames = Math.round(shot.duration * timeline.fps), previous = shots[i - 1], made = fromData(shot);
    const scene = { ...made, sfx: audio.mode === "voice" ? [] : soundsOf(shot, audio.sfxGain ?? 0.22, i === 0) };
    const entry = { name: shot.id, path: SHOT, scene, frames, start, extra: { data: shot, ...(settings && { render: settings }), ...(shot.transition?.in === "dissolve" && previous && { previous: SHOT, previousData: previous }) } };
    start += frames;
    return entry;
  });
  if (start !== timeline.frames) throw new Error(`các cảnh dài ${start} frame, timeline ghi ${timeline.frames}`);
  return {
    id: jobId, title, outputName: "VIDEO", fps: timeline.fps, frames: start, scenes, size, render: settings, mode: settings?.mode ?? "2d", mix: "natural", music: null, holds: 12, keepStems: true, out, segments,
    narration: timeline.lines.map((l) => ({ file: clip.get(l.lineId).file, sample: l.start, gain: 1 })), voice: { filter: audio.voiceFilter },
    ...(audio.mode === "voice+sfx+music" && { score: audio.music }),
  };
}

const rms = (a, from, to) => { let s = 0, n = 0; for (let i = Math.max(0, from); i < Math.min(a.length, to); i += 3) { s += a[i] ** 2; n++; } return Math.sqrt(s / (n || 1)); };
const dB = (v) => 20 * Math.log10(v + 1e-9);

/**
 * Is every sentence in the coded film, whole, where the timeline says, in the middle, and clearly
 * above the rest? `hear(file, text)` → { coverage, text } adds what a recogniser makes of the film.
 */
export async function checkVoice({ file, base, timeline, spoken = new Map(), hear }) {
  const checks = [], add = (name, bad, detail) => checks.push({ name, pass: !bad.length, detail: bad.length ? bad.slice(0, 6).join("; ") : detail }), work = workFolder("voice", "film");
  try {
    const wav = join(work, "film.wav");
    await run(tools().ffmpeg, ["-v", "error", "-y", "-i", file, "-map", "0:a:0", "-ac", "2", "-ar", String(RATE), "-c:a", "pcm_s16le", wav]);
    const heard = readWav(wav), voice = readWav(`${base}.stem-narration.wav`), others = ["vocal", "foley", "sfx", "ambience", "music"].map((n) => readWav(`${base}.stem-${n}.wav`));
    const mono = heard[0].map((v, i) => (v + heard[1][i]) / 2), frame = RATE / timeline.fps, late = [], lost = [], side = [], masked = [], missing = [], transcript = [];
    let worst = 0, least = Infinity, cover = 1;
    // Coding and mastering change every moment by about the same gain.
    const gains = timeline.lines.map((l) => dB(rms(mono, l.start, l.end)) - dB(rms(voice[0], l.start, l.end))).sort((a, b) => a - b), usual = gains[gains.length >> 1];
    for (const l of timeline.lines) {
      const reach = Math.round(2 * frame), a = Math.max(reach, l.start), b = Math.min(mono.length - reach, l.end), lag = bestLag(mono.subarray(a - reach, b + reach), voice[0].subarray(a - reach, b + reach), reach, b - a + 2 * reach) / frame;
      if (Math.abs(lag) > Math.abs(worst)) worst = lag;
      if (Math.abs(lag) > 1) late.push(`${l.lineId}: ${lag.toFixed(2)} frame`);
      // First and last 150 ms of the words themselves: a swallowed syllable shows here.
      const from = l.words[0]?.start ?? l.start, to = l.words.at(-1)?.end ?? l.end;
      for (const [what, x, y] of [["âm đầu", from, from + 0.15 * RATE], ["giữa câu", from, to], ["âm cuối", to - 0.15 * RATE, to]]) { const want = dB(rms(voice[0], x, y)); if (want > -50 && want + usual - dB(rms(mono, x, y)) > 8) lost.push(`${l.lineId} mất ${what}`); }
      const lean = Math.abs(dB(rms(voice[0], a, b)) - dB(rms(voice[1], a, b)));
      if (lean > 0.1) side.push(`${l.lineId}: lệch ${lean.toFixed(1)} dB`);
      const behind = Math.sqrt(others.reduce((n, o) => n + rms(o[0], a, b) ** 2, 0)), above = dB(rms(voice[0], a, b)) - dB(behind);
      least = Math.min(least, above);
      if (above < 10) masked.push(`${l.lineId}: chỉ hơn nền ${above.toFixed(1)} dB`);
      if (hear) {
        const part = join(work, `${l.lineId}.wav`);
        await run(tools().ffmpeg, ["-v", "error", "-y", "-ss", String(Math.max(0, l.start / RATE - 0.05)), "-i", wav, "-t", String((l.end - l.start) / RATE + 0.1), "-ac", "1", "-c:a", "pcm_s16le", part]);
        const r = await hear(part, spoken.get(l.lineId));
        cover = Math.min(cover, r.coverage); transcript.push({ lineId: l.lineId, coverage: Math.round(r.coverage * 100) / 100, heard: r.text });
        if (r.coverage < 0.7) missing.push(`${l.lineId}: máy nghe được ${Math.round(r.coverage * 100)}% số từ`);
      }
    }
    add("lời đúng thời điểm", late, `${timeline.lines.length} câu, lệch nhiều nhất ${worst.toFixed(2)} frame`);
    add("lời đủ âm đầu và âm cuối", lost, "không câu nào bị cắt");
    add("lời ở chính giữa", side, "hai bên như nhau");
    add("lời rõ trên nền", masked, Number.isFinite(least) && least < 100 ? `cách nền ít nhất ${least.toFixed(1)} dB` : "không có tiếng nền");
    if (hear) add("nghe lại từ phim ra đúng lời", missing, `câu kém nhất nghe được ${Math.round(cover * 100)}% số từ`);
    return { checks, transcript };
  } finally { rmSync(work, { recursive: true, force: true }); }
}

/** Technical checks every knowledge film goes through, as sizes this film has. */
export const sizeOf = (profile) => config.profiles[profile];
