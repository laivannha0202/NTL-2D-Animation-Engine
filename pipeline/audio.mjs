// Procedural sound effects and music. Everything is synthesised here, so there are no
// third-party samples or licences to track.
import { writeFileSync } from "node:fs";
import { RATE, noiseSource, sweep, mixInto, sequence, decay, bell, lowpassNoise, WORLD_SFX, moodMusic, ambienceBed } from "./sounds.mjs";
import { FOLEY, naturalMix, garden } from "./foley.mjs";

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

// Every cue with its absolute sample position, derived from the same scene timeline as the picture.
export function cueSheet(episode, fps) {
  return episode.scenes.flatMap(({ name, scene, start }) =>
    (scene.sfx ?? []).map(([t, sound, opts = {}]) => ({
      scene: name,
      sound,
      time: start / fps + t,
      sample: Math.round((start / fps + t) * RATE),
      gain: opts.gain ?? 1,
      rate: opts.rate ?? 1,
      pan: opts.pan ?? 0,
      ...(opts.dur !== undefined && { dur: opts.dur }),
    })),
  );
}

// Scenes may carry their own score ([[seconds, mood, bpm]]) and ambience bed.
function scoreAndAmbience(bed, episode, fps, { level = 0.13, ambience = ambienceBed } = {}) {
  for (const { scene, start, frames } of episode.scenes) {
    const from = Math.round((start / fps) * RATE), end = Math.min(bed.length, from + Math.round((frames / fps) * RATE));
    const cues = scene.music ?? [];
    cues.forEach(([at, mood, bpm], i) => {
      const a = from + Math.round(at * RATE), b = i + 1 < cues.length ? from + Math.round(cues[i + 1][0] * RATE) : end;
      const segment = moodMusic(mood, bpm, b - a, i + 1);
      const fade = RATE * 0.08;
      for (let n = 0; n < segment.length; n++) segment[n] *= Math.min(1, n / fade, (segment.length - n) / fade);
      mixInto(bed, segment, a, level);
    });
    if (scene.ambience) mixInto(bed, ambience(scene.ambience, end - from), from, 1);
  }
}

// Music and ambience step back while a character is vocalising, then return.
const VOICE = /^(bruno|bibi|koko|mimi|toro|pipo|zipp)_|^stomach$/;
function duck(bed, cues) {
  const level = new Float32Array(bed.length).fill(1);
  const ramp = Math.round(RATE * 0.12), hold = Math.round(RATE * 0.55);
  for (const { sound, sample } of cues) {
    if (!VOICE.test(sound)) continue;
    for (let i = Math.max(0, sample - ramp); i < Math.min(bed.length, sample + hold + ramp); i++) {
      const edge = Math.min(1, (i - (sample - ramp)) / ramp, (sample + hold + ramp - i) / ramp);
      level[i] = Math.min(level[i], 1 - 0.55 * edge);
    }
  }
  for (let i = 0; i < bed.length; i++) bed[i] *= level[i];
}

// Voices never shout over one another: one that starts while another is still sounding
// steps back. The score sits low, outdoor scenes get open air and indoor ones stay quiet.
function mixNatural(episode, fps, total) {
  let speaking = 0;
  const cues = cueSheet(episode, fps).sort((a, b) => a.sample - b.sample).map((cue) => {
    if (!SFX[cue.sound]) throw new Error(`${cue.scene}: unknown sound "${cue.sound}"`);
    const samples = resample(SFX[cue.sound](cue), cue.rate);
    let { gain } = cue;
    if (VOICE.test(cue.sound)) {
      gain *= cue.sample < speaking ? 0.3 : 0.55;
      speaking = Math.max(speaking, cue.sample + samples.length * 0.8);
    }
    return { ...cue, gain, samples };
  });
  let bed;
  if (episode.scenes.some(({ scene }) => scene.music)) {
    bed = new Float32Array(total);
    scoreAndAmbience(bed, episode, fps, { level: 0.07, ambience: (kind, length) => (kind === "garden" ? garden(length) : new Float32Array(length)) });
  }
  return naturalMix(total, cues, bed);
}

export function mix(episode, fps) {
  const total = Math.round((episode.frames / fps) * RATE);
  if (episode.mix === "natural") return mixNatural(episode, fps, total);
  const bed = episode.music ? music(total, episode.music) : new Float32Array(total);
  scoreAndAmbience(bed, episode, fps);
  duck(bed, cueSheet(episode, fps));
  const left = Float32Array.from(bed), right = Float32Array.from(bed);
  for (const cue of cueSheet(episode, fps)) {
    if (!SFX[cue.sound]) throw new Error(`${cue.scene}: unknown sound "${cue.sound}"`);
    const s = resample(SFX[cue.sound](cue), cue.rate);
    mixInto(left, s, cue.sample, cue.gain * Math.min(1, 1 - cue.pan));
    mixInto(right, s, cue.sample, cue.gain * Math.min(1, 1 + cue.pan));
  }
  return [left, right];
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
