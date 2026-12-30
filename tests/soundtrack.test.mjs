// The mix: what plays, on which ground, in which space, and in which stem.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RATE, STEMS, SFX, cueSheet, mix, soundLibrary, writeWav } from "../pipeline/audio.mjs";
import { MOODS, moodMusic } from "../pipeline/sounds.mjs";
import { master } from "../pipeline/master.mjs";
import { quietWithoutMusic } from "../pipeline/qa.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { FEELINGS, score } from "../src/story/score.js";
import { ENVIRONMENTS, reflections } from "../pipeline/space.mjs";
import { SURFACES } from "../pipeline/foley.mjs";
import { scene } from "../src/story/director.js";
import { SETS } from "../src/assets/environments/sets.js";

const film = (...scenes) => {
  let start = 0;
  const list = scenes.map(({ frames = 90, ...s }, i) => ({ name: `s${i}`, scene: s, frames, start: (start += frames) - frames }));
  return { mix: "natural", frames: start, scenes: list };
};
const peak = ([left, right], from = 0, to = left.length / RATE) => {
  let max = 0;
  for (let i = Math.round(from * RATE); i < Math.round(to * RATE); i++) max = Math.max(max, Math.abs(left[i]), Math.abs(right[i]));
  return max;
};

test("music plays only where it is declared", () => {
  const bare = mix(film({ sfx: [[0.5, "n_thud"]] }), 30);
  assert.equal(peak(bare.stems.music), 0);
  assert.equal(peak(bare.stems.ambience), 0);
  assert.equal(peak(bare, 1.5, 3), 0, "nothing but the declared thud");
  const scored = film({ music: [[0, "sneaky", 100, { to: 1.5 }]] });
  const { stems } = mix(scored, 30);
  assert.ok(peak(stems.music, 0, 1.4) > 0.005);
  assert.equal(peak(stems.music, 1.55, 3), 0, "`to` leaves a silence");
  assert.equal(peak(mix({ ...scored, music: false }, 30).stems.music), 0);
});

test("each surface and each weight makes its own footstep", () => {
  const take = (surface, weight) => SFX.n_step({ sample: 100, surface, weight });
  const names = Object.keys(SURFACES);
  const signatures = new Set(names.map((name) => take(name, 1.2).reduce((h, v) => h + Math.abs(v), 0).toFixed(3)));
  assert.equal(signatures.size, names.length);
  assert.notDeepEqual(take("wood", 1.6), take("wood", 0.6));
  assert.throws(() => take("lava", 1), /unknown surface/);
});

test("a step takes its ground from the cue, the scene, the set, then the space", () => {
  const sets = Object.fromEntries(SETS.map((s) => [s.id, s]));
  const build = (extra) => scene({ id: "x", duration: 4, set: sets.kitchen, shots: [{ t: 0, x: 960, y: 540, zoom: 1 }], cast: [{ who: "bruno", x: [[0, 900]], motion: 3 }], sfx: [[1, "n_step"], [3, "n_step"]], ...extra });
  const ground = (extra) => cueSheet(film({ ...build(extra), frames: 120 }), 30).filter((c) => c.sound === "n_step").map((c) => c.surface);
  assert.deepEqual(ground({}), ["tile", "tile"]);
  assert.deepEqual(ground({ surface: [[0, "grass"], [2, "wood"]] }), ["grass", "wood"]);
  assert.deepEqual(ground({ sfx: [[1, "n_step", { surface: "metal" }]] }), ["metal"]);
  assert.equal(cueSheet(film({ ambience: "bedroom", sfx: [[1, "n_step"]] }), 30)[0].surface, "carpet");
});

test("every space has its own reflections, with a different left and right", () => {
  const impulse = () => [0, 1].map(() => Float32Array.from({ length: RATE / 2 }, (_, i) => (i ? 0 : 1)));
  const energy = {};
  for (const name of Object.keys(ENVIRONMENTS)) {
    const [left, right] = reflections(name, impulse());
    energy[name] = left.reduce((sum, v) => sum + v * v, 0);
    assert.ok(energy[name] > 0 && Number.isFinite(energy[name]), name);
    assert.ok(left.some((v, i) => Math.abs(v - right[i]) > 1e-4), `${name} is mono`);
  }
  assert.ok(energy.kitchen > 4 * energy.garden, "a kitchen rings far more than a garden");
});

