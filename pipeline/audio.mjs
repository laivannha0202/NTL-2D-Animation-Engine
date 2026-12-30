// Sound effects and the film mix. Everything is synthesised here unless a licensed or
// self-recorded file is placed in src/assets/audio (see `soundLibrary`).
//
// The mix is kept in stems (vocal, foley, sfx, ambience, music) until the very end. Music
// plays only where a scene or the episode declares it, ambience only where a scene does.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, tools } from "./env.mjs";
import { RATE, noiseSource, sweep, mixInto, sequence, decay, bell, lowpassNoise, WORLD_SFX, MOODS, moodMusic } from "./sounds.mjs";
import { FOLEY } from "./foley.mjs";
import { kf } from "../src/engine/math.js";
import { cameraFor } from "../src/engine/stage.js";
import { toScreen } from "../src/engine/projection.js";
import { ENVIRONMENTS, ambience, reflections } from "./space.mjs";

export { RATE };
const TAU = Math.PI * 2;

export const SFX = {
  ...WORLD_SFX,
  ...FOLEY,
  step: () => sequence(0.14, [[0, sweep(0.12, (t) => 130 - 500 * t, decay(34, 0.55))], [0, lowpassNoise(0.07, decay(60, 0.5), () => 0.12, 3)]]),
  step_small: () => sweep(0.07, (t) => 620 - 2500 * t, decay(55, 0.3)),
  thud: () => sequence(0.5, [[0, sweep(0.45, (t) => 40 + 90 * Math.exp(-14 * t), decay(9, 0.95))], [0, lowpassNoise(0.2, decay(22, 1.4), () => 0.08, 11)]]),
  bonk: () => sequence(0.45, [[0, bell(520, 0.3, 0.6)], [0, bell(783, 0.22, 0.35)], [0, lowpassNoise(0.05, decay(70, 1), () => 0.5, 5)]]),
  boing: () => sweep(0.6, (t) => 180 + 260 * t + 130 * Math.sin(TAU * 16 * t) * Math.exp(-3 * t), decay(5, 0.55)),
  pop: () => sweep(0.11, (t) => 320 + 6500 * t, decay(34, 0.7)),
  whoosh: () => lowpassNoise(0.45, (t) => 1.5 * Math.sin((Math.PI * t) / 0.45) ** 2, (t) => 0.02 + 0.3 * Math.sin((Math.PI * t) / 0.45), 21),
  chop: () => sequence(0.2, [[0, lowpassNoise(0.08, decay(45, 0.9), () => 0.7, 9)], [0, sweep(0.14, (t) => 900 - 4000 * t, decay(30, 0.4))]]),
  chomp: () => sequence(0.3, [0, 0.11].map((at, i) => [at, lowpassNoise(0.08, decay(38, 1.3), () => 0.25, 31 + i)])),
  rustle: () => lowpassNoise(0.9, (t) => 0.55 * Math.exp(-3 * t) * (0.55 + 0.45 * Math.sin(TAU * 17 * t)), () => 0.45, 41),
  surprise: () => sweep(0.35, (t) => 420 + 1900 * t * t * 4, (t) => 0.4 * Math.sin((Math.PI * t) / 0.35)),
  stretch: () => sweep(0.45, (t) => 140 + 420 * t, (t) => 0.22 * Math.sin((Math.PI * t) / 0.45), (p) => Math.sin(p) + 0.4 * Math.sin(p * 2.01)),
  whistle: () => sequence(1.0, [1319, 1568, 1760, 1568].map((f, i) => [i * 0.22, sweep(0.2, (t) => f + 14 * Math.sin(TAU * 7 * t), (t) => 0.2 * Math.sin((Math.PI * t) / 0.2))])),
  whistle_down: () => sweep(0.55, (t) => 1500 - 1900 * t, (t) => 0.25 * Math.sin((Math.PI * t) / 0.55)),
  stars: () => sequence(1.3, Array.from({ length: 9 }, (_, i) => [i * 0.13, bell([1760, 2093, 2349][i % 3], 0.22, 0.17)])),
  sparkle: () => sequence(0.7, [1568, 1976, 2349, 3136].map((f, i) => [i * 0.08, bell(f, 0.4, 0.16)])),
  hmm: () => sweep(0.5, (t) => 260 + (t > 0.25 ? 90 : 0), (t) => 0.22 * Math.abs(Math.sin((Math.PI * t) / 0.25)), (p) => Math.sin(p) + 0.35 * Math.sin(2 * p) + 0.2 * Math.sin(3 * p)),
  giggle: () => sequence(0.55, [0, 1, 2, 3].map((i) => [i * 0.12, sweep(0.09, (t) => 480 + i * 45 + 600 * t, (t) => 0.3 * Math.sin((Math.PI * t) / 0.09), (p) => Math.sin(p) + 0.3 * Math.sin(3 * p))])),
  laugh: () => sequence(1.2, [0, 1, 2, 3, 4, 5].map((i) => [i * 0.18, sweep(0.14, (t) => 330 - i * 12 - 500 * t, (t) => 0.34 * Math.sin((Math.PI * t) / 0.14), (p) => Math.sin(p) + 0.45 * Math.sin(2 * p) + 0.2 * Math.sin(3 * p))])),
};

