// Word times of the narration. The recogniser gives two things: what it hears (independent of the
// script, used to judge the clip) and where the script's words are (forced alignment). Both are
// only as sharp as Whisper's attention, so onsets are then pulled to the energy of the audio.
import { launchWorker, startWorker, WorkerError } from "../tts/client.mjs";
import { hasPython } from "../tts/home.mjs";
import { checkModels, missingError, MODELS } from "../tts/models.mjs";
import { loadLexicon, normalize } from "../tts/normalize.mjs";
import { envelope, readWav } from "../tts/wav.mjs";

const RATE = 48000;
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/** A loaded recogniser. `launch` replaces the worker in tests. */
export async function openRecognizer({ device = "cpu", offline = true, signal, log, launch } = {}) {
  if (!launch) {
    await checkModels(["asr"]);
    if (!hasPython("asr-venv")) throw missingError("môi trường Python asr-venv");
  }
  const worker = startWorker((launch ?? launchWorker)({ role: "asr", repo: MODELS.asr.repo, device }), { offline, log });
  const info = await worker.request("hello", {}, { timeout: 300_000, signal }).catch((error) => { worker.kill(); throw error; });
  return {
    info,
    recognize: (file, text, options = {}) => worker.request("align", { file, text }, { timeout: 300_000, ...options }),
    stats: () => worker.request("stats"),
    close: () => worker.close(),
  };
}

/** Longest common subsequence: for each word of `script`, the index of the heard word it matched, or -1. */
export function matchWords(script, heard) {
  const n = script.length, m = heard.length;
  const table = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i][j] = script[i] === heard[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (script[i] === heard[j]) out[i++] = j++;
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return out;
}

const key = (w) => w.toLowerCase().normalize("NFC");

/** The heard words written the way the script is spoken ("12%" -> mười hai phần trăm), each with a time. */
export function spokenHeard(heard, lexicon) {
  // Normalise the whole transcript so that a number and its unit stay together, then hand the
  // result back to the recogniser's words through the token offsets.
  let text = "";
  const spans = heard.map((h) => { const from = text.length; text += `${h.word} `; return { from, to: text.length - 1, ...h }; });
  const n = normalize(text, { lexicon });
  const out = [];
  for (const t of n.tokens) {
    const words = n.spoken.slice(...t.spoken).match(WORD) ?? [];
    const covering = spans.filter((s) => s.from < t.display[1] && s.to > t.display[0]);
    if (!covering.length) continue;
    const start = covering[0].start, end = covering.at(-1).end;
    words.forEach((w, i) => out.push({ word: key(w), start: start + ((end - start) * i) / words.length, end: start + ((end - start) * (i + 1)) / words.length }));
  }
  return out;
}

/** How much of the script the recogniser heard, independent of the timing. */
export function compareHeard(spokenText, result, lexicon = loadLexicon()) {
  const script = (normalize(spokenText, { lexicon }).spoken.match(WORD) ?? []).map(key);
  const heard = spokenHeard(result.heard, lexicon).map((h) => h.word);
  const match = matchWords(script, heard);
  const matched = match.filter((j) => j >= 0).length;
  return { coverage: script.length ? matched / script.length : 1, extra: Math.max(0, heard.length - script.length), missing: script.filter((_, i) => match[i] < 0), text: result.text };
}

/** Stretches of sound: [start, end] in samples, separated by at least 60 ms below -38 dB of the peak. */
export function speechRegions(samples) {
  const hop = RATE / 500, rms = envelope(samples, hop, RATE / 100);
  const peak = rms.reduce((m, v) => Math.max(m, v), 0), threshold = Math.max(peak * 0.0126, 2e-4);
  const regions = [];
  let open = null, quiet = 0;
  for (let k = 0; k < rms.length; k++) {
    if (rms[k] >= threshold) {
      open ??= [k, k];
      open[1] = k + 1;
      quiet = 0;
    } else if (open && ++quiet >= 30) { regions.push(open); open = null; }
  }
  if (open) regions.push(open);
  return { regions: regions.filter(([a, b]) => b - a >= 10).map(([a, b]) => [a * hop, Math.min(samples.length, b * hop)]), envelope: rms, hop };
}

/**
 * Word onsets chosen on the audio itself by dynamic programming. A boundary may be any 20 ms point of
 * sound; it is cheap at a start after silence or at a dip of energy. A word should last in proportion
 * to its weight (silence not counted) and start near the recogniser's time when there is one. Whisper
 * times drift by many frames, so they guide the choice and never decide it alone.
 * `estimates` (samples, or null) and one weight per word. Returns [{ start, end }] in samples.
 */
