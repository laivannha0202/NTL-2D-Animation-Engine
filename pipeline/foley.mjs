// Natural foley (`"mix": "natural"`): each sound is built from the parts a real one has
// (impact, body, texture), varies a little from take to take, and sits in one outdoor mix.
import { RATE, noiseSource, mixInto } from "./sounds.mjs";

const TAU = Math.PI * 2;
const buffer = (seconds) => new Float32Array(Math.round(seconds * RATE));

// State-variable filter: returns band-pass or low-pass output of `source(t, i)`.
function filtered(seconds, source, cutoff, { q = 1, mode = "band" } = {}) {
  const out = buffer(seconds);
  let low = 0, band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, f = 2 * Math.sin((Math.PI * Math.min(cutoff(t), RATE / 6)) / RATE);
    low += f * band;
    band += f * (source(t, i) - low - band / q);
    out[i] = mode === "low" ? low : band / q;
  }
  return out;
}

// Fast attack, exponential ring-out, and a 3 ms tail fade so nothing clicks.
function shaped(samples, envelope) {
  const fade = RATE * 0.003;
  for (let i = 0; i < samples.length; i++) samples[i] *= envelope(i / RATE) * Math.min(1, (samples.length - i) / fade);
  return samples;
}
const hit = (attack, decay) => (t) => Math.min(1, t / attack) * Math.exp(-t / decay);
const swell = (length) => (t) => Math.sin(Math.PI * Math.min(1, t / length)) ** 2;

function level(samples, peak) {
  let max = 0;
  for (const v of samples) max = Math.max(max, Math.abs(v));
  if (max) for (let i = 0; i < samples.length; i++) samples[i] *= peak / max;
  return samples;
}

function parts(seconds, list) {
  const out = buffer(seconds);
  for (const [at, samples, gain = 1] of list) mixInto(out, samples, Math.round(at * RATE), gain);
  return out;
}

// A resonance that rings after being struck.
const ping = (hz, decay, seconds = decay * 6) => shaped(Float32Array.from(buffer(seconds), (_, i) => Math.sin((TAU * hz * i) / RATE)), hit(0.0006, decay));

// Every take is a little different, but the same film always sounds the same.
const take = (cue = {}) => {
  const noise = noiseSource((cue.sample ?? 1) * 7 + 13);
  noise();
  return { noise, vary: (amount) => 1 + noise() * amount };
};

function footstep(cue, weight) {
  const { noise, vary } = take(cue);
  // The heel: a low, dull push into soft ground.
  const body = level(filtered(0.16, noise, () => 130 * vary(0.2), { mode: "low", q: 0.8 }), 0.85);
  shaped(body, hit(0.004, 0.028 * weight));
  const thump = shaped(Float32Array.from(buffer(0.14), (_, i) => Math.sin(TAU * (78 / weight) * (i / RATE) * (1 - i / RATE))), hit(0.003, 0.03));
  // Blades of grass giving way: short irregular grains.
  let grain = 0;
  const grass = filtered(0.13, (t, i) => {
    if (i % 90 === 0) grain = Math.abs(noise()) ** 2;
    return noise() * grain;
  }, () => 3400 * vary(0.15), { q: 0.9 });
  shaped(level(grass, 0.3), hit(0.012, 0.03));
  return parts(0.18, [[0, body, 0.55 * weight], [0, thump, 0.3 * weight], [0.006, grass, 0.55]]);
}

