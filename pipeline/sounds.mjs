// Chestnut Valley voices, foley and music moods. All synthesised from code, so
// there is nothing to license. Every generator is deterministic.
export const RATE = 48000;
const TAU = Math.PI * 2;

export function noiseSource(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);
}

// fn(time, noise) -> sample, with 4 ms fades so nothing clicks.
export function tone(duration, fn, seed = 7) {
  const out = new Float32Array(Math.round(duration * RATE));
  const noise = noiseSource(seed);
  const fade = RATE * 0.004;
  for (let i = 0; i < out.length; i++) out[i] = fn(i / RATE, noise) * Math.min(1, i / fade, (out.length - i) / fade);
  return out;
}

// Oscillator with a time-varying frequency (phase accumulated so sweeps stay clean).
export function sweep(duration, freq, amp, shape = Math.sin) {
  let phase = 0;
  return tone(duration, (t) => ((phase += (TAU * freq(t)) / RATE), shape(phase) * amp(t)));
}

export function mixInto(target, source, offset, gain = 1) {
  const from = Math.max(0, -offset);
  for (let i = from; i < source.length && offset + i < target.length; i++) target[offset + i] += source[i] * gain;
}

export function sequence(duration, parts) {
  const out = new Float32Array(Math.round(duration * RATE));
  for (const [at, samples, gain = 1] of parts) mixInto(out, samples, Math.round(at * RATE), gain);
  return out;
}

export const decay = (k, a = 1) => (t) => a * Math.exp(-k * t);
export const bell = (f, dur, a) => sweep(dur, () => f, (t) => a * Math.exp((-5 * t) / dur) * Math.min(1, t * 400));
export const lowpassNoise = (duration, amp, cutoff, seed) => {
  let y = 0;
  return tone(duration, (t, n) => ((y += cutoff(t) * (n() - y)), y * amp(t)), seed);
};

const arch = (duration, a) => (t) => a * Math.sin(Math.PI * Math.min(1, t / duration));

function normalise(samples, peak) {
  let max = 0;
  for (const v of samples) max = Math.max(max, Math.abs(v));
  if (max) for (let i = 0; i < samples.length; i++) samples[i] *= peak / max;
  return samples;
}

// A toy vocal tract: a band-limited harmonic source through moving resonances (vowels),
// with vibrato, a little pitch jitter, breath and early room reflections.
function voice(duration, f0, formants, { amp = 0.5, breath = 0.02, seed = 3, tremolo = 0, vibrato = 0.014, attack = 0.035 } = {}) {
  const noise = noiseSource(seed);
  const filters = formants.map(([f, bw, g = 1]) => ({ f: typeof f === "function" ? f : () => f, r: Math.exp((-Math.PI * bw) / RATE), g, y1: 0, y2: 0 }));
  let phase = 0, drift = 0;
  const dry = tone(duration, (t) => {
    drift += 0.002 * (noise() - drift);
    const hz = f0(t) * (1 + vibrato * Math.sin(TAU * 5.6 * t) * Math.min(1, t * 6) + drift * 0.4);
    phase = (phase + (TAU * hz) / RATE) % TAU;
    let source = noise() * breath;
    const harmonics = Math.min(28, Math.floor(5200 / hz));
    for (let k = 1; k <= harmonics; k++) source += Math.sin(phase * k) / k ** 1.1;
    let out = 0;
    for (const v of filters) {
      const y = (1 - v.r) * v.g * source + 2 * v.r * Math.cos((TAU * v.f(t)) / RATE) * v.y1 - v.r * v.r * v.y2;
      v.y2 = v.y1; v.y1 = y; out += y;
    }
    const env = Math.min(1, t / attack, (duration - t) / 0.07);
    return out * env * (1 - tremolo * (0.5 + 0.5 * Math.sin(TAU * 26 * t)));
  });
  normalise(dry, amp);
  return sequence(duration + 0.08, [[0, dry], [0.019, dry, 0.16], [0.037, dry, 0.09], [0.061, dry, 0.05]]);
}

