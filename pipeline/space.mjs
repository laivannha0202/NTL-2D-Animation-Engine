// Acoustic spaces: what a room or a garden sounds like when nobody is doing anything (room
// tone and its small events), and how it reflects what they do (reverb). Synthesised and
// deterministic. Left and right are generated separately, so the space has real width.
import { RATE, noiseSource, lowpassNoise, mixInto, sweep, decay } from "./sounds.mjs";
import { FOLEY } from "./foley.mjs";

const TAU = Math.PI * 2;

// reverb: `time` is seconds to -60 dB, `size` scales the echo spacing, `damp` eats highs.
// tone: level and brightness of the room noise. events: see EVENTS.
export const ENVIRONMENTS = {
  kitchen: { surface: "tile", reverb: { time: 0.6, size: 0.8, damp: 0.2, wet: 0.2 }, tone: { level: 0.08, cutoff: 0.02 }, events: ["fridge", "tick", "farBirds"] },
  living: { surface: "wood", reverb: { time: 0.4, size: 1, damp: 0.55, wet: 0.14 }, tone: { level: 0.07, cutoff: 0.015 }, events: ["tick"] },
  bedroom: { surface: "carpet", reverb: { time: 0.25, size: 0.7, damp: 0.75, wet: 0.09 }, tone: { level: 0.06, cutoff: 0.01 }, events: [] },
  indoor: { surface: "wood", reverb: { time: 0.45, size: 0.9, damp: 0.45, wet: 0.15 }, tone: { level: 0.075, cutoff: 0.015 }, events: [] },
  workshop: { surface: "concrete", reverb: { time: 0.9, size: 1.35, damp: 0.25, wet: 0.2 }, tone: { level: 0.08, cutoff: 0.03 }, events: ["fridge"] },
  garden: { surface: "grass", reverb: { time: 0.2, size: 1.5, damp: 0.6, wet: 0.04 }, tone: { level: 0.1, cutoff: 0.025 }, events: ["birds"] },
  forest: { surface: "soil", reverb: { time: 1, size: 1.8, damp: 0.65, wet: 0.1 }, tone: { level: 0.13, cutoff: 0.03 }, events: ["birds", "birds"] },
  street: { surface: "concrete", reverb: { time: 0.35, size: 1.6, damp: 0.35, wet: 0.08 }, tone: { level: 0.14, cutoff: 0.015 }, events: ["traffic"] },
  outdoor: { surface: "grass", reverb: { time: 0.15, size: 1.5, damp: 0.5, wet: 0.03 }, tone: { level: 0.1, cutoff: 0.02 }, events: [] },
};

export function environment(name) {
  const found = ENVIRONMENTS[name];
  if (!found) throw new Error(`unknown environment "${name}" (${Object.keys(ENVIRONMENTS).join(", ")})`);
  return found;
}

const place = (out, samples, at, gain, pan) => {
  const offset = Math.round(at * RATE);
  mixInto(out[0], samples, offset, gain * Math.min(1, 1 - pan));
  mixInto(out[1], samples, offset, gain * Math.min(1, 1 + pan));
};

const birds = (level) => (out, seconds, noise) => {
  for (let t = 0.8 + noise() * 0.5; t < seconds - 0.4; t += 3 + noise()) place(out, FOLEY.n_tweet(), t, level * (1 + noise() * 0.4), noise() * 0.8);
};

const EVENTS = {
  birds: birds(0.09),
  farBirds: birds(0.025),
  // A kitchen or wall clock, off to one side.
  tick(out, seconds) {
    const click = lowpassNoise(0.02, decay(260, 0.16), () => 0.5, 70);
    for (let t = 0.5; t < seconds; t += 1) place(out, click, t, 0.35, 0.5);
  },
  // The low hum of an appliance.
  fridge(out, seconds) {
    const hum = sweep(seconds, () => 100, () => 0.006, (p) => Math.sin(p) + 0.4 * Math.sin(1.5 * p));
    place(out, hum, 0, 1, -0.6);
  },
  // A far car now and then, passing from one side to the other.
  traffic(out, seconds, noise) {
    for (let t = 1 + noise() * 0.5, side = 1; t < seconds; t += 6 + noise() * 2, side = -side) {
      const pass = lowpassNoise(3, (s) => 0.35 * Math.sin((Math.PI * s) / 3) ** 2, () => 0.02, 91);
      const from = Math.round(t * RATE);
      for (let i = 0; i < pass.length && from + i < out[0].length; i++) {
        const pan = side * (2 * (i / pass.length) - 1) * 0.8;
        out[0][from + i] += pass[i] * Math.min(1, 1 - pan);
        out[1][from + i] += pass[i] * Math.min(1, 1 + pan);
      }
    }
  },
};

// `length` samples of stereo ambience; `seed` keeps neighbouring scenes from repeating.
export function ambience(name, length, seed = 1) {
  const { tone, events } = environment(name);
  const seconds = length / RATE;
  const side = (s) => lowpassNoise(seconds, () => tone.level, () => tone.cutoff, s);
  const out = [side(seed * 2 + 5), side(seed * 2 + 6)];
  const noise = noiseSource(seed * 131 + 17);
  noise();
  for (const event of events) EVENTS[event](out, seconds, noise);
  return out;
}

// Damped combs into two all-passes (Schroeder), with different spacing per ear.
const COMBS = [[0.0297, 0.0371, 0.0411, 0.0437], [0.0313, 0.0353, 0.0427, 0.0461]];
const ALLPASS = [0.005, 0.0017];

function comb(input, out, delay, feedback, damp) {
  const line = new Float32Array(delay);
  for (let i = 0, p = 0, low = 0; i < out.length; i++, p = (p + 1) % delay) {
    const y = line[p];
    low = y * (1 - damp) + low * damp;
    line[p] = (i < input.length ? input[i] : 0) + low * feedback;
    out[i] += y * 0.25;
  }
}

function allpass(buffer, delay, gain = 0.6) {
  const line = new Float32Array(delay);
  for (let i = 0, p = 0; i < buffer.length; i++, p = (p + 1) % delay) {
    const delayed = line[p], x = buffer[i];
    const y = delayed - gain * x;
    line[p] = x + gain * y;
    buffer[i] = y;
  }
}

/** The reflections of stereo `dry` in `name`, longer than it by the tail. Dry is not included. */
export function reflections(name, [left, right]) {
  const { time, size, damp, wet } = environment(name).reverb;
  const length = left.length + Math.round(time * RATE);
  return [left, right].map((own, channel) => {
    const other = channel ? left : right;
    // Plain loop: `Float32Array.from` with a mapper dominated the whole mix.
    const input = new Float32Array(own.length);
    for (let i = 0; i < own.length; i++) input[i] = own[i] * 0.75 + other[i] * 0.25;
    const out = new Float32Array(length);
    for (const seconds of COMBS[channel]) {
      const delay = Math.round(seconds * size * RATE);
      comb(input, out, delay, 10 ** ((-3 * delay) / (time * RATE)), damp);
    }
    for (const seconds of ALLPASS) allpass(out, Math.round(seconds * RATE) + channel * 13);
    for (let i = 0; i < out.length; i++) out[i] *= wet;
    return out;
  });
}