// Change pitch and speed by linear resampling.
export function resample(samples, rate) {
  if (rate === 1) return samples;
  const out = new Float32Array(Math.floor(samples.length / rate));
  for (let i = 0; i < out.length; i++) {
    const x = i * rate, j = Math.floor(x);
    out[i] = samples[j] + ((samples[j + 1] ?? samples[j]) - samples[j]) * (x - j);
  }
  return out;
}

// Original bouncy pentatonic loop: marimba-like lead over a two-beat bass.
function music(total, { bpm = 112, gain = 0.16, seed = 1 }) {
  const out = new Float32Array(total);
  const beat = 60 / bpm;
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const roots = [130.81, 174.61, 196, 130.81];
  const noise = noiseSource(seed);
  let degree = 2;
  for (let n = 0; n * (beat / 2) * RATE < total; n++) {
    const at = Math.round(n * (beat / 2) * RATE);
    const root = roots[Math.floor(n / 8) % roots.length];
    degree = Math.max(0, Math.min(scale.length - 1, degree + Math.round(noise() * 2)));
    if (n % 8 !== 7 && n % 8 !== 5) {
      const f = scale[degree];
      mixInto(out, sweep(0.3, () => f, decay(14, 1), (p) => Math.sin(p) + 0.25 * Math.sin(4 * p)), at, gain * 0.8);
    }
    if (n % 2 === 0) mixInto(out, bell(n % 4 ? root * 1.5 : root, 0.4, 1), at, gain * 1.4);
  }
  const fade = RATE * 1.2;
  for (let i = 0; i < total; i++) out[i] *= Math.min(1, i / (RATE * 0.3), (total - i) / fade);
  return out;
}

// `narration` is a voice outside the picture: always in the middle, never moved by the camera.
export const STEMS = ["narration", "vocal", "foley", "sfx", "ambience", "music"];
const VOICE = /^(bruno|bibi|koko|mimi|toro|pipo|zipp)_|^stomach$/;
const GENERIC_VOICE = /^(hmm|giggle|laugh|whistle|n_tweet)$/;
const CONTACT = /^(n_step|n_step_soft|step|step_small|step_soft|n_cloth|n_clap|n_clink|clink|chomp|rustle|rub|blink|n_squeak|squeak|n_door|n_click|click|n_tick)$/;
export const stemOf = (sound) => (VOICE.test(sound) || GENERIC_VOICE.test(sound) ? "vocal" : CONTACT.test(sound) ? "foley" : "sfx");

// A value that changes over a scene: a constant, or [[seconds, value], ...] switching there.
const stepAt = (spec, t) => (Array.isArray(spec) ? spec.findLast(([at]) => at <= t)?.[1] : spec);

// Corrections of `npm run improve`: { "sound@seconds in the scene": shift in seconds, or
// { shift, gain, rate } }.
export const cueKey = (sound, t) => `${sound}@${Math.round(t * 1000) / 1000}`;
export const cueTuning = (entry, sound, t) => { const own = entry.cueShift?.[cueKey(sound, t)]; return { shift: 0, gain: 1, ...(typeof own === "number" ? { shift: own } : own) }; };

