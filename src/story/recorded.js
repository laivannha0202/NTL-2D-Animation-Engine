// Real recordings in place of synthesised body sounds. A scene keeps its own `sfx`; the
// recordings go in `recordings`, each on the stem it belongs to, so muting the music never
// takes a footstep or the room with it. Files: src/assets/audio/recordings/<folder>/, every
// one named in src/assets/audio/licenses.json.

// Stem of each recorded sound; anything not listed is foley.
export const RECORDED_STEMS = { quack: "vocal", gasp: "vocal", cross: "vocal", mutter: "vocal", pop: "sfx", swish: "sfx", whirl: "sfx", gust: "sfx" };
// Sounds that repeat often enough to need a slightly different pitch each time.
const VARIED = { step: 0.03, tap: 0.02, click: 0.02, broom: 0.03, brush: 0.03 };

/**
 * `takes`: how many takes a sound has; `trim`: its level; `real`: synthesised sound → [recording,
 * gain]; `beds`: scene id prefix → [room recording, gain]; `seconds`: length of every clip.
 * Returns recorded(built, extra, { quiet }): the built scene with recordings. `extra` is a list
 * of [t, sound, gain, pan, options]; options `{ from, dur, fadeIn, fadeOut }` play a part of a
 * clip. `quiet` lists spans in which the feet are off the ground, so nobody is heard walking.
 */
export function recorder({ folder, takes, trim, real: swaps, beds, seconds }) {
  return function recorded(built, extra, { quiet = [] } = {}) {
    const kept = [], real = [...extra];
    for (const cue of built.sfx) {
      const [t, sound, { gain = 1, own } = {}] = cue;
      // A prop names a recording directly.
      const swap = takes[sound] ? [sound, 1] : swaps[sound];
      if (sound === "n_flap" || (/^n_step/.test(sound) && quiet.some(([a, b]) => t >= a && t < b))) continue;
      if (swap && !own) real.push([t, swap[0], gain * swap[1], cue[2]?.pan ?? 0]);
      else kept.push(cue);
    }
    // The act, the effect and the scene may all name one impact: the loudest speaks.
    real.sort((a, b) => a[0] - b[0]);
    const single = real.filter(([t, sound, gain], i) => sound === "step" || !real.some(([u, other, g], j) => j !== i && other === sound && Math.abs(u - t) < 0.12 && (g > gain || (g === gain && j < i))));
    const used = {}, [bed, level] = beds[built.id.slice(0, 3)] ?? ["", 0], end = built.duration;
    return {
      ...built,
      sfx: kept,
      music: (built.music ?? []).map(([t, mood, bpm, o = {}], i, all) => [t, mood, bpm, { ...o, to: o.to ?? all[i + 1]?.[0] ?? end, gain: o.gain ?? 0.6 }]),
      recordings: [
        ...(level > 0 ? [[0, `${folder}/${bed}.flac`, { sound: bed, stem: "ambience", gain: level, bed: true }]] : []),
        ...single.map(([t, sound, gain, pan = 0, options = {}]) => {
          const n = (used[sound] = (used[sound] ?? 0) + 1), name = `${sound}${((n - 1) % takes[sound]) + 1}`;
          // Clips are printed left, centre and right.
          const side = pan < -0.08 ? "-l" : pan > 0.08 ? "-r" : "", spread = VARIED[sound];
          const rate = spread ? 1 + spread * Math.sin(n * 2.399) : 1;
          return [t, `${folder}/${name}${side}.flac`, { sound, stem: RECORDED_STEMS[sound] ?? "foley", gain: gain * (trim[sound] ?? 1), pan, dur: Math.min(end - t, seconds[name]), ...(rate !== 1 && { rate }), ...options }];
        }),
      ],
    };
  };
}
