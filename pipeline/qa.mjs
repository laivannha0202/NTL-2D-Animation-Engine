// Automated checks on a rendered MP4. No model calls.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config, tools, run, workFolder } from "./env.mjs";
import { hashFile, writeJson } from "./files.mjs";
import { endCards, loadEpisode, outputName } from "./episode.mjs";
import { repeats } from "../src/story/endcard.js";
import { cameraFor, transitionOf } from "../src/engine/stage.js";
import { toScreen } from "../src/engine/projection.js";
import { RULES, compositionIssues, frameAt, movingAt } from "./composition.mjs";
import { openRenderer } from "./chrome.mjs";
import { STEMS, cueSheet, mix, solo, writeWav, RATE } from "./audio.mjs";
import { NEEDS_SOUND, cueLedger, inspect, soundOf } from "./check.mjs";
import { BLOCKING, count, line } from "./issues.mjs";
import { loudness } from "./master.mjs";
const ff = (args) => run(tools().ffmpeg, ["-hide_banner", "-nostats", ...args]);
const numbers = (text, re) => [...text.matchAll(re)].map((m) => Number(m[1]));

async function pcm(file, work, name) {
  const raw = join(work, `${name}.f32`);
  await ff(["-loglevel", "error", "-y", "-i", file, "-map", "0:a:0", "-ac", "2", "-ar", String(RATE), "-f", "f32le", raw]);
  const b = readFileSync(raw), all = new Float32Array(b.buffer, b.byteOffset, b.length >> 2), n = all.length >> 1;
  const sides = [new Float32Array(n), new Float32Array(n)], mono = new Float32Array(n);
  for (let i = 0; i < n; i++) { sides[0][i] = all[2 * i]; sides[1][i] = all[2 * i + 1]; mono[i] = (all[2 * i] + all[2 * i + 1]) / 2; }
  return Object.assign(mono, { sides });
}

// Offset (in samples) that best aligns `b` with `a`.
export function bestLag(a, b, window = 2400, length = RATE * 8) {
  const n = Math.min(length, a.length, b.length) - window;
  let best = 0, score = -Infinity;
  for (let lag = -window; lag <= window; lag++) {
    let s = 0;
    for (let i = window; i < n; i += 3) s += a[i + lag] * b[i];
    if (s > score) { score = s; best = lag; }
  }
  return best;
}

/**
 * Offsets (seconds) between `out` and `ref` in windows across the whole film, wherever there is
 * enough sound to tell: [{ at, lag }].
 */
export function syncWindows(out, ref, { step = 5, length = 2, reach = 0.05 } = {}) {
  const found = [], n = Math.round(length * RATE), window = Math.round(reach * RATE);
  for (let from = window; from + n + window < Math.min(out.length, ref.length); from += step * RATE) {
    let energy = 0;
    for (let i = from; i < from + n; i += 16) energy += ref[i] ** 2;
    if (Math.sqrt(energy / (n / 16)) < 0.004) continue;
    found.push({ at: from / RATE, lag: bestLag(out.subarray(from - window, from + n + window), ref.subarray(from - window, from + n + window), window, n + 2 * window) / RATE });
  }
  return found;
}

const rms = (side, from, to) => { let sum = 0, n = 0; for (let i = Math.max(0, from); i < Math.min(side.length, to); i += 4) { sum += side[i] ** 2; n++; } return Math.sqrt(sum / (n || 1)); };
const peakOf = (stems) => STEMS.reduce((m, name) => Math.max(m, 0, ...stems[name].map((side) => rms(side, 0, side.length))), 0);
const dB = (v) => 20 * Math.log10(v + 1e-9);

/** Longest stretch (seconds) in which everything but the music is silent. */
export function quietWithoutMusic(stems, floor = -66) {
  const block = RATE / 20, total = stems.foley[0].length;
  let run = 0, worst = 0, at = 0;
  for (let i = 0; i < total; i += block) {
    const level = Math.max(...STEMS.filter((name) => name !== "music").flatMap((name) => stems[name].map((side) => rms(side, i, i + block))));
    run = dB(level) < floor ? run + block : 0;
    if (run > worst) { worst = run; at = (i + block - run) / RATE; }
  }
  return { seconds: worst / RATE, at };
}