const FULL = { width: 1920, height: 1080 };
/**
 * How a sound at world x (`k`: its size on the receding floor, 1 on the stage line; `v`: its x and
 * k in the tall picture, where that stages it elsewhere) is heard through the camera of `size` at
 * scene time t: { pan, near }. `near` (0..1) falls with depth
 * and beyond the edge of the picture; it never reaches silence, because what happens outside
 * the frame is still part of the story.
 */
export function heardAt(entry, t, place, { width, height } = FULL) {
  const { x, k = 1 } = height > width && place.v ? place.v : place, { scene } = entry, tuning = entry.extra?.tuning, cam = cameraFor(tuning ? { ...scene, tuning } : scene, t, width, height);
  // The camera's shake moves the picture, not the ears.
  const [u] = toScreen(cam, width, height, x, cam.y), off = (u - width / 2) / (width / 2), beyond = Math.max(0, Math.abs(off) - 1.1);
  return { pan: Math.round(Math.max(-1, Math.min(1, off)) * 45) / 100, near: Math.round(1000 * Math.min(1, k) ** 0.7 * Math.max(0.28, 1 / (1 + 1.4 * beyond))) / 1000 };
}

/**
 * Every sound of the film except the music, with its absolute sample position, derived from the
 * same scene timeline as the picture: the stem it belongs to, the space it is heard in, what a
 * step lands on, and for recordings the `file` and its length. `lead` starts a cue earlier, over
 * the end of the scene before (a J-cut).
 */
export function cueSheet(episode, fps) {
  return episode.scenes.flatMap((entry) => {
    const { name, scene, start } = entry;
    const cue = (t, sound, opts) => {
      const own = cueTuning(entry, sound, t), time = Math.max(0, start / fps + t + own.shift - (opts.lead ?? 0));
      const place = opts.x === undefined || opts.pan !== undefined ? { pan: opts.pan ?? 0, near: 1 } : heardAt(entry, t, opts, episode.size);
      const rate = own.rate ? (opts.rate ?? 1) * own.rate : opts.rate, tall = episode.size?.height > episode.size?.width && opts.v;
      return { id: `${name}/${cueKey(sound, t)}`, scene: name, sound, stem: opts.stem ?? stemOf(sound), time, sample: Math.round(time * RATE), gain: (opts.gain ?? 1) * own.gain * place.near, rate, pan: place.pan, ...(opts.x !== undefined && { x: tall ? tall.x : opts.x, near: place.near }), ...(opts.contact?.length && { contacts: [opts.contact].flat() }) };
    };
    const synthesised = (scene.sfx ?? []).map(([t, sound, opts = {}]) => {
      const space = scene.ambience ?? scene.spaceAt?.(t);
      const step = /step/.test(sound) && (opts.surface ?? scene.surfaceAt?.(t) ?? stepAt(scene.surface, t) ?? ENVIRONMENTS[space]?.surface ?? "grass");
      return {
        ...cue(t, sound, opts),
        ...(space && { space }),
        ...(step && { surface: step }),
        ...(opts.weight !== undefined && { weight: opts.weight }),
        ...(opts.dur !== undefined && { dur: opts.dur }),
      };
    });
    const recorded = (scene.recordings ?? []).map(([t, file, opts]) => {
      if (!STEMS.includes(opts.stem) || opts.stem === "music") throw new Error(`${name}: recording "${file}" needs a stem other than music (${STEMS.join(", ")})`);
      const heard = cue(t, opts.sound ?? file, opts);
      // Clips are printed left, centre and right of the room they were made in.
      const print = opts.sided ? (heard.pan < -0.08 ? "-l" : heard.pan > 0.08 ? "-r" : "") : "";
      return { ...heard, file: print ? file.replace(/(\.\w+)$/, `${print}$1`) : file, dur: opts.bed ? entry.frames / fps : opts.dur, ...(opts.bed && { bed: true }), ...(opts.from && { from: opts.from }), ...(opts.layered && { layered: true }), fadeIn: opts.fadeIn ?? 0.002, fadeOut: opts.fadeOut ?? 0.01 };
    });
    return [...synthesised, ...recorded];
  });
}

function decode(file, channels, filter) {
  const r = spawnSync(tools().ffmpeg, ["-v", "error", "-i", file, ...(filter ? ["-af", filter] : []), "-f", "f32le", "-ac", String(channels), "-ar", String(RATE), "-"], { maxBuffer: 2 ** 29, windowsHide: true });
  if (r.status !== 0) throw new Error(`cannot decode ${file}: ${r.stderr}`);
  const all = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length >> 2);
  return Array.from({ length: channels }, (_, c) => Float32Array.from({ length: all.length / channels }, (_, i) => all[i * channels + c]));
}