export const FOLEY = {
  n_step: (cue) => footstep(cue, 1.25),
  n_step_soft: (cue) => footstep(cue, 0.7),
  // A toy button: the plastic bottoms out, then springs back.
  n_click: (cue) => {
    const { noise, vary } = take(cue);
    const snapOf = (seed) => shaped(level(filtered(0.012, noise, () => 3800, { q: 1.4 }), seed), hit(0.0003, 0.0022));
    return parts(0.16, [
      [0, snapOf(0.7)], [0, ping(2150 * vary(0.03), 0.006), 0.45], [0, ping(640, 0.011), 0.35],
      [0.085, snapOf(0.3)], [0.085, ping(2700 * vary(0.03), 0.004), 0.18],
    ]);
  },
  // Spectacle frames tapping into place.
  n_tick: () => parts(0.06, [[0, ping(3200, 0.004), 0.25], [0.004, ping(4700, 0.003), 0.12]]),
  // Small electric toy motor: it spins up, whines through its gears, rolls and coasts down.
  n_motor: (cue) => {
    const { noise } = take(cue);
    const length = (cue?.dur ?? 0.4) + 0.16;
    const speed = (t) => Math.min(1, 0.35 + t / 0.09) * (t > length - 0.18 ? 1 - 0.55 * (t - length + 0.18) / 0.18 : 1);
    let phase = 0;
    const gears = filtered(length, (t) => {
      phase = (phase + (190 * speed(t)) / RATE) % 1;
      return (phase * 2 - 1) * (0.75 + 0.25 * Math.sin(TAU * phase * 7)) + noise() * 0.12;
    }, (t) => 700 + 900 * speed(t), { q: 1.6, mode: "low" });
    const wheels = level(filtered(length, noise, (t) => 260 * speed(t) + 60, { mode: "low" }), 0.5);
    const ramp = (t) => Math.min(1, t / 0.035, (length - t) / 0.12);
    return shaped(parts(length, [[0, level(gears, 0.3)], [0, wheels, 0.45]]), ramp);
  },
  // Feathers pushing air: a soft low puff.
  n_flap: (cue) => {
    const { noise, vary } = take(cue);
    const air = filtered(0.11, noise, (t) => (950 - 4200 * t) * vary(0.12), { q: 0.7 });
    return level(shaped(air, swell(0.11)), 0.45);
  },
  n_takeoff: (cue = {}) => parts(0.34, [0, 0.07, 0.14].map((at, i) => [at, FOLEY.n_flap({ sample: (cue.sample ?? 1) + i * 977 }), 1 - i * 0.2])),
  // Something swinging quickly through the air.
  n_whoosh: (cue) => {
    const { noise } = take(cue);
    return level(shaped(filtered(0.36, noise, (t) => 420 + 1500 * swell(0.36)(t), { q: 1.3 }), swell(0.36)), 0.4);
  },
  // Fabric or fur brushing as a body reaches.
  n_cloth: (cue) => {
    const { noise } = take(cue);
    let fold = 0;
    const cloth = filtered(0.42, (t, i) => {
      if (i % 620 === 0) fold = 0.3 + Math.abs(noise());
      return noise() * fold;
    }, () => 2100, { q: 0.6 });
    return level(shaped(cloth, swell(0.42)), 0.22);
  },
  n_thud: (cue) => {
    const { noise } = take(cue);
    const low = shaped(level(filtered(0.22, noise, () => 190, { mode: "low" }), 0.6), hit(0.003, 0.045));
    return parts(0.3, [[0, low], [0, ping(92, 0.05, 0.26), 0.4], [0.002, ping(780, 0.012), 0.12]]);
  },
  // ZIPP's arm: a tiny servo gliding up and easing to a stop.
  n_servo: () => {
    let phase = 0;
    const out = Float32Array.from(buffer(0.55), (_, i) => {
      const t = i / RATE;
      phase += (TAU * (230 + 260 * Math.sin((Math.PI * Math.min(1, t / 0.55)) / 2))) / RATE;
      return Math.sin(phase) + 0.35 * Math.sin(phase * 3) + 0.15 * Math.sin(phase * 5.02);
    });
    return level(shaped(out, (t) => Math.min(1, t / 0.05, (0.55 - t) / 0.14)), 0.2);
  },
  // Two hands meeting: a dry burst with a little air.
  n_clap: (cue) => {
    const { noise, vary } = take(cue);
    return parts(0.09, [[0, level(shaped(filtered(0.05, noise, () => 1500 * vary(0.15), { q: 1.1 }), hit(0.0008, 0.008)), 0.5)], [0.006, level(shaped(filtered(0.05, noise, () => 2600 * vary(0.15), { q: 0.8 }), hit(0.0008, 0.012)), 0.25)]]);
  },
  // China touching china.
  n_clink: (cue) => {
    const { vary } = take(cue);
    const k = vary(0.04);
    return parts(0.5, [[0, ping(2380 * k, 0.07), 0.2], [0, ping(3710 * k, 0.045), 0.12], [0, ping(5230 * k, 0.025), 0.07]]);
  },
  // Water: a hiss of spray with round little drops.
  n_splash: (cue) => {
    const { noise, vary } = take(cue);
    const spray = level(shaped(filtered(0.55, noise, (t) => 3600 - 2600 * t, { q: 0.6 }), hit(0.02, 0.14)), 0.3);
    return parts(0.6, [[0, spray], ...[0.07, 0.13, 0.22, 0.3, 0.41].map((at) => [at, ping((900 + 500 * noise()) * vary(0.2), 0.012), 0.12])]);
  },
  n_leaves: (cue) => {
    const { noise } = take(cue);
    let grain = 0;
    const leaves = filtered(0.6, (t, i) => { if (i % 160 === 0) grain = Math.abs(noise()) ** 3; return noise() * grain; }, () => 4200, { q: 0.7 });
    return level(shaped(leaves, swell(0.6)), 0.4);
  },
  // Soles dragging to a stop.
  n_skid: (cue) => {
    const { noise } = take(cue);
    return level(shaped(filtered(0.45, noise, (t) => 1900 - 2300 * t, { q: 2.2 }), hit(0.02, 0.13)), 0.35);
  },
  // An oven door hinge and latch.
  n_door: (cue) => {
    const { noise } = take(cue);
    const hinge = level(shaped(filtered(0.3, noise, (t) => 500 + 500 * t, { q: 5 }), swell(0.3)), 0.16);
    return parts(0.45, [[0, hinge], [0.3, FOLEY.n_thud(cue), 0.45]]);
  },
  // A small kitchen timer bell.
  n_ding: () => parts(1.1, [[0, ping(1760, 0.2, 1.1), 0.22], [0, ping(4430, 0.06), 0.07]]),
  // A cork-like pop.
  n_pop: () => {
    let phase = 0;
    return level(shaped(Float32Array.from(buffer(0.09), (_, i) => Math.sin((phase += (TAU * (260 + 5200 * (i / RATE))) / RATE))), hit(0.001, 0.02)), 0.45);
  },
  // A soft little spring.
  n_spring: () => {
    let phase = 0;
    return level(shaped(Float32Array.from(buffer(0.4), (_, i) => Math.sin((phase += (TAU * (240 + 90 * Math.sin((TAU * 14 * i) / RATE) * Math.exp((-6 * i) / RATE))) / RATE))), hit(0.004, 0.09)), 0.3);
  },
  // Rubber squeezed against something.
  n_squeak: () => {
    let phase = 0;
    return level(shaped(Float32Array.from(buffer(0.16), (_, i) => Math.sin((phase += (TAU * (820 + 900 * Math.sin((Math.PI * i) / RATE / 0.16))) / RATE)) + 0.2 * Math.sin(phase * 2)), swell(0.16)), 0.18);
  },
  // Something falling: air rushing, getting lower.
  n_fall: (cue) => {
    const { noise } = take(cue);
    return level(shaped(filtered(0.55, noise, (t) => 2000 - 2600 * t, { q: 3 }), swell(0.55)), 0.28);
  },
  // Gentle chimes for a bright idea or a happy ending, in the key of the music.
  n_chime: () => parts(0.9, [523.25, 659.25, 783.99, 1046.5].map((hz, i) => [i * 0.07, ping(hz * 2, 0.11, 0.6), 0.13])),
  n_sparkle: () => parts(0.7, [1568, 2093, 2637, 3136].map((hz, i) => [i * 0.09, ping(hz, 0.08, 0.4), 0.09])),
  // ZIPP scanning: a slow soft warble.
  n_scan: () => {
    let phase = 0;
    return level(shaped(Float32Array.from(buffer(1), (_, i) => Math.sin((phase += (TAU * (880 + 220 * Math.sin((TAU * 3 * i) / RATE))) / RATE))), swell(1)), 0.13);
  },
  // Friendly robot notes, in the key of the background music (C major).
  n_beep: () => parts(0.34, [[0, ping(1046.5, 0.045), 0.22], [0.11, ping(1318.5, 0.06), 0.22]]),
  n_alert: () => parts(0.5, [[0, ping(1318.5, 0.05), 0.24], [0.12, ping(1568, 0.05), 0.24], [0.24, ping(2093, 0.07), 0.2]]),
  // A small bird: two quick sliding chirps with a breath between.
  n_tweet: () => {
    const chirp = (from, to, length) => {
      let phase = 0;
      const out = Float32Array.from(buffer(length), (_, i) => {
        const p = i / RATE / length;
        phase += (TAU * (from + (to - from) * p * p + 160 * Math.sin((TAU * 38 * i) / RATE))) / RATE;
        return Math.sin(phase) + 0.18 * Math.sin(phase * 2);
      });
      return level(shaped(out, swell(length)), 0.22);
    };
    return parts(0.36, [[0, chirp(2900, 4300, 0.09)], [0.16, chirp(4200, 3100, 0.13), 0.8]]);
  },
};