test("kitchen and indoor scenes have a room tone, stereo but not cancelling in mono", () => {
  for (const name of ["kitchen", "indoor"]) {
    const [left, right] = mix(film({ ambience: name }), 30);
    let l = 0, r = 0, both = 0;
    for (let i = RATE; i < 2 * RATE; i++) {
      l += left[i] ** 2;
      r += right[i] ** 2;
      both += ((left[i] + right[i]) / 2) ** 2;
    }
    assert.ok(Math.sqrt(l / RATE) > 0.001, `${name} is silent`);
    const correlation = (4 * both - l - r) / (2 * Math.sqrt(l * r));
    assert.ok(correlation > -0.3 && correlation < 0.9, `${name} correlation ${correlation}`);
  }
});

test("stems hold one kind of sound each and add up to the master", () => {
  const episode = film({ ambience: "living", music: [[0, "morning", 100]], sfx: [[0.2, "bruno_hmm"], [1, "n_step"], [2, "n_pop"]] });
  const master = mix(episode, 30);
  for (const name of STEMS) assert.equal(peak(master.stems[name]) > 0, name !== "narration", name);
  for (let i = 0; i < master[0].length; i += 997) {
    const sum = STEMS.reduce((total, name) => total + master.stems[name][0][i], 0);
    assert.ok(Math.abs(sum - master[0][i]) < 1e-5, `sample ${i}`);
  }
  const solo = mix({ ...episode, stems: { foley: { solo: true } } }, 30);
  assert.deepEqual(solo[0], solo.stems.foley[0]);
  assert.equal(peak(mix({ ...episode, stems: { music: { mute: true } } }, 30).stems.music), 0);
  assert.equal(peak(mix({ ...episode, stems: { music: { gain: [[0, 1], [1, 0, "linear"]] } } }, 30).stems.music, 1.1, 3), 0);
  assert.throws(() => mix({ ...episode, stems: { drums: {} } }, 30), /unknown stem/);
});