/**
 * Recorded or licensed audio that replaces synthesis: `voices/<id>.wav` or `sfx/<id>.wav`,
 * with extra takes as `<id>.2.wav`, `<id>.3.wav`; `music/<file>` for music cues and
 * `recordings/<file>` for a scene's `recordings`. Every
 * file needs an entry in `licenses.json`: { "voices/<id>.wav": { "source", "license" } }.
 */
export function soundLibrary(dir = join(ROOT, "src", "assets", "audio")) {
  const manifest = join(dir, "licenses.json");
  const licences = existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")) : {};
  const licensed = (path) => {
    if (!licences[path]?.source || !licences[path]?.license) throw new Error(`${path}: add its source and license to ${manifest}`);
    return join(dir, path);
  };
  const takes = new Map(), cache = new Map();
  for (const folder of ["voices", "sfx"]) {
    if (!existsSync(join(dir, folder))) continue;
    for (const file of readdirSync(join(dir, folder)).sort()) {
      const id = file.match(/^(\w+?)(\.\d+)?\.(wav|flac|ogg|mp3)$/)?.[1];
      if (id) takes.set(id, [...(takes.get(id) ?? []), `${folder}/${file}`]);
    }
  }
  const load = (path, channels, peak) => {
    if (!cache.has(path)) {
      const data = decode(licensed(path), channels);
      let max = 0;
      for (const side of data) for (const v of side) max = Math.max(max, Math.abs(v));
      if (max) for (const side of data) for (let i = 0; i < side.length; i++) side[i] *= peak / max;
      cache.set(path, data);
    }
    return cache.get(path);
  };
  return {
    // The files that may be heard for sound `id`; none when it is synthesised.
    files: (id) => (takes.get(id) ?? []).map((path) => join(dir, path)),
    // Take `n` of sound `id`, or null when it is synthesised.
    take: (id, n) => (takes.has(id) ? load(takes.get(id)[n % takes.get(id).length], 1, 0.5)[0] : null),
    music: (file) => load(`music/${file}`, 2, 0.5),
    recording: (file) => load(`recordings/${file}`, 2, 0.5),
  };
}

/** Every audio file the mix of an episode reads, in a fixed order: what its sound depends on besides code. */
export function soundSources(episode, fps, { dir = join(ROOT, "src", "assets", "audio"), library = soundLibrary(dir) } = {}) {
  const files = new Set((episode.narration ?? []).map((n) => n.file));
  for (const cue of cueSheet(episode, fps)) { if (cue.file) files.add(join(dir, "recordings", cue.file)); else for (const file of library.files?.(cue.sound) ?? []) files.add(file); }
  for (const { scene } of episode.scenes) for (const [, mood] of scene.music ?? []) if (mood.includes(".")) files.add(join(dir, "music", mood));
  return [...files].sort();
}

// Small pitch changes so a voice never repeats the identical take twice in a row.
const TAKES = [1, 1.03, 0.975, 1.015, 0.96];

const stereo = (length) => [new Float32Array(length), new Float32Array(length)];

function addPanned(target, samples, offset, gain, pan) {
  mixInto(target[0], samples, offset, gain * Math.min(1, 1 - pan));
  mixInto(target[1], samples, offset, gain * Math.min(1, 1 + pan));
}

// Fade the first `a` and last `b` samples of a stereo pair in place.
function fade([left, right], a, b) {
  for (let i = 0; i < left.length; i++) {
    const g = Math.min(1, a ? i / a : 1, b ? (left.length - i) / b : 1);
    left[i] *= g;
    right[i] *= g;
  }
}