// --- The outdoor mix ---------------------------------------------------------

// A gentle C – Am – F – G pad with a few soft plucks: it stays behind everything.
function bedMusic(length) {
  const out = new Float32Array(length);
  const chords = [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]];
  const bar = 3;
  for (let n = 0; n * bar * RATE < length; n++) {
    const chord = chords[n % chords.length];
    for (const hz of chord) {
      const pad = Float32Array.from(buffer(bar + 0.6), (_, i) => Math.sin((TAU * hz * i) / RATE) + 0.2 * Math.sin((TAU * hz * 2 * i) / RATE));
      mixInto(out, shaped(pad, (t) => Math.min(1, t / 0.7, (bar + 0.6 - t) / 0.9)), Math.round(n * bar * RATE), 0.011);
    }
    for (const [beat, note] of [[0.75, 2], [1.5, 1], [2.25, 2]]) mixInto(out, ping(chord[note] * 2, 0.16, 0.7), Math.round((n * bar + beat) * RATE), 0.022);
  }
  return out;
}

// Open air: a slow breeze and now and then a far bird.
export function garden(length) {
  const noise = noiseSource(71);
  const seconds = length / RATE;
  const air = filtered(seconds, noise, (t) => 420 + 160 * Math.sin(t * 0.7), { mode: "low", q: 0.7 });
  const out = shaped(level(air, 0.022), (t) => 0.75 + 0.25 * Math.sin(t * 0.9 + 1));
  for (let t = 1.4; t < seconds - 0.5; t += 3.6 + noise()) mixInto(out, FOLEY.n_tweet(), Math.round(t * RATE), 0.09);
  return out;
}