test("a licensed file replaces a synthesised voice; an unlicensed one is refused", () => {
  const dir = mkdtempSync(join(tmpdir(), "sounds-"));
  try {
    mkdirSync(join(dir, "voices"));
    const tone = Float32Array.from({ length: RATE / 4 }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / RATE) * 0.5);
    writeWav(join(dir, "voices", "bruno_hmm.wav"), [tone, tone]);
    const episode = film({ sfx: [[0, "bruno_hmm"]] });
    assert.throws(() => mix(episode, 30, { library: soundLibrary(dir) }), /source and license/);
    writeFileSync(join(dir, "licenses.json"), JSON.stringify({ "voices/bruno_hmm.wav": { source: "test tone", license: "own" } }));
    const { stems } = mix(episode, 30, { library: soundLibrary(dir) });
    assert.ok(peak(stems.vocal, 0.05, 0.2) > 0.2);
    assert.equal(peak(stems.vocal, 0.4, 3), 0, "the recorded quarter second, not the synthesised hum");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const clip = (dir, name, make) => { const side = Float32Array.from({ length: RATE / 2 }, make); writeWav(join(dir, "recordings", name), [side, side]); };

test("recordings sit on their own stems, on the cue sheet, and survive a muted music stem", () => {
  const dir = mkdtempSync(join(tmpdir(), "sounds-"));
  try {
    mkdirSync(join(dir, "recordings"));
    clip(dir, "tap.wav", (_, i) => Math.sin(i / 9) * 0.5);
    clip(dir, "room.wav", (_, i) => Math.sin(i / 40) * 0.1);
    writeFileSync(join(dir, "licenses.json"), JSON.stringify(Object.fromEntries(["tap", "room"].map((n) => [`recordings/${n}.wav`, { source: "test", license: "own" }]))));
    const recordings = [[0, "room.wav", { sound: "room", stem: "ambience", gain: 0.3, bed: true }], [1, "tap.wav", { sound: "tap", stem: "foley", gain: 1, dur: 0.2 }]];
    const episode = film({ recordings, music: [[0, "morning", 100]] }), library = soundLibrary(dir);
    const { stems } = mix(episode, 30, { library });
    assert.equal(peak(stems.foley, 0, 0.99), 0);
    assert.ok(peak(stems.foley, 1, 1.2) > 0.3);
    assert.equal(peak(stems.foley, 1.21, 3), 0, "as long as asked for");
    assert.ok(peak(stems.ambience, 0.1, 0.4) > 0.05 && peak(stems.ambience, 2.5, 2.8) > 0.05, "a short room loops through the scene");
    assert.deepEqual(cueSheet(episode, 30).map((c) => [c.sound, c.stem]), [["room", "ambience"], ["tap", "foley"]]);
    const muted = mix({ ...episode, stems: { music: { mute: true } } }, 30, { library });
    assert.ok(peak(muted, 1, 1.2) > 0.3);
    assert.throws(() => cueSheet(film({ recordings: [[0, "tap.wav", { stem: "music", dur: 1 }]] }), 30), /other than music/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("TAP-01 and TAP-02: no sound effect is on the music stem and nothing goes silent without it", async () => {
  for (const id of ["tap-01", "tap-02"]) {
    const episode = await loadEpisode(id, 30, { endcard: false });
    for (const { scene } of episode.scenes) for (const [, mood] of scene.music) assert.ok(MOODS.includes(mood), mood);
    const sheet = cueSheet(episode, 30), stems = new Set(sheet.map((c) => c.stem));
    assert.ok(sheet.filter((c) => c.file).length > 100 && !stems.has("music"));
    for (const name of ["vocal", "foley", "sfx", "ambience"]) assert.ok(stems.has(name), `${id} ${name}`);
    assert.ok(quietWithoutMusic(mix(episode, 30).stems).seconds < 0.5, id);
  }
});

test("TAP-02: the juice is heard exactly while it runs, and one pour ends before the next", async () => {
  const episode = await loadEpisode("tap-02", 30, { endcard: false }), [a, b] = cueSheet(episode, 30).filter((c) => c.sound === "pour");
  const { scene, start } = episode.scenes[3], runs = scene.props.find((p) => p.id === "jug");
  const pouring = (t) => ["cupA", "cupB"].some((id) => { const p = scene.props.find((q) => q.id === id); return p.at(t + 1 / 30).level > p.at(t).level + 0.002; });
  for (const cue of [a, b]) {
    const t = cue.time - start / 30;
    assert.ok(pouring(t + 0.2) && pouring(t + cue.dur - 0.15), "juice rises while it sounds");
    assert.ok(!pouring(t - 0.1) && !pouring(t + cue.dur + 0.12));
  }
  assert.ok(a.time + a.dur < b.time);
  assert.ok(runs);
});

test("mastering lowers the ceiling until the coded file is under the limit, then stops or gives up", async () => {
  // A stand-in coder whose peaks come out 2.6 dB over the ceiling.
  const settings = [];
  const encode = async (filter) => settings.push(-Math.log10(1 / Number(filter.match(/limit=([\d.]+)/)[1])) * 20);
  const measure = async (file) => (file === "in.wav" ? { I: -22, TP: -4, LRA: 6 } : { I: -16.1, TP: Math.round((settings.at(-1) + 2.6) * 10) / 10, LRA: 6 });
  const done = await master("in.wav", "out.m4a", undefined, { encode, measure });
  assert.ok(done.TP <= -1 && done.attempts.length === 2, JSON.stringify(done.attempts));
  assert.ok(done.attempts[1].ceiling < done.attempts[0].ceiling);
  const hopeless = async (file) => ({ I: file === "in.wav" ? -22 : -16, TP: 0.5, LRA: 6 });
  await assert.rejects(master("in.wav", "out.m4a", undefined, { encode, measure: hopeless }), /mastering failed after 5 attempts/);
});

test("feelings choose music that changes on the beat and can fall silent", () => {
  const cues = score([[0, "calm"], [4.2, "curious"], [9, null], [10, "success"]], { end: 14 });
  assert.deepEqual(cues.map((c) => c[1]), ["morning", "sneaky", "party"]);
  const beat = 60 / 88;
  assert.ok(Math.abs(cues[1][0] / beat - Math.round(cues[1][0] / beat)) < 0.01);
  assert.ok(cues[1][3].to < 9.4 && cues[2][3].to === 14);
  assert.equal(score([[0, "calm"], [4.2, "oops", { sync: true }]])[1][0], 4.2);
  for (const [mood, bpm] of Object.values(FEELINGS)) assert.ok(moodMusic(mood, bpm, RATE * 2).some((v) => Math.abs(v) > 0.05), mood);
  assert.throws(() => score([[0, "bored"]]), /unknown feeling/);
});