export function refineOnsets(samples, estimates, weights) {
  const { regions, envelope: rms, hop } = speechRegions(samples);
  const n = weights.length;
  if (!n) return [];
  if (!regions.length) return weights.map(() => ({ start: 0, end: 0 }));
  // Candidates, with the audible time that lies before each ("heard") and the price of cutting there.
  const at = [], heard = [], price = [];
  let total = 0;
  for (const [a, b] of regions) {
    // A blip under 80 ms between silences is a release or a click, not the start of a word.
    const blip = b - a < RATE * 0.08;
    for (let x = a; x < b - RATE / 50; x += RATE / 50) {
      let pos = x, cost = blip ? 2 : 0;
      if (x > a) {
        // The quietest envelope point of this 20 ms step, compared with the sound around it.
        const first = Math.round(x / hop);
        let low = first, high = 0;
        for (let k = first; k < first + 10 && k < rms.length; k++) if (rms[k] < rms[low]) low = k;
        for (let k = Math.max(0, low - 40); k < Math.min(rms.length, low + 40); k++) high = Math.max(high, rms[k]);
        pos = low * hop;
        cost = 0.3 + 1.7 * (rms[low] / (high || 1));
      }
      at.push(pos);
      heard.push(total + pos - a);
      price.push(cost);
    }
    total += b - a;
  }
  const m = at.length, resumes = price.map((c) => (c === 0 ? 1 : 0));
  const startsBefore = [0]; // starts after silence among the candidates before index j
  for (const r of resumes) startsBefore.push(startsBefore.at(-1) + r);
  const sum = weights.reduce((a, b) => a + b, 0);
  const expected = weights.map((w) => (total * w) / sum);
  const SKIP = 8; // a start of sound that no word claims
  const length = (i, d) => ((d - expected[i]) / (RATE * 0.08 + 0.4 * expected[i])) ** 2;
  const near = (i, j) => (estimates ? 0.5 * Math.min(8, ((at[j] - estimates[i]) / (RATE * 0.25)) ** 2) : 0);
  let cost = new Float64Array(m).fill(Infinity);
  cost[0] = near(0, 0);
  const back = [];
  for (let i = 1; i < n; i++) {
    const next = new Float64Array(m).fill(Infinity), from = new Int32Array(m).fill(-1);
    const longest = Math.max(RATE * 1.2, expected[i - 1] * 3);
    for (let j = i; j < m; j++) {
      const own = price[j] + near(i, j);
      for (let k = j - 1; k >= 0 && (heard[j] - heard[k] <= longest || from[j] < 0); k--) {
        const c = cost[k] + own + length(i - 1, heard[j] - heard[k]) + SKIP * (startsBefore[j] - startsBefore[k + 1]);
        if (c < next[j]) { next[j] = c; from[j] = k; }
      }
    }
    cost = next;
    back.push(from);
  }
  let best = -1, value = Infinity;
  for (let j = 0; j < m; j++) {
    const c = cost[j] + length(n - 1, total - heard[j]) + SKIP * (startsBefore[m] - startsBefore[j + 1]);
    if (c < value) { value = c; best = j; }
  }
  // Fewer candidates than words (a clip far too short): share the sound evenly.
  if (best < 0) {
    const [a] = regions[0], step = (regions.at(-1)[1] - a) / n;
    return weights.map((_, i) => ({ start: Math.round(a + i * step), end: Math.round(a + (i + 1) * step) }));
  }
  const chosen = [best];
  for (let i = back.length - 1; i >= 0; i--) chosen.unshift(back[i][chosen[0]]);
  return chosen.map((j, i) => {
    const start = at[j], limit = i + 1 < n ? at[chosen[i + 1]] : samples.length;
    // The word ends where the last sound before the next word ends.
    const inside = regions.filter(([a, b]) => a < limit && b > start);
    return { start, end: Math.max(start, Math.min(limit, inside.length ? inside.at(-1)[1] : limit)) };
  });
}

/** Times (samples) from forced alignment, handed to our words through their letters. */
function forcedStarts(forced, words) {
  const chars = [];
  for (const f of forced) {
    const letters = (f.word.match(WORD) ?? []).join("");
    for (let i = 0; i < letters.length; i++) chars.push(f.start + ((f.end - f.start) * i) / letters.length);
  }
  if (chars.length !== words.join("").length) return null;
  let at = 0;
  return words.map((w) => { const t = chars[at]; at += w.length; return t * RATE; });
}