/**
 * Stereo mix of rendered cues `[{ samples, sample, gain, pan }]` over a bed. Without a
 * `bed` of its own, the film gets the soft garden pad.
 */
export function naturalMix(length, cues, bed) {
  const left = new Float32Array(length), right = new Float32Array(length);
  for (const { samples, sample, gain, pan } of cues) {
    mixInto(left, samples, sample, gain * Math.min(1, 1 - pan));
    mixInto(right, samples, sample, gain * Math.min(1, 1 + pan));
  }
  // The bed steps back smoothly while something is happening, then returns.
  if (!bed) {
    bed = garden(length);
    mixInto(bed, bedMusic(length), 0, 1);
  }
  const attack = Math.exp(-1 / (RATE * 0.02)), release = Math.exp(-1 / (RATE * 0.35));
  let busy = 0;
  for (let i = 0; i < length; i++) {
    const now = Math.abs(left[i]) + Math.abs(right[i]);
    busy = now > busy ? now + (busy - now) * attack : now + (busy - now) * release;
    bed[i] *= 1 - 0.45 * Math.min(1, busy * 5);
  }
  const fade = RATE * 0.8;
  for (let i = 0; i < length; i++) bed[i] *= Math.min(1, i / (RATE * 0.2), (length - i) / fade);
  // Two faint, short echoes place every effect in the same garden.
  for (const [channel, delays] of [[left, [[0.023, 0.1], [0.047, 0.05]]], [right, [[0.029, 0.1], [0.055, 0.05]]]]) {
    const dry = Float32Array.from(channel);
    for (const [seconds, gain] of delays) mixInto(channel, dry, Math.round(seconds * RATE), gain);
    mixInto(channel, bed, 0, 1);
  }
  return [left, right];
}
