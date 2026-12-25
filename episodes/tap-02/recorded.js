// Recorded sound of TAP-02: real recordings (CC0, see src/assets/audio/licenses.json) in
// src/assets/audio/music/<folder>/. They play as file cues, so the shared synthesised sounds
// of every other episode stay untouched.

/**
 * `takes`: how many takes a sound has; `trim`: its level; `real`: synthesised sound → [recording,
 * gain]; `beds`: scene id prefix → [room recording, gain]; `seconds`: length of every clip.
 */
export function recorder({ folder, takes, trim, real: swaps, beds, seconds }) {
  // Swap the synthesised cues of a built scene for recordings and add `extra` [t, sound, gain, pan]
  // (pan picks the left, centre or right print of a clip).
  // `quiet` lists spans in which the feet are off the ground, so nobody is heard walking.
  return function recorded(built, extra, { quiet = [] } = {}) {
    const kept = [], real = [...extra];
    for (const cue of built.sfx) {
      const [t, sound, { gain = 1 } = {}] = cue, swap = swaps[sound];
      if (sound === "n_flap" || (/^n_step/.test(sound) && quiet.some(([a, b]) => t >= a && t < b))) continue;
      if (swap) real.push([t, swap[0], gain * swap[1], cue[2]?.pan ?? 0]);
      else kept.push(cue);
    }
    // The act, the effect and the scene may all name one impact: the loudest speaks.
    real.sort((a, b) => a[0] - b[0]);
    const single = real.filter(([t, sound, gain], i) => sound === "step" || !real.some(([u, other, g], j) => j !== i && other === sound && Math.abs(u - t) < 0.12 && (g > gain || (g === gain && j < i))));
    const used = {}, [bed, level] = beds[built.id.slice(0, 3)], end = built.duration;
    const file = (name, t, gain, opts) => [t, `${folder}/${name}.flac`, 0, { to: end, gain, duck: false, fadeIn: 0, fadeOut: 0.01, ...opts }];
    return {
      ...built,
      sfx: kept,
      music: [
        ...(built.music ?? []).map(([t, mood, bpm, o = {}], i, all) => [t, mood, bpm, { ...o, to: o.to ?? all[i + 1]?.[0] ?? end, gain: 0.6 }]),
        file(bed, 0, level),
        ...single.map(([t, sound, gain, pan = 0]) => {
          const n = (used[sound] = (used[sound] ?? 0) + 1);
          // File cues loop until `to`, so each one stops with its own recording.
          const name = `${sound}${((n - 1) % takes[sound]) + 1}`;
          return file(`${name}${pan < -0.08 ? "-l" : pan > 0.08 ? "-r" : ""}`, t, gain * (trim[sound] ?? 1), { to: Math.min(end, t + seconds[name]) });
        }),
      ],
    };
  };
}