// Vowel targets [F1, F2]; `glide` moves between two of them.
const VOWEL = { ah: [760, 1180], oh: [480, 860], oo: [330, 820], ee: [320, 2300], eh: [560, 1800], mm: [260, 900] };
const glide = (from, to, duration, { bw = 90, brightness = 0.45, scale = 1 } = {}) => {
  const lerp = (i) => (t) => (VOWEL[from][i] + (VOWEL[to][i] - VOWEL[from][i]) * Math.min(1, t / duration)) * scale;
  return [[lerp(0), bw, 1], [lerp(1), bw * 1.8, brightness], [2900 * scale, 320, brightness * 0.35]];
};

const bend = (from, mid, to, duration) => (t) => (t < duration / 2 ? from + (mid - from) * (t / duration) * 2 : mid + (to - mid) * (t / duration - 0.5) * 2);
const pips = (count, gap, make) => sequence(count * gap + 0.25, Array.from({ length: count }, (_, i) => [i * gap, make(i)]));

export const WORLD_SFX = {
  // BRUNO: low, round and warm.
  bruno_yum: () => voice(0.85, bend(112, 158, 104, 0.85), glide("mm", "ah", 0.7), { amp: 0.6 }),
  bruno_hmm: () => sequence(0.85, [[0, voice(0.28, () => 112, glide("mm", "mm", 0.28), { amp: 0.55 })], [0.4, voice(0.34, bend(118, 140, 172, 0.34), glide("mm", "eh", 0.34), { amp: 0.55 })]]),
  bruno_gasp: () => voice(0.42, bend(130, 230, 262, 0.42), glide("oh", "ah", 0.3), { amp: 0.6, breath: 0.09, attack: 0.01 }),
  bruno_oh: () => voice(0.6, bend(205, 150, 108, 0.6), glide("oh", "oo", 0.55), { amp: 0.6 }),
  bruno_grr: () => voice(0.75, bend(88, 102, 92, 0.75), glide("eh", "mm", 0.7, { scale: 0.85 }), { amp: 0.48, tremolo: 0.7 }),
  // One whole snore: a rattling breath in, then a soft puff out.
  bruno_snore: () => sequence(2.1, [[0, voice(0.95, bend(66, 84, 74, 0.95), glide("eh", "oh", 0.9, { scale: 0.72 }), { amp: 0.55, breath: 0.3, tremolo: 0.75, vibrato: 0, attack: 0.3 })], [1.1, voice(0.85, bend(150, 132, 104, 0.85), glide("oo", "mm", 0.8, { scale: 0.9 }), { amp: 0.26, breath: 0.35, attack: 0.25 })]]),
  bruno_cheer: () => sequence(0.9, [[0, voice(0.22, bend(150, 200, 190, 0.22), glide("eh", "ee", 0.2), { amp: 0.5 })], [0.26, voice(0.55, bend(190, 260, 215, 0.55), glide("ah", "ah", 0.5), { amp: 0.6 })]]),
  stomach: () => sequence(1.2, [[0, voice(0.52, (t) => 64 + 28 * Math.sin(t * 31), glide("oo", "oh", 0.5, { scale: 0.62 }), { amp: 0.65, tremolo: 0.6, vibrato: 0 })], [0.58, voice(0.48, (t) => 92 - 50 * t + 20 * Math.sin(t * 43), glide("oh", "oo", 0.45, { scale: 0.75 }), { amp: 0.55, tremolo: 0.5, seed: 9 })]]),
  // BIBI: small, quick, mischievous.
  bibi_giggle: () => pips(6, 0.105, (i) => voice(0.085, (t) => 640 + (i % 2 ? 90 : 0) + i * 22 + 800 * t, glide("ee", "eh", 0.08, { scale: 1.25 }), { amp: 0.42, attack: 0.008 })),
  bibi_laugh: () => sequence(1.5, [0, 0.16, 0.32, 0.56, 0.7, 0.84, 0.98].map((at, i) => [at, voice(i === 3 ? 0.2 : 0.11, bend(760 - i * 34, 700 - i * 34, 560 - i * 30, 0.11), glide("ee", "ee", 0.1, { scale: 1.2 }), { amp: 0.45, breath: 0.06, attack: 0.008 })])),
  bibi_chirp: () => sequence(0.34, [[0, sweep(0.1, (t) => 1700 + 6000 * t, arch(0.1, 0.3))], [0.14, sweep(0.14, (t) => 2500 - 3800 * t, arch(0.14, 0.3))]]),
  bibi_gasp: () => voice(0.32, bend(520, 900, 980, 0.32), glide("eh", "ee", 0.25, { scale: 1.25 }), { amp: 0.45, breath: 0.1, attack: 0.008 }),
  // KOKO: nasal duck.
  koko_quack: () => sequence(0.6, [0, 0.25].map((at, i) => [at, voice(0.2, bend(310 - i * 24, 265, 190, 0.2), [[1150, 130, 1], [2100, 220, 0.85], [3100, 300, 0.3]], { amp: 0.52, breath: 0.06, vibrato: 0, attack: 0.008 })])),
  koko_angry: () => sequence(1.0, [0, 0.16, 0.32, 0.5].map((at, i) => [at, voice(i === 3 ? 0.36 : 0.13, bend(340 + i * 22, 330 + i * 16, 210, i === 3 ? 0.36 : 0.13), [[1250, 130, 1], [2300, 220, 0.9]], { amp: 0.55, breath: 0.08, tremolo: i === 3 ? 0.55 : 0, attack: 0.006 })])),
  koko_grumble: () => voice(0.85, (t) => 186 + 28 * Math.sin(t * 28), [[900, 150, 1], [1900, 260, 0.55]], { amp: 0.45, tremolo: 0.55 }),
  koko_gasp: () => voice(0.36, bend(240, 420, 470, 0.36), [[1100, 140, 1], [2200, 240, 0.7]], { amp: 0.5, breath: 0.1, attack: 0.008 }),
  // MIMI: soft and cheerful.
  mimi_ooh: () => voice(0.65, bend(430, 575, 505, 0.65), glide("oh", "oo", 0.5, { scale: 1.15 }), { amp: 0.42 }),
  mimi_cheer: () => sequence(0.75, [[0, voice(0.18, bend(520, 640, 660, 0.18), glide("eh", "ee", 0.16, { scale: 1.15 }), { amp: 0.4 })], [0.22, voice(0.42, bend(660, 800, 700, 0.42), glide("ah", "ee", 0.4, { scale: 1.15 }), { amp: 0.45 })]]),
  // TORO: slow and deep.
  toro_hum: () => voice(0.95, bend(146, 126, 118, 0.95), glide("mm", "oh", 0.9), { amp: 0.5, attack: 0.1 }),
  toro_yawn: () => voice(1.6, bend(130, 215, 95, 1.6), glide("oh", "ah", 0.8, { scale: 0.92 }), { amp: 0.5, breath: 0.07, attack: 0.25 }),
  // PIPO: whistles, and imitations of what it just heard.
  pipo_tweet: () => pips(3, 0.13, (i) => sweep(0.09, (t) => 2900 + i * 260 + 9000 * t * (i % 2 ? -1 : 1), arch(0.09, 0.28))),
  pipo_sing: () => sequence(0.9, [2637, 3136, 2794, 3520, 3136].map((f, i) => [i * 0.14, sweep(0.11, (t) => f * (1 + 0.04 * Math.sin(TAU * 34 * t)), arch(0.11, 0.26))])),
  pipo_mimic: () => sequence(0.7, [[0, sweep(0.14, () => 1760, arch(0.14, 0.25))], [0.18, sweep(0.16, () => 2640, arch(0.16, 0.25))], [0.42, sweep(0.18, (t) => 1400 + 5200 * t, arch(0.18, 0.22))]]),
  // ZIPP: friendly electronics.
  zipp_beep: () => sequence(0.3, [[0, sweep(0.11, () => 880, arch(0.11, 0.26), (p) => Math.sin(p) + 0.25 * Math.sin(3 * p))], [0.14, sweep(0.13, () => 1320, arch(0.13, 0.26), (p) => Math.sin(p) + 0.25 * Math.sin(3 * p))]]),
  zipp_boop: () => sweep(0.24, (t) => 540 - 760 * t, arch(0.24, 0.3), (p) => Math.sin(p) + 0.3 * Math.sin(3 * p)),
  zipp_scan: () => sweep(1.1, (t) => 700 + 500 * Math.sin(TAU * 2.2 * t), arch(1.1, 0.2)),
  zipp_done: () => sequence(0.7, [784, 988, 1319].map((f, i) => [i * 0.11, bell(f, 0.45, 0.3)])),
  zipp_alert: () => sequence(0.7, [0, 1, 2].map((i) => [i * 0.2, sweep(0.13, (t) => 990 + 2200 * t, arch(0.13, 0.26), (p) => Math.sin(p) + 0.3 * Math.sin(3 * p))])),

  // Foley and cartoon effects.
  step_soft: () => sequence(0.12, [[0, sweep(0.1, (t) => 110 - 400 * t, decay(40, 0.35))], [0, lowpassNoise(0.05, decay(80, 0.4), () => 0.08, 4)]]),
  click: () => sequence(0.18, [[0, lowpassNoise(0.02, decay(200, 1.2), () => 0.8, 15)], [0.005, bell(1900, 0.07, 0.3)], [0.09, lowpassNoise(0.02, decay(200, 0.7), () => 0.8, 16)]]),
  motor: ({ dur = 1 } = {}) => {
    const env = (t) => Math.min(1, t * 14, (dur - t) * 9) * (0.85 + 0.15 * Math.sin(TAU * 31 * t));
    const whirr = sweep(dur, (t) => 150 + 70 * Math.min(1, t * 4) + 6 * Math.sin(TAU * 13 * t), (t) => 0.13 * env(t), (p) => Math.sin(p) + 0.35 * Math.sin(p * 3) + 0.15 * Math.sin(p * 5.02));
    mixInto(whirr, lowpassNoise(dur, (t) => 0.22 * env(t), () => 0.045, 17), 0);
    return whirr;
  },
  blink: () => sweep(0.09, (t) => 900 + 5200 * t, decay(40, 0.3)),
  rub: () => sequence(0.8, [0, 1, 2, 3].map((i) => [i * 0.18, lowpassNoise(0.14, arch(0.14, 0.45), (t) => 0.03 + 0.4 * t, 50 + i)])),
  clink: () => sequence(0.5, [[0, bell(2350, 0.35, 0.3)], [0, bell(3140, 0.2, 0.18)], [0.07, bell(2350, 0.2, 0.12)]]),
  squeak: () => sequence(0.6, [0, 0.2].map((at) => [at, sweep(0.16, (t) => 900 + 2600 * t * (1 - t / 0.16) * 4, arch(0.16, 0.25))])),
  land: () => sequence(0.6, [[0, sweep(0.3, (t) => 70 + 120 * Math.exp(-20 * t), decay(12, 0.8))], [0, lowpassNoise(0.25, decay(18, 1.1), () => 0.1, 19)], [0.03, sweep(0.2, (t) => 260 + 900 * t, decay(16, 0.3))]]),
  skid: () => lowpassNoise(0.6, (t) => 0.9 * Math.exp(-3 * t) * (0.7 + 0.3 * Math.sin(TAU * 45 * t)), (t) => 0.5 - 0.6 * t, 23),
  splash: () => sequence(0.8, [[0, lowpassNoise(0.5, decay(8, 1.4), (t) => 0.6 - t, 27)], ...[0.12, 0.2, 0.31, 0.42].map((at, i) => [at, sweep(0.07, (t) => 700 + i * 160 + 5000 * t, decay(45, 0.25))])]),
  leaves: () => lowpassNoise(1.0, (t) => 0.7 * Math.exp(-2.5 * t) * Math.abs(Math.sin(TAU * 9 * t)), () => 0.55, 29),
  mechanical: () => sequence(0.7, [0, 1, 2, 3, 4, 5].map((i) => [i * 0.1, sweep(0.05, () => 320 + (i % 2) * 140, decay(50, 0.35), (p) => Math.tanh(4 * Math.sin(p)))])),
  oven_ding: () => sequence(1.6, [[0, bell(1568, 1.5, 0.35)], [0, bell(2350, 0.9, 0.15)]]),
  success: () => sequence(1.6, [523, 659, 784, 1047].map((f, i) => [i * 0.13, bell(f, 1.0, 0.28)])),
};