// Voices never shout over one another: one that starts while another is still sounding
// steps back.
function playCues(stems, episode, fps, library, only) {
  const natural = episode.mix === "natural";
  const used = new Map();
  let speaking = 0;
  for (const cue of cueSheet(episode, fps).filter((c) => !c.file && only(c)).sort((a, b) => a.sample - b.sample)) {
    if (!SFX[cue.sound]) throw new Error(`${cue.scene}: unknown sound "${cue.sound}"`);
    const n = used.get(cue.sound) ?? 0;
    used.set(cue.sound, n + 1);
    const recorded = library.take(cue.sound, n);
    const rate = cue.rate ?? (VOICE.test(cue.sound) && !recorded ? TAKES[n % TAKES.length] : 1);
    const samples = resample(recorded ?? SFX[cue.sound](cue), rate);
    let { gain } = cue;
    if (natural && VOICE.test(cue.sound)) {
      gain *= cue.sample < speaking ? 0.3 : 0.55;
      speaking = Math.max(speaking, cue.sample + samples.length * 0.8);
    }
    addPanned(stems[cue.stem], cue.near < 0.9 ? distant(samples, cue.near) : samples, cue.sample, gain, cue.pan);
  }
}

// Air takes the high notes first: a copy of `samples` as heard from farther away.
function distant(samples, near) {
  const out = new Float32Array(samples.length), k = Math.max(0.18, near ** 1.6);
  let low = 0;
  for (let i = 0; i < out.length; i++) out[i] = low += (samples[i] - low) * k;
  return out;
}

// `length` samples of a clip from `from`, repeated with a crossfade when it is too short.
function looped(side, from, length) {
  const out = new Float32Array(length), blend = Math.min(Math.round(RATE * 0.4), side.length >> 2), turn = side.length - blend;
  for (let i = 0; i < length; i++) {
    const n = i + from, k = n % turn, lap = n >= turn;
    out[i] = side[k];
    if (lap && k < blend) { const p = (k / blend) * (Math.PI / 2); out[i] = side[k] * Math.sin(p) + side[turn + k] * Math.cos(p); }
  }
  return out;
}

// Recordings already carry the room they were made in, so they are laid after the reflections.
// A room recording crosses over into the next scene's.
function layRecordings(stems, episode, fps, library, only) {
  const total = stems.foley[0].length, half = Math.round(RATE * 0.1);
  for (const cue of cueSheet(episode, fps).filter((c) => c.file && only(c))) {
    let sides = library.recording(cue.file);
    let { sample } = cue, length = Math.round(cue.dur * RATE), fades = [cue.fadeIn * RATE, cue.fadeOut * RATE];
    if (cue.bed) {
      const before = sample > 0 ? half : 0, after = sample + length < total ? half : 0;
      sample -= before;
      length += before + after;
      sides = sides.map((side) => looped(side, 0, length));
      sides.forEach((side) => { for (let i = 0; i < 2 * half; i++) { const g = Math.sin((i / (2 * half)) * (Math.PI / 2)); if (before) side[i] *= g; if (after) side[length - 1 - i] *= g; } });
      fades = [before ? 0 : RATE * 0.02, after ? 0 : RATE * 0.02];
    } else {
      const from = Math.round((cue.from ?? 0) * RATE), rate = cue.rate ?? 1;
      sides = sides.map((side) => resample(side.subarray(from), rate).slice(0, length));
    }
    if (cue.near < 0.9) sides = sides.map((side) => distant(side, cue.near));
    fade(sides, Math.round(fades[0]), Math.round(fades[1]));
    sides.forEach((side, c) => mixInto(stems[cue.stem][c], side, sample, cue.gain));
  }
}

// Each scene's voices, foley and effects ring in that scene's space.
function reverberate(stems, episode, fps) {
  for (const { scene, start, frames } of episode.scenes) {
    const from = Math.round((start / fps) * RATE), to = Math.round(((start + frames) / fps) * RATE);
    const at = (scene.duration ?? frames / fps) / 2;
    const space = scene.ambience ?? scene.spaceAt?.(at);
    if (!space) continue;
    for (const name of ["vocal", "foley", "sfx"]) {
      const dry = stems[name].map((side) => side.slice(from, to));
      if (!dry.some((side) => side.some((v) => v !== 0))) continue;
      reflections(space, dry).forEach((wet, c) => mixInto(stems[name][c], wet, from));
    }
  }
}