/** Half-second blocks where the film is far quieter than its own mix, by more than `drop` dB. */
export function dropouts(out, ref, drop = 12) {
  const block = RATE / 2, levels = [];
  for (let i = 0; i + block <= Math.min(out.length, ref.length); i += block) {
    const want = dB(rms(ref, i, i + block));
    if (want > -50) levels.push({ at: i / RATE, gap: want - dB(rms(out, i, i + block)) });
  }
  const usual = levels.map((l) => l.gap).sort((a, b) => a - b)[levels.length >> 1] ?? 0;
  return levels.filter((l) => l.gap - usual > drop).map((l) => l.at);
}

/**
 * Every contact the picture shows, followed to the coded film: which cue is its sound, whether
 * that cue has a voice of its own, is still there after coding, on its frame and on its side.
 * `out` and `ref`: the decoded film and the mix it was made from (mono, with `.sides`); `own`:
 * the contact cues alone. A contact that cannot be measured is a problem, never a pass.
 */
export function measureContacts(episode, fps, cues, { out, ref, own }) {
  const rows = [], frame = 1 / fps, end = Math.min(out.length, ref.length), known = new Map();
  const balance = (sides, a, b) => dB(rms(sides[0], a, b)) - dB(rms(sides[1], a, b));
  // Coding and mastering change every moment by about the same gain.
  const usual = (() => { const gaps = []; for (let i = 0; i + RATE <= end; i += RATE) { const want = dB(rms(ref, i, i + RATE)); if (want > -50) gaps.push(want - dB(rms(out, i, i + RATE))); } return gaps.sort((a, b) => a - b)[gaps.length >> 1] ?? 0; })();
  const listen = (cue) => {
    const from = Math.max(0, cue.sample), to = Math.min(end, from + Math.round(0.2 * RATE)), reach = Math.round(1.5 * frame * RATE), a = Math.max(0, from - reach), b = Math.min(end, to + reach);
    const loud = Math.max(...own.map((side) => rms(side, from, to))), mixed = rms(ref, from, to);
    if (loud < 0.0004) return { bad: "its sound is silent" };
    if (mixed < 0.0008 || b - a < 4 * reach) return { bad: "cannot be measured" };
    const lag = bestLag(out.subarray(a, b), ref.subarray(a, b), reach, b - a) / RATE, lost = dB(mixed) - dB(rms(out, from, to)) - usual, side = balance(out.sides, from, to) - balance(ref.sides, from, to);
    const bad = Math.abs(lag) > frame ? `${(lag * 1000).toFixed(0)} ms off` : lost > 9 ? `${lost.toFixed(0)} dB lost` : Math.abs(side) > 3 ? `side moved by ${side.toFixed(1)} dB` : null;
    return { bad, lag, lost, side, own: dB(loud) };
  };
  for (const entry of episode.scenes) for (const p of entry.scene.props ?? []) for (const c of p.contacts) {
    if (p.guide || c.mute || c.t < 0 || c.t >= entry.scene.duration || !(c.sound || NEEDS_SOUND.has(c.kind))) continue;
    const at = entry.start / fps + c.t, { cue, off } = soundOf(entry, c, cues, fps);
    if (cue && !known.has(cue.id)) known.set(cue.id, listen(cue));
    rows.push({ contact: c.id, at, group: c.group ?? null, cue: cue?.id ?? null, frames: cue ? off * fps : null, ...(cue ? known.get(cue.id) : { bad: "no sound" }) });
  }
  return rows;
}

