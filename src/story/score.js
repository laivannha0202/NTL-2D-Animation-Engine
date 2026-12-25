// Music for what a moment feels like. `score([[0, "calm"], [4.2, "curious"], [9, null]])` gives
// a scene's `music`: each feeling in its own mood and tempo, handing over on a beat of the music
// that is playing, and silence where the entry is null (the pause before a punchline).
export const FEELINGS = {
  cheerful: ["party", 112], calm: ["morning", 88], warm: ["warm", 76], curious: ["sneaky", 96], sneaky: ["sneaky", 84], tense: ["suspense", 96],
  surprise: ["suspense", 132], funny: ["sneaky", 112], chase: ["chase", 150], oops: ["oops", 92], success: ["party", 124], ending: ["warm", 84],
};

/** The beat of a cue started at `from` nearest to `t`. */
export const onBeat = (t, from, bpm) => { const beat = 60 / bpm; return from + Math.max(1, Math.round((t - from) / beat)) * beat; };

/** `sync` keeps the exact times instead of the nearest beat, for a hit the picture shows. */
export function score(feelings, { end, crossfade = 0.25, sync = false } = {}) {
  const cues = [];
  let last = null;
  for (const [t, feeling, options = {}] of feelings) {
    const at = last && !sync && !options.sync ? Math.round(onBeat(t, last[0], last[2]) * 1000) / 1000 : t;
    if (last) last[3].to = Math.round((at + (feeling ? crossfade : 0)) * 1000) / 1000;
    if (!feeling) { last = null; continue; }
    if (!FEELINGS[feeling]) throw new Error(`unknown feeling "${feeling}" (${Object.keys(FEELINGS).join(", ")})`);
    const [mood, bpm] = FEELINGS[feeling];
    last = [at, mood, options.bpm ?? bpm, { fadeIn: cues.length ? crossfade : 0.08, fadeOut: feeling === "ending" ? 1 : crossfade, ...(options.gain && { gain: options.gain }) }];
    cues.push(last);
  }
  if (last && end) last[3].to = end;
  return cues;
}
