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
 * clip; `layered: true` marks a cascade that is meant to pile up. `quiet` lists spans in which
 * the feet are off the ground, so nobody is heard walking. `single` names sounds only one body
 * makes (one pair of wings): a new one lets the last fade instead of sounding twice.
 */
export function recorder({ folder, takes, trim, real: swaps, beds, seconds, single: alone = [] }) {
  return function recorded(built, extra, { quiet = [] } = {}) {
    const kept = [], real = [...extra];
    for (const cue of built.sfx) {
      const [t, sound, { gain = 1, own } = {}] = cue;
      // A prop names a recording directly.
      const swap = takes[sound] ? [sound, 1] : swaps[sound];
      if (sound === "n_flap" || (/^n_step/.test(sound) && quiet.some(([a, b]) => t >= a && t < b))) continue;
      // Where it happens goes along: the soundtrack decides which side that is.
      if (swap && !own) real.push([t, swap[0], gain * swap[1], cue[2]?.pan, cue[2]?.x === undefined ? {} : { x: cue[2].x, ...(cue[2].k && { k: cue[2].k }) }]);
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
        ...single.map(([t, sound, gain, pan, options = {}], i) => {
          const n = (used[sound] = (used[sound] ?? 0) + 1), name = `${sound}${((n - 1) % takes[sound]) + 1}`;
          const spread = VARIED[sound];
          const rate = spread ? 1 + spread * Math.sin(n * 2.399) : 1;
          const after = alone.includes(sound) ? single.slice(i + 1).find((c) => c[1] === sound)?.[0] : undefined, left = after === undefined ? Infinity : after - t + 0.09;
          return [t, `${folder}/${name}.flac`, { sound, sided: true, stem: RECORDED_STEMS[sound] ?? "foley", gain: gain * (trim[sound] ?? 1), ...(pan !== undefined && { pan }), dur: Math.min(end - t, seconds[name], left), ...(left < seconds[name] && { fadeOut: 0.12 }), ...(rate !== 1 && { rate }), ...options }];
        }),
      ],
    };
  };
}