// Scenes that declare subjects(t, portrait) promise they are visible: the centre of each inside
// the picture with half of its width, on every frame. Of a body also the face and trunk that are
// really drawn, when the slice is more than a passage; and somebody unlisted who plays along and
// is sliced by the edge.
export function framingProblems(episode, size, fps) {
  const scenes = episode.scenes.filter((s) => s.scene.subjects);
  if (!scenes.length) return null;
  const portrait = size.height > size.width;
  const lost = [];
  let samples = 0;
  for (const entry of scenes) {
    const { name, scene, start, frames, extra } = entry;
    const view = extra?.tuning ? { ...scene, tuning: extra.tuning } : scene;
    const slices = new Map(), passage = RULES.seconds * fps;
    const over = (id) => { const run = slices.get(id); slices.delete(id); if (run?.length >= passage) lost.push(...run); };
    for (let f = 0; f < frames; f++) {
      const t = f / fps, shot = scene.shots?.findLast((s) => s.t <= t + 1e-6), crop = portrait ? shot?.v?.crop ?? shot?.crop : shot?.crop;
      const cam = cameraFor(view, t, size.width, size.height);
      const frame = scene.order && !crop ? frameAt(entry, size, t, { view }) : null, sliced = frame?.actors.filter((a) => a.listed && (a.head.shown < RULES.face || a.trunk.shown < RULES.trunk)) ?? [];
      const moving = sliced.length ? movingAt(scene, frame, t, portrait) : null, cut = new Set(sliced.filter((a) => !moving.has(a.id)).map((a) => a.id));
      for (const id of slices.keys()) if (!cut.has(id)) over(id);
      for (const s of scene.subjects(t, portrait)) {
        samples++;
        const at = `${name} ${(start / fps + t).toFixed(2)}s ${s.name}`;
        const [x, y] = toScreen(cam, size.width, size.height, s.x, s.y);
        const half = (s.w * cam.scale) / 4;
        if (x - half < 0 || x + half > size.width || y < 0 || y > size.height) lost.push(at);
        else if (cut.has(s.name)) slices.set(s.name, [...(slices.get(s.name) ?? []), at]);
      }
    }
    for (const id of slices.keys()) over(id);
    for (const found of compositionIssues(entry, { episode: episode.id, scene: name, start, fps }, size)) {
      if (found.category === "cut-character" && found.severity !== "INFO") lost.push(`${name} ${found.timestamp.toFixed(2)}s ${found.character} (sliced, not listed)`);
    }
  }
  return { lost, samples };
}

/** Cues whose moment is silent on the stem they belong to: [text]. */
export function unheardCues(stems, cues, floor = 0.00004) {
  const total = stems.foley[0].length;
  return cues.filter((c) => {
    const from = c.sample, to = Math.min(total, from + Math.round(Math.min(c.dur ?? 0.25, 0.4) * RATE));
    return from < total - 64 && Math.max(...stems[c.stem].map((side) => rms(side, from, to))) < floor;
  }).map((c) => `${c.scene} ${c.sound} at ${c.time.toFixed(2)}s`);
}

// The rules of check.mjs by what they are about. A group says for itself whether an episode has
// anything it could judge, so a film without tracked props is still held to the others.
const GROUPS = {
  "actor motion": { of: /^(foot-slide|short-contact|bone-stretch|joint-limit|\w+-pop|depth-jump|shadow-surface|depth-flicker)$/, applies: (s) => s.actors?.length },
  props: { of: /^(grip|prop-\w+|penetration|liquid-\w+)$/, applies: (s) => s.props?.length },
  contacts: { of: /^contact-\w+$/, applies: (s) => s.props?.some((p) => p.contacts.length) },
  camera: { of: /^(camera-\w+|zoom-speed|jump-cut|background-gap|face-\w+|transition)$/, applies: (s) => s.shots?.length },
  continuity: { of: /^(seam-\w+|object-permanence|light-direction)$/, applies: (s, i) => i > 0 && s.actors?.length },
};