// Ambience crosses over between scenes instead of cutting.
function layAmbience(stem, episode, fps) {
  const overlap = Math.round(RATE * 0.4), total = stem[0].length;
  episode.scenes.forEach(({ scene, start, frames }, index) => {
    if (!scene.ambience) return;
    const from = Math.max(0, Math.round((start / fps) * RATE) - overlap / 2);
    const to = Math.min(total, Math.round(((start + frames) / fps) * RATE) + overlap / 2);
    const bed = ambience(scene.ambience, to - from, index + 1);
    fade(bed, from ? overlap : RATE * 0.2, to < total ? overlap : RATE * 0.8);
    bed.forEach((side, c) => mixInto(stem[c], side, from));
  });
}

/**
 * Scene cues are `[seconds, mood or file, bpm, { to, gain, fadeIn, fadeOut, duck }]`; one
 * plays until `to`, the next cue or the end of the scene, so `to` leaves a silence before
 * a punchline. `episode.music` as an object scores the whole film; `false` mutes all music.
 */
function layMusic(stem, episode, fps, library) {
  const unducked = stereo(stem[0].length);
  if (episode.music === false) return unducked;
  const total = stem[0].length;
  if (episode.music) addPanned(stem, music(total, episode.music), 0, 1, 0);
  // Under the voices and effects by about 10 LU; ducking takes it lower while someone speaks.
  const level = episode.mix === "natural" ? 0.17 : 0.13;
  // One tune under a whole narrated film: `score` is { mood, bpm, gain }.
  if (episode.score) {
    const tune = widened(moodMusic(episode.score.mood, episode.score.bpm, total, 1));
    fade(tune, RATE, Math.round(RATE * 1.5));
    tune.forEach((side, c) => mixInto(stem[c], side, 0, level * (episode.score.gain ?? 1)));
  }
  for (const { scene, start, frames } of episode.scenes) {
    const from = Math.round((start / fps) * RATE), end = Math.min(total, from + Math.round((frames / fps) * RATE));
    const cues = scene.music ?? [];
    cues.forEach(([at, mood, bpm, opts = {}], i) => {
      const a = from + Math.round(at * RATE);
      const until = opts.to ?? cues[i + 1]?.[0];
      const b = until === undefined ? end : Math.min(end, from + Math.round(until * RATE));
      if (b <= a) return;
      let segment, gain = opts.gain ?? 1;
      if (MOODS.includes(mood) || !mood.includes(".")) {
        const mono = moodMusic(mood, bpm, b - a, i + 1);
        segment = episode.render ? widened(mono) : [mono, Float32Array.from(mono)];
        gain *= level;
      } else segment = library.music(mood).map((side) => Float32Array.from({ length: b - a }, (_, n) => side[n % side.length]));
      fade(segment, Math.round((opts.fadeIn ?? 0.08) * RATE), Math.round((opts.fadeOut ?? 0.08) * RATE));
      const target = opts.duck === false ? unducked : stem;
      segment.forEach((side, c) => mixInto(target[c], side, a, gain));
    });
  }
  return unducked;
}

// A mono tune spread over both sides: a late copy is added on the left and taken away on the
// right, so played on one loudspeaker it is exactly the tune again.
export function widened(mono, amount = 0.38) {
  const late = Math.round(0.013 * RATE), left = Float32Array.from(mono), right = Float32Array.from(mono);
  for (let i = late; i < mono.length; i++) { left[i] += amount * mono[i - late]; right[i] -= amount * mono[i - late]; }
  return [left, right];
}

// `stem` steps back smoothly by up to `depth` while the `keys` are busy, then returns.
function duck(stem, keys, depth) {
  const attack = Math.exp(-1 / (RATE * 0.02)), release = Math.exp(-1 / (RATE * 0.35));
  let busy = 0;
  for (let i = 0; i < stem[0].length; i++) {
    let now = 0;
    for (const [left, right] of keys) now += Math.abs(left[i]) + Math.abs(right[i]);
    busy = now > busy ? now + (busy - now) * attack : now + (busy - now) * release;
    const gain = 1 - depth * Math.min(1, busy * 5);
    stem[0][i] *= gain;
    stem[1][i] *= gain;
  }
}

