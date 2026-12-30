// Mouth shapes of an on-screen speaker, derived from the spelling and the word times. Nothing here
// listens for phonemes, so every entry is marked ESTIMATED. The off-screen narrator gets none.

/** closed (m b p), labiodental (v ph), round (o ô u), wide (a ă â e ê i ơ ư y), rest, breath. */
export function syllableShapes(syllable) {
  const s = syllable.toLowerCase().normalize("NFD").replace(/[\u0300\u0301\u0303\u0309\u0323]/g, "").normalize("NFC"); // tones only
  const parts = [];
  const onset = s.match(/^(?:ngh|ch|gh|gi(?=[aăâeêoôơuư])|kh|ng|nh|ph|th|tr|qu|[bcdđfghjklmnpqrstvwxz])/u)?.[0] ?? "";
  const coda = s.slice(onset.length).match(/(?:ch|ng|nh|[cmnpt])$/)?.[0] ?? "";
  const vowels = s.slice(onset.length, s.length - coda.length);
  if (/^[mbp]$/.test(onset)) parts.push("closed");
  else if (onset === "v" || onset === "ph" || onset === "f") parts.push("labiodental");
  else if (onset === "qu") parts.push("round");
  for (const v of vowels) {
    const shape = /[oôu]/.test(v) ? "round" : /[aăâeêiơưy]/.test(v) ? "wide" : null;
    if (shape && parts.at(-1) !== shape) parts.push(shape);
  }
  if (/^[mp]$/.test(coda)) parts.push("closed");
  return parts.length ? parts : ["rest"];
}

const WEIGHT = { closed: 1, labiodental: 1, round: 2, wide: 2, rest: 1 };
// What each kind of mouth can show. A beak only opens; a LED face shows bars.
const MOUTHS = {
  human: (shape) => ({ shape }),
  animal: (shape) => ({ shape: { closed: "closed", labiodental: "closed", round: "round", wide: "wide", rest: "rest", breath: "rest" }[shape] }),
  beak: (shape) => ({ shape: "beak", open: { closed: 0, labiodental: 0.15, round: 0.6, wide: 1, rest: 0, breath: 0.2 }[shape] }),
  led: (shape) => ({ shape: "led", level: { closed: 0, labiodental: 1, round: 2, wide: 3, rest: 0, breath: 0 }[shape] }),
};

/**
 * words: [{ text, start, end }] in samples, text = what is said (spoken form).
 * Returns [{ start, end, shape, …, estimated: true }]; empty unless the speaker is on screen.
 */
export function visemes(words, { mouth = "human", onScreen = false, rate = 48000 } = {}) {
  if (!onScreen) return [];
  const show = MOUTHS[mouth];
  if (!show) throw new Error(`Loại miệng không biết: ${mouth}`);
  const out = [];
  const add = (start, end, viseme) => { if (end > start) out.push({ start, end, ...show(viseme), estimated: true }); };
  let at = 0;
  for (const word of words) {
    const gap = word.start - at;
    if (gap > rate * 0.3) {
      const breath = word.start - Math.round(rate * 0.18);
      add(at, breath, "rest");
      add(breath, word.start, "breath");
    } else add(at, word.start, "rest");
    const shapes = (word.text.match(/[\p{L}\p{M}]+/gu) ?? []).flatMap(syllableShapes);
    const total = shapes.reduce((s, v) => s + WEIGHT[v], 0);
    let done = 0, from = word.start;
    for (const shape of shapes) {
      done += WEIGHT[shape];
      const to = word.start + Math.round(((word.end - word.start) * done) / total);
      add(from, to, shape);
      from = to;
    }
    at = Math.max(at, word.end);
  }
  return out;
}