// ---- music: an original theme and seeded accompaniment -------------------------------

const note = (semitones) => 261.63 * 2 ** (semitones / 12);
const LOOP = [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12], [2, 5, 9], [7, 11, 14]];
// The series theme, written for this show: eight bars of [beat, semitone, beats].
const THEME = [
  [[0, 7, 1], [1, 9, 0.5], [1.5, 7, 0.5], [2, 4, 1], [3, 7, 1]],
  [[0, 9, 1.5], [1.5, 12, 0.5], [2, 9, 2]],
  [[0, 7, 1], [1, 4, 0.5], [1.5, 2, 0.5], [2, 0, 1], [3, 4, 1]],
  [[0, 2, 1.5], [1.5, 4, 0.5], [2, 7, 2]],
  [[0, 12, 1], [1, 11, 0.5], [1.5, 9, 0.5], [2, 7, 1], [3, 4, 1]],
  [[0, 5, 1], [1, 9, 1], [2, 12, 1.5]],
  [[0, 9, 0.5], [0.5, 7, 0.5], [1, 5, 0.5], [1.5, 4, 0.5], [2, 2, 1], [3, 5, 1]],
  [[0, 7, 1], [1, 2, 1], [2, 0, 2]],
];
const pizz = (f, a) => sweep(0.24, () => f, (t) => a * Math.exp(-17 * t) * Math.min(1, t * 700), (p) => Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p));
const xylo = (f, a) => sweep(0.35, () => f, (t) => a * Math.exp(-13 * t) * Math.min(1, t * 900), (p) => Math.sin(p) + 0.28 * Math.sin(3.99 * p));
const clarinet = (f, dur, a) => sweep(dur, (t) => f * (1 + 0.004 * Math.sin(TAU * 5 * t)), (t) => a * Math.min(1, t / 0.05, (dur - t) / 0.09), (p) => Math.sin(p) + 0.3 * Math.sin(3 * p) + 0.1 * Math.sin(5 * p));
const block = (a) => bell(1100, 0.06, a);
const shaker = (a, seed) => lowpassNoise(0.05, decay(70, a), () => 0.7, seed);
const kick = (a) => sweep(0.16, (t) => 50 + 90 * Math.exp(-30 * t), decay(20, a));