/** `source`: an episode's id, or one already loaded. With `holds` it may show a still picture while something is read. */
export async function qa(source, { profile = "full", file, mode, quality } = {}) {
  const episode = typeof source === "string" ? await loadEpisode(source, config.fps, { profile, mode, quality }) : source, { id, fps } = episode;
  const size = config.profiles[profile];
  file ??= join(episode.out ?? join(ROOT, "output"), `${outputName(episode, profile)}.mp4`);
  if (!existsSync(file)) throw new Error(`nothing to check: ${file} (run render first)`);
  const work = workFolder("qa", `${id}-${profile}-${episode.mode}`);
  try {
    return await examine(episode, { id, profile, file, size, fps, work });
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

async function examine(episode, { id, profile, file, size, fps, work }) {
  const checks = [];
  const check = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });
  const duration = episode.frames / fps;

  const probe = JSON.parse((await run(tools().ffprobe, ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", file])).out);
  const v = probe.streams.find((s) => s.codec_type === "video");
  const a = probe.streams.find((s) => s.codec_type === "audio");
  check("video codec", v?.codec_name === "h264" && v.pix_fmt === "yuv420p", `${v?.codec_name} ${v?.pix_fmt}`);
  const colour = [v?.color_primaries, v?.color_transfer, v?.color_space, v?.color_range];
  check("colour metadata", colour.join() === "bt709,bt709,bt709,tv", `primaries, transfer, matrix, range = ${colour.join(", ")}`);
  check("resolution", v?.width === size.width && v?.height === size.height, `${v?.width}x${v?.height}`);
  check("frame rate", v?.r_frame_rate === `${fps}/1`, v?.r_frame_rate);
  check("frame count", Number(v?.nb_read_frames) === episode.frames, `${v?.nb_read_frames}/${episode.frames}`);
  check("audio codec", a?.codec_name === "aac" && a.sample_rate === "48000", `${a?.codec_name} ${a?.sample_rate}Hz`);
  check("duration", Math.abs(Number(probe.format.duration) - duration) < 0.1, `${probe.format.duration}s / ${duration}s`);
  check("A/V length", Math.abs(Number(a?.duration) - Number(v?.duration)) < 0.05, `v=${v?.duration} a=${a?.duration}`);

  const decode = await ff(["-v", "error", "-i", file, "-f", "null", "-"]);
  check("decode integrity", !decode.err.trim(), decode.err.trim().slice(0, 200) || "no errors");

  // Black is only legal inside a transition.
  const allowed = episode.scenes.flatMap(({ scene, start, frames }) => [
    ...(scene.transitionIn ? [[start / fps, start / fps + transitionOf(scene.transitionIn).duration]] : []),
    ...(scene.transitionOut ? [[(start + frames) / fps - transitionOf(scene.transitionOut).duration, (start + frames) / fps]] : []),
  // Back-to-back windows (iris out, iris in) form one stretch of darkness.
  ]).reduce((merged, [from, to]) => {
    const last = merged.at(-1);
    if (last && from <= last[1] + 0.05) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
    return merged;
  }, []);
  const black = (await ff(["-i", file, "-vf", "blackdetect=d=0.03:pix_th=0.12:pic_th=0.95", "-an", "-f", "null", "-"])).err;
  const starts = numbers(black, /black_start:([\d.]+)/g), ends = numbers(black, /black_end:([\d.]+)/g);
  const stray = starts.map((s, i) => [s, ends[i] ?? duration]).filter(([s, e]) => !allowed.some(([x, y]) => s >= x - 0.05 && e <= y + 0.05));
  check("no unintended black frames", !stray.length, stray.length ? JSON.stringify(stray) : `${starts.length} inside transitions`);

  const still = episode.holds ?? 0.7, freeze = (await ff(["-i", file, "-vf", `freezedetect=n=-60dB:d=${still}`, "-an", "-f", "null", "-"])).err;
  const frozen = numbers(freeze, /freeze_start: ([\d.]+)/g);
  check("no frozen picture", !frozen.length, frozen.length ? `freeze at ${frozen.join(", ")}s` : `none >= ${still}s`);

  // Hard jumps are only legal on scene boundaries and the camera cuts a scene declares.
  const cuts = (await ff(["-i", file, "-vf", "select='gt(scene,0.28)',showinfo", "-an", "-f", "null", "-"])).err;
  const boundaries = episode.scenes.flatMap(({ scene, start }) => [0, ...(scene.cuts ?? [])].map((t) => start / fps + t));
  const jumps = numbers(cuts, /pts_time:([\d.]+)/g).filter((t) => !boundaries.some((b) => Math.abs(b - t) < 0.05) && !allowed.some(([x, y]) => t >= x && t <= y));
  check("no unexpected jump cuts", !jumps.length, jumps.length ? `at ${jumps.join(", ")}s` : "only scene boundaries and declared cuts");

  // A picture that goes bright or dark for a frame or two and comes straight back.
  const light = (await ff(["-i", file, "-an", "-vf", "scale=160:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"])).err;
  const luma = numbers(light, /signalstats\.YAVG=([\d.]+)/g);
  const flashes = luma.flatMap((v, i) => (i > 1 && i < luma.length - 2 && [i + 1, i + 2].some((j) => Math.abs(v - luma[i - 1]) > 22 && Math.abs(luma[j] - luma[i - 1]) < 5) && !allowed.some(([x, y]) => i / fps >= x - 0.05 && i / fps <= y + 0.05) ? [(i / fps).toFixed(2)] : []));
  check("no flashes", !flashes.length, flashes.length ? `at ${flashes.slice(0, 8).join(", ")}s` : `${luma.length} frames, mean luma ${Math.min(...luma).toFixed(0)}-${Math.max(...luma).toFixed(0)}`);

  // Re-render reference frames and compare with the decoded file: catches colour shifts,
  // wrong segment order, off-by-N timeline errors and encoder damage.
  const renderer = await openRenderer();
  const psnrs = [], bare = [];
  try {
    for (const s of episode.scenes) {
      await renderer.load(s.path, size.width, size.height, fps, s.extra);
      for (const local of [1, Math.floor(s.frames / 2), s.frames - 2]) {
        const index = s.start + local;
        const ref = join(work, `ref-${index}.png`);
        writeFileSync(ref, await renderer.frame(local));
        const r = await ff(["-i", file, "-i", ref, "-filter_complex",
          `[0:v]select=eq(n\\,${index}),scale=in_color_matrix=bt709:in_range=tv,format=rgb24,setpts=0[x];[1:v]format=rgb24,setpts=0[y];[x][y]psnr`,
          "-frames:v", "1", "-an", "-f", "null", "-"]);
        const value = r.err.match(/average:([\d.]+|inf)/)?.[1];
        psnrs.push({ frame: index, psnr: value === "inf" ? 99 : Number(value) });
      }
      // Gaps show where the camera has moved to: the start, the end and the middle of each shot.
      const shots = s.scene.shots ?? [{ t: 0 }], ends = shots.map((x, i) => (shots[i + 1]?.t ?? s.scene.duration) - 1.5 / fps);
      for (const t of shots.flatMap((x, i) => [x.t + 0.5 / fps, (x.t + ends[i]) / 2, ends[i]])) {
        const i = Math.min(s.frames - 1, Math.max(0, Math.round(t * fps))), share = await renderer.gaps(i);
        if (share > 0.0002) bare.push(`${s.name} ${((s.start + i) / fps).toFixed(2)}s (${(share * 100).toFixed(2)}%)`);
      }
    }
  } finally {
    await renderer.close();
  }
  const worst = psnrs.reduce((m, p) => (p.psnr < m.psnr ? p : m));
  check("frames match source (colour/timeline)", psnrs.every((p) => p.psnr >= 30), `min PSNR ${worst.psnr.toFixed(1)} dB at frame ${worst.frame} (${psnrs.length} samples)`);

  check("no gaps between layers", !bare.length, bare.length ? bare.slice(0, 8).join("; ") : "every pixel painted at the start, middle and end of each shot");

  // Measured on the encoded film, not on the mix it was made from.
  const target = { ...config.loudness, ...episode.loudness }, heard = await loudness(file), lufs = heard.I;
  check("audio present and normalised", Math.abs(lufs - target.I) <= 1, `${lufs} LUFS (target ${target.I}), range ${heard.LRA} LU`);
  check("no clipping", heard.TP <= target.maxTP, `true peak ${heard.TP} dBTP after AAC (limit ${target.maxTP})`);

  // Downmixed to mono, identical channels read 3 LU lower and unrelated ones 6; much more
  // than that means the two sides cancel each other.
  const mono = (await ff(["-i", file, "-vn", "-af", "pan=mono|c0=0.5*c0+0.5*c1,ebur128", "-f", "null", "-"])).err;
  const folded = Number(mono.slice(mono.lastIndexOf("Summary:")).match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  check("mono compatible", lufs - folded <= 7, `${(lufs - folded).toFixed(1)} LU drop`);

  // Where every scene declares a room tone, silence means a hole in the track.
  if (episode.scenes.every(({ scene }) => scene.ambience)) {
    const quiet = (await ff(["-i", file, "-vn", "-af", "silencedetect=n=-60dB:d=1", "-f", "null", "-"])).err;
    const holes = numbers(quiet, /silence_start: ([\d.]+)/g);
    check("no dead air", !holes.length, holes.length ? `silence at ${holes.join(", ")}s` : "none >= 1s");
  }

  const reference = join(work, "mix.wav"), master = mix(episode, fps);
  writeWav(reference, master);
  const out = await pcm(file, work, "out"), ref = await pcm(reference, work, "ref"), frame = 1 / fps;
  const windows = syncWindows(out, ref), late = windows.filter((w) => Math.abs(w.lag) > frame / 2);
  const worstLag = windows.reduce((m, w) => (Math.abs(w.lag) > Math.abs(m) ? w.lag : m), 0);
  check("audio/timeline sync", windows.length ? !late.length : lufs < target.I - 4, late.length ? late.map((w) => `${w.at.toFixed(1)}s: ${(w.lag * 1000).toFixed(1)} ms`).slice(0, 6).join("; ") : `${windows.length} windows, worst offset ${(worstLag * 1000).toFixed(2)} ms`);
  // Every contact on its own: is it heard in the film, on the frame and the side it is seen?
  const sheet = cueSheet(episode, fps), contacts = measureContacts(episode, fps, sheet, { out, ref, own: solo(episode, fps, (c) => c.contacts?.length) });
  if (contacts.length) {
    const bad = contacts.filter((c) => c.bad), furthest = contacts.reduce((m, c) => Math.max(m, Math.abs(c.frames ?? 0)), 0);
    check("every contact is heard", !bad.length, bad.length ? bad.slice(0, 8).map((c) => `${c.contact} ${c.at.toFixed(2)}s: ${c.bad}`).join("; ") : `${contacts.length} contacts through ${new Set(contacts.map((c) => c.cue)).size} sounds, at most ${furthest.toFixed(2)} frames apart`);
  }

  const holes = dropouts(out, ref);
  check("no dropouts", !holes.length, holes.length ? `at ${holes.slice(0, 8).join(", ")}s` : "level follows the mix");
  // Muting the music must leave the world: room, feet, hands and voices.
  if (episode.scenes.every(({ scene }) => scene.ambience || scene.recordings?.some(([, , o]) => o.bed) || scene.endcard)) {
    const story = episode.scenes.filter(({ scene }) => !scene.endcard), end = story.at(-1), length = Math.round(((end.start + end.frames) / fps) * RATE);
    const quiet = quietWithoutMusic(Object.fromEntries(STEMS.map((name) => [name, master.stems[name].map((side) => side.subarray(0, length))])));
    check("alive without music", quiet.seconds < 1, `longest silence ${quiet.seconds.toFixed(2)} s${quiet.seconds ? ` at ${quiet.at.toFixed(1)}s` : ""}`);
  }
  const kinds = Object.fromEntries(STEMS.map((name) => [name, sheet.filter((c) => c.stem === name).length]));
  const { declared, problems } = cueLedger(episode, fps, sheet), unheard = unheardCues(master.stems, sheet);
  check("every sound is on the cue sheet", (sheet.length > 0 || peakOf({ ...master.stems, narration: [] }) === 0 || episode.score) && !problems.length && !unheard.length, problems.length || unheard.length ? [...problems, ...unheard.map((x) => `not heard: ${x}`)].slice(0, 6).join("; ") : `${declared} declared, ${sheet.length} cues: ${Object.entries(kinds).filter(([, n]) => n).map(([name, n]) => `${name} ${n}`).join(", ")}`);
  const [left, right] = master.map((side) => dB(rms(side, 0, side.length)));
  check("stereo balance", Math.abs(left - right) < 4, `left ${(left - right).toFixed(1)} dB louder than right`);

  const framing = framingProblems(episode, size, fps);
  if (framing) check("subjects stay in frame", !framing.lost.length, framing.lost.length ? framing.lost.slice(0, 12).join("; ") : `${framing.samples} samples, every frame`);

  const issues = await inspect(id, { profile, episode }), blocking = issues.filter((i) => BLOCKING.has(i.severity) && i.category !== "framing");
  for (const [name, { of, applies }] of Object.entries(GROUPS)) {
    if (!episode.scenes.some(({ scene }, i) => applies(scene, i))) continue;
    const own = issues.filter((i) => of.test(i.category)), bad = own.filter((i) => blocking.includes(i));
    check(name, !bad.length, bad.length ? bad.slice(0, 6).map(line).join("; ") : Object.entries(count(own)).filter(([, n]) => n).map(([k, n]) => `${k.toLowerCase()} ${n}`).join(", ") || "nothing found");
  }

  const { endcard } = episode.scenes.at(-1).scene;
  if (endcard) {
    const clash = repeats(await endCards(), id);
    check("end card is this episode's own", !clash, clash ?? endcard.signature);
  }

  const report = { file, film: hashFile(file), at: new Date().toISOString(), episode: id, profile, mode: episode.mode, quality: episode.render?.quality ?? null, passed: checks.every((c) => c.pass), checks, contacts, issues };
  writeJson(join(episode.out ?? join(ROOT, "output"), `${outputName(episode, profile)}.qa.json`), report);
  return report;
}