/** Onsets for words the recogniser did not match, from their neighbours that it did. */
function interpolate(known, length) {
  const out = [...known];
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== null) continue;
    let j = i;
    while (j < out.length && out[j] === null) j++;
    const a = i ? out[i - 1] : 0, b = j < out.length ? out[j] : length;
    for (let k = i; k < j; k++) out[k] = a + ((b - a) * (k - i + (i ? 1 : 0))) / (j - i + (i ? 1 : 0));
  }
  return out;
}

/** Words of the display text and which spoken words each of them became. */
export function displayWords(displayText, spokenText, tokens) {
  const words = [...displayText.matchAll(/\S+/g)].flatMap((m) => {
    const head = m[0].match(/^[^\p{L}\p{N}$€£¥₫]*/u)[0].length, core = m[0].slice(head).replace(/[^\p{L}\p{M}\p{N}%‰°₫$€£¥²³]+$/u, "");
    return /[\p{L}\p{N}%$€&=+]/u.test(core) ? [{ text: core, from: m.index + head, to: m.index + head + core.length, spoken: [] }] : [];
  });
  const spoken = [...spokenText.matchAll(WORD)].map((m) => ({ word: m[0], at: m.index }));
  if (!words.length) return { words, spoken };
  const owned = new Set();
  for (const token of tokens ?? []) {
    const holders = words.filter((w) => w.from < token.display[1] && w.to > token.display[0]);
    const inside = spoken.map((_, i) => i).filter((i) => spoken[i].at >= token.spoken[0] && spoken[i].at < token.spoken[1]);
    if (!holders.length) continue;
    // Several display words read as one unit share its spoken words in order.
    inside.forEach((i, k) => { holders[Math.floor((k * holders.length) / inside.length)].spoken.push(i); owned.add(i); });
  }
  // A script whose spoken text was written by hand has no offsets: share in proportion.
  spoken.forEach((_, i) => { if (!owned.has(i)) words[Math.min(words.length - 1, Math.floor((i * words.length) / spoken.length))].spoken.push(i); });
  return { words, spoken };
}

function alignOne(line, samples, result, lexicon) {
  const display = line.displayText.normalize("NFC");
  const auto = line.tokens ? null : normalize(display, { lexicon });
  const spokenText = (line.spokenText || auto.spoken).normalize("NFC");
  const tokens = line.tokens ?? (auto.spoken === spokenText ? auto.tokens : null);
  const { words, spoken } = displayWords(display, spokenText, tokens);
  const script = spoken.map((s) => s.word);
  const heard = result ? spokenHeard(result.heard, lexicon) : [];
  const match = matchWords(script.map(key), heard.map((h) => h.word));
  let estimates = null;
  if (result && script.length) {
    estimates = forcedStarts(result.forced, script);
    if (!estimates && match.some((j) => j >= 0)) estimates = interpolate(match.map((j) => (j < 0 ? null : heard[j].start * RATE)), samples.length);
  }
  const method = estimates ? "asr" : "estimated";
  const times = refineOnsets(samples, estimates, script.map((w) => w.length + 2));
  let last = 0;
  return {
    lineId: line.lineId,
    method,
    coverage: method === "asr" && script.length ? match.filter((j) => j >= 0).length / script.length : 0,
    words: words.map(({ text, from, to, spoken: ids }) => {
      // A word that is shown but not said (a dropped address) sits where the previous one ended.
      const start = ids.length ? times[ids[0]].start : last;
      const end = ids.length ? times[ids.at(-1)].end : last;
      last = end;
      return { text, from, to, start: Math.round(start), end: Math.round(end), matched: method === "asr" && ids.length > 0 && ids.every((i) => match[i] >= 0) };
    }),
  };
}

/** method "estimated" forces timing without a recogniser; `recognizer` reuses a loaded one. */
export async function alignLines(lines, { signal, recognizer, launch, log, method, offline = true, lexicon = loadLexicon() } = {}) {
  let own = null;
  if (!recognizer && method !== "estimated") {
    // No recogniser installed is a stated condition ("estimated"), any other failure is an error.
    own = await openRecognizer({ signal, launch, log, offline }).catch((error) => {
      if (error.code !== "MODEL_MISSING") throw error;
      log?.(error.message);
      return null;
    });
    recognizer = own;
  }
  try {
    const out = [];
    for (const line of lines) {
      signal?.throwIfAborted();
      const wav = readWav(line.file);
      if (wav.rate !== RATE) throw new WorkerError("BAD_RATE", `Cần WAV 48 kHz: ${line.file}`);
      const spoken = line.spokenText || normalize(line.displayText, { lexicon }).spoken;
      const result = recognizer && method !== "estimated" ? await recognizer.recognize(line.file, spoken, { signal }) : null;
      out.push(alignOne(line, wav.samples, result, lexicon));
    }
    return out;
  } finally {
    await own?.close();
  }
}