export const MOODS = ["morning", "sneaky", "chase", "party", "suspense", "warm", "oops"];

// `length` samples of music in one mood.
export function moodMusic(mood, bpm, length, seed = 1) {
  if (!MOODS.includes(mood)) throw new Error(`unknown music mood "${mood}"`);
  const out = new Float32Array(length);
  const beat = 60 / bpm;
  const noise = noiseSource(seed * 977 + MOODS.indexOf(mood));
  const at = (beats) => Math.round(beats * beat * RATE);
  const pick = (chord) => chord[Math.floor(((noise() + 1) / 2) * chord.length) % chord.length];
  for (let bar = 0; at(bar * 4) < length; bar++) {
    const chord = LOOP[bar % LOOP.length], base = at(bar * 4), put = (b, s, g = 1) => mixInto(out, s, base + at(b), g);
    const tune = THEME[bar % THEME.length];
    if (mood === "morning") {
      put(0, pizz(note(chord[0] - 12), 0.7)); put(2, pizz(note(chord[2] - 12), 0.55));
      for (const [b, n, len] of tune) put(b, clarinet(note(n), len * beat * 0.92, 0.22));
      for (const b of [1.5, 3.5]) put(b, xylo(note(pick(chord) + 24), 0.1));
    } else if (mood === "sneaky") {
      // Tiptoe: staccato bass with a chromatic step, soft offbeat plucks, wood block.
      for (const [b, n] of [[0, chord[0]], [1, chord[1]], [2, chord[2]], [2.5, chord[2] + 1], [3, chord[2]]]) put(b, pizz(note(n - 12), b === 2.5 ? 0.4 : 0.75));
      for (const b of [0.5, 1.5]) for (const n of chord) put(b, pizz(note(n), 0.14));
      put(3, block(0.28)); put(3.5, block(0.16));
      if (bar % 2) for (const [b, n] of tune.slice(0, 3)) put(b, xylo(note(n + 12), 0.2));
    } else if (mood === "chase") {
      for (let i = 0; i < 8; i++) { put(i / 2, pizz(note((i % 2 ? chord[2] : chord[0]) - 12), i % 2 ? 0.4 : 0.65)); put(i / 2, shaker(i % 2 ? 0.34 : 0.16, 60 + i)); }
      // The theme at double speed, so the chase sounds like the same show.
      for (const half of [0, 2]) for (const [b, n, len] of THEME[(bar + half / 2) % THEME.length]) put(half + b / 2, xylo(note(n + 12), len > 1 ? 0.34 : 0.28));
      put(0, kick(0.5)); put(1, block(0.12)); put(2, kick(0.4)); put(3, block(0.12));
    } else if (mood === "party") {
      for (let b = 0; b < 4; b++) { put(b, pizz(note((b % 2 ? chord[2] : chord[0]) - 12), 0.65)); put(b + 0.5, shaker(0.2, 80 + b)); for (const n of chord) put(b + 0.5, pizz(note(n), 0.1)); }
      for (const [b, n, len] of tune) { put(b, xylo(note(n + 12), 0.28)); put(b, clarinet(note(n), len * beat * 0.9, 0.14)); }
      put(0, kick(0.35)); put(2, kick(0.3));
    } else if (mood === "warm") {
      // Slow broken chords under the theme at half speed: home, a hug, the end of the day.
      for (let i = 0; i < 8; i++) put(i / 2, xylo(note(chord[[0, 1, 2, 1][i % 4]] + (i > 3 ? 12 : 0)), 0.12));
      put(0, clarinet(note(chord[0] - 12), beat * 3.9, 0.16));
      const half = THEME[(bar >> 1) % THEME.length].filter(([b]) => (bar % 2 ? b >= 2 : b < 2));
      for (const [b, n, len] of half) put((b % 2) * 2, clarinet(note(n), len * 2 * beat * 0.94, 0.17));
    } else if (mood === "oops") {
      // A tuba that has given up: two steps down, a wrong note, a wood block shrug.
      for (const [b, n] of [[0, chord[2]], [1, chord[2] - 1], [2, chord[1] - 1]]) put(b, clarinet(note(n - 12), beat * 0.8, 0.26));
      put(3, pizz(note(chord[0] - 17), 0.7)); put(3.5, block(0.2));
      if (bar % 2) put(2.5, xylo(note(chord[0] + 13), 0.12));
    } else {
      // Suspense: held notes that climb, with a soft pulse.
      const rise = bar % 4;
      put(0, clarinet(note(chord[0] + rise), beat * 3.9, 0.13));
      put(0, clarinet(note(chord[1] + rise), beat * 3.9, 0.08));
      for (let b = 0; b < 4; b++) put(b, pizz(note(chord[0] - 12), 0.3 + 0.05 * rise));
      for (let i = 0; i < 4; i++) put(2 + i / 2, xylo(note(chord[i % 3] + 12 + rise), 0.08 + 0.03 * i));
    }
  }
  return out;
}