// Episode-level controls per stem: `gain` (a number, or [[film seconds, gain]] automation),
// `pan` (-1..1), `mute`, `solo`.
function control(stems, settings = {}) {
  const unknown = Object.keys(settings).filter((k) => !STEMS.includes(k));
  if (unknown.length) throw new Error(`unknown stem "${unknown}" (${STEMS.join(", ")})`);
  const solo = STEMS.some((name) => settings[name]?.solo);
  for (const name of STEMS) {
    const { gain = 1, pan = 0, mute = false, solo: own = false } = settings[name] ?? {};
    const silent = mute || (solo && !own);
    if (!silent && gain === 1 && pan === 0) continue;
    const at = Array.isArray(gain) ? (t) => kf(t, gain) : () => gain;
    let value = 0;
    stems[name].forEach((side, c) => {
      const balance = silent ? 0 : Math.min(1, c ? 1 + pan : 1 - pan);
      for (let i = 0; i < side.length; i++) {
        // Automation is read every 10 ms, fine enough to be smooth.
        if (i % 480 === 0) value = at(i / RATE);
        side[i] *= value * balance;
      }
    });
  }
}

/**
 * The narrator: `episode.narration` is [{ file, sample, gain }], clips at absolute samples. The same
 * signal goes to both sides. `episode.voice.filter` (FFmpeg) evens the level; it never changes length.
 */
function layNarration(stem, episode) {
  const filter = episode.voice?.filter;
  for (const { file, sample, gain = 1 } of episode.narration ?? []) {
    const [mono] = decode(file, 1, filter);
    if (sample < 0 || sample + mono.length > stem[0].length + 64) throw new Error(`lời thuyết minh ${file} không nằm trọn trong phim`);
    stem.forEach((side) => mixInto(side, mono, sample, gain));
  }
}

/** Only the cues `only` accepts, dry and unmixed, as one stereo track: what a check compares with. */
export function solo(episode, fps, only, { library = soundLibrary() } = {}) {
  const total = Math.round((episode.frames / fps) * RATE), stems = Object.fromEntries(STEMS.map((name) => [name, stereo(total)])), out = stereo(total);
  playCues(stems, episode, fps, library, only);
  layRecordings(stems, episode, fps, library, only);
  control(stems, episode.stems);
  for (const name of STEMS) stems[name].forEach((side, c) => mixInto(out[c], side, 0));
  return out;
}

/** The stereo master `[left, right]`, with `.stems` holding the parts that add up to it. */
export function mix(episode, fps, { library = soundLibrary() } = {}) {
  const total = Math.round((episode.frames / fps) * RATE);
  const stems = Object.fromEntries(STEMS.map((name) => [name, stereo(total)]));
  const every = () => true;
  playCues(stems, episode, fps, library, every);
  reverberate(stems, episode, fps);
  layRecordings(stems, episode, fps, library, every);
  layAmbience(stems.ambience, episode, fps);
  const unducked = layMusic(stems.music, episode, fps, library);
  if (episode.narration?.length) {
    layNarration(stems.narration, episode);
    // Whoever explains comes first; the rest swells back gently while they breathe.
    for (const [name, depth] of [["music", 0.62], ["ambience", 0.5], ["sfx", 0.4], ["foley", 0.4], ["vocal", 0.5]]) duck(stems[name], [stems.narration], depth);
  }
  duck(stems.ambience, [stems.vocal], 0.3);
  duck(stems.music, [stems.vocal], 0.45);
  duck(stems.music, [stems.sfx, stems.foley], 0.2);
  unducked.forEach((side, c) => mixInto(stems.music[c], side, 0));
  if (episode.music) fade(stems.music, RATE * 0.2, RATE * 0.8);
  control(stems, episode.stems);
  const master = stereo(total);
  for (const name of STEMS) stems[name].forEach((side, c) => mixInto(master[c], side, 0));
  master.stems = stems;
  return master;
}

export function writeWav(file, [left, right]) {
  const data = Buffer.alloc(44 + left.length * 4);
  data.write("RIFF", 0); data.writeUInt32LE(36 + left.length * 4, 4); data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34);
  data.write("data", 36); data.writeUInt32LE(left.length * 4, 40);
  // Soft clip so overlapping cues never wrap or hard-clip.
  const pcm = (x) => Math.round((Math.abs(x) < 0.8 ? x : Math.sign(x) * (0.8 + 0.19 * Math.tanh((Math.abs(x) - 0.8) / 0.19))) * 32767);
  for (let i = 0; i < left.length; i++) {
    data.writeInt16LE(pcm(left[i]), 44 + i * 4);
    data.writeInt16LE(pcm(right[i]), 46 + i * 4);
  }
  writeFileSync(file, data);
}
