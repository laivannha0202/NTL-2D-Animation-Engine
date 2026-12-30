// LỖI 06 / T06 again, without rendering a film: the leaf transition of TAP-01 as a clip under two
// seconds, and the contacts of the three episodes from their cue sheets and short mixes.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config, run, tools } from "../../pipeline/env.mjs";
import { loadEpisode } from "../../pipeline/episode.mjs";
import { inspect } from "../../pipeline/check.mjs";
import { RATE, cueSheet, mix, solo, writeWav } from "../../pipeline/audio.mjs";
import { measureContacts } from "../../pipeline/qa.mjs";
import { openRenderer } from "../../pipeline/chrome.mjs";
import { startEncoder } from "../../pipeline/render.mjs";
import { transitionOf } from "../../src/engine/stage.js";

const work = mkdtempSync(join(tmpdir(), "ntl-contact-"));
after(() => rmSync(work, { recursive: true, force: true }));
const PROFILES = ["full", "vertical"];
const films = new Map();
const film = async (id, profile = "full") => {
  const key = `${id}/${profile}`;
  if (!films.has(key)) films.set(key, loadEpisode(id, config.fps, { profile, endcard: false }));
  return films.get(key);
};
// One scene as a film of its own: all a short mix needs.
const only = (episode, name) => { const entry = episode.scenes.find((s) => s.name === name); return { ...episode, scenes: [{ ...entry, start: 0 }], frames: entry.frames }; };
const ffmpeg = (args) => run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args]);

// The mix of `episode` through AAC and back, then every contact followed into it.
async function coded(episode) {
  const fps = episode.fps, wav = join(work, "mix.wav"), aac = join(work, "mix.m4a"), raw = join(work, "mix.f32"), master = mix(episode, fps);
  writeWav(wav, master);
  await ffmpeg(["-i", wav, "-c:a", "aac", "-b:a", "192k", aac]);
  await ffmpeg(["-i", aac, "-ac", "2", "-ar", String(RATE), "-f", "f32le", raw]);
  const bytes = readFileSync(raw), all = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length >> 2), n = all.length >> 1;
  const mono = (sides) => Object.assign(Float32Array.from(sides[0], (v, i) => (v + sides[1][i]) / 2), { sides });
  const out = mono([0, 1].map((c) => Float32Array.from({ length: n }, (_, i) => all[2 * i + c])));
  const cues = cueSheet(episode, fps);
  return measureContacts(episode, fps, cues, { out, ref: mono(master), own: solo(episode, fps, (c) => c.contacts?.length) });
}

const heard = async (id, scene, wanted) => {
  for (const profile of PROFILES) {
    const rows = (await coded(only(await film(id, profile), scene))).filter((r) => wanted(r.contact));
    assert.ok(rows.length, `${id} ${scene} ${profile}: no such contact`);
    for (const r of rows) assert.equal(r.bad, null, `${id} ${profile} ${r.contact}: ${r.bad}`);
    for (const r of rows) assert.ok(Math.abs(r.frames) <= 1 + 1e-6, `${id} ${profile} ${r.contact}: ${r.frames.toFixed(2)} frames from its sound`);
  }
};

test("TAP-01: broom and bucket are heard on the frame and the side they are seen, after AAC", async () => {
  await heard("tap-01", "s01-quet", (c) => c.startsWith("broom/"));
  await heard("tap-01", "s02-up-xo", (c) => c.startsWith("pail/"));
  await heard("tap-01", "s03-gio-xoay", (c) => /^(broom|pail)\//.test(c));
});

test("TAP-02: the two cups touch with one clink, on the frame and on the side of each format", async () => {
  await heard("tap-02", "s04-pipo-mo", (c) => /^cup[AB]\//.test(c));
  for (const profile of PROFILES) {
    const episode = await film("tap-02", profile), clinks = cueSheet(episode, episode.fps).filter((c) => c.sound === "clink");
    assert.equal(clinks.length, 1, profile);
  }
});

test("TAP-03: nine books fall to five sounds of one crash, none further than a frame", async () => {
  await heard("tap-03", "s02-chong-sach", (c) => c.startsWith("book"));
  const episode = await film("tap-03"), entry = episode.scenes.find((s) => s.name === "s02-chong-sach");
  const books = entry.scene.props.filter((p) => /^book\d$/.test(p.id)).flatMap((p) => p.contacts);
  assert.equal(books.length, 9);
  const sounds = cueSheet(episode, episode.fps).filter((c) => c.contacts?.includes("crash"));
  assert.equal(sounds.length, 5);
  for (const c of books) assert.ok(Math.min(...sounds.map((s) => Math.abs(s.time - (entry.start / episode.fps + c.t)))) <= 1 / episode.fps, c.id);
});

test("TAP-01: the whirl of the broom starts on its moment, not after the recording's own silence", async () => {
  const episode = only(await film("tap-01"), "s03-gio-xoay"), fps = episode.fps;
  const whirl = cueSheet(episode, fps).find((c) => c.sound === "whirl");
  assert.ok(whirl, "no whirl on the cue sheet");
  const alone = solo(episode, fps, (c) => c.id === whirl.id), peak = Math.max(...alone.map((side) => side.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const first = alone[0].findIndex((v, i) => Math.max(Math.abs(v), Math.abs(alone[1][i])) > peak * 0.1);
  const late = first / RATE - whirl.time;
  assert.ok(peak > 0.01 && Math.abs(late) <= 0.1, `the whirl is heard ${(late * 1000).toFixed(0)} ms after its cue`);
});

test("sides follow the picture of the format: no contact is heard from the wrong side", async () => {
  for (const id of ["tap-01", "tap-02", "tap-03"]) for (const profile of PROFILES) {
    const wrong = (await inspect(id, { profile })).filter((i) => i.category === "contact-side" || i.category === "contact-sound");
    assert.deepEqual(wrong.map((i) => `${i.scene} ${i.prop} ${i.actual}`), [], `${id} ${profile}`);
  }
  // The same contact seen in another place in the tall picture is panned there.
  const pans = await Promise.all(PROFILES.map(async (profile) => { const e = await film("tap-01", profile); return cueSheet(e, e.fps).filter((c) => c.contacts?.length).map((c) => c.pan ?? 0); }));
  assert.equal(pans[0].length, pans[1].length);
  assert.ok(pans[0].some((pan, i) => Math.abs(pan - pans[1][i]) > 0.05), "portrait uses the landscape panning");
});

test("TAP-01 leaf transition: the frames across the cut survive coding (PSNR >= 30 dB, the QA limit)", async () => {
  const size = config.profiles.preview, episode = await film("tap-01", "preview"), fps = episode.fps;
  const at = episode.scenes.findIndex((s) => s.name === "s05-chiec-la-nua"), [before, after_] = [episode.scenes[at - 1], episode.scenes[at]];
  const n = Math.ceil(transitionOf(after_.scene.transitionIn).duration * fps);
  assert.ok((2 * n) / fps <= 3, "a technical clip stays under three seconds");
  const file = join(work, "leaves.mp4"), renderer = await openRenderer(), refs = [];
  const enc = startEncoder(file, "libx264", fps, { fast: true });
  try {
    for (const [entry, from] of [[before, before.frames - n], [after_, 0]]) {
      await renderer.load(entry.path, size.width, size.height, fps, entry.extra);
      for (let i = from; i < from + n; i++) {
        await enc.write(await renderer.frame(i, "jpeg"));
        const ref = join(work, `ref-${String(refs.length).padStart(3, "0")}.png`);
        writeFileSync(ref, await renderer.frame(i));
        refs.push(ref);
      }
    }
    await enc.end();
  } finally {
    await renderer.close();
  }
  const log = join(work, "psnr.log");
  await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-i", file, "-framerate", String(fps), "-i", join(work, "ref-%03d.png"),
    "-filter_complex", "[0:v]scale=in_color_matrix=bt709:in_range=tv,format=rgb24,settb=1/1000,setpts=N[x];[1:v]format=rgb24,settb=1/1000,setpts=N[y];[x][y]psnr=stats_file=psnr.log", "-f", "null", "-"], { cwd: work });
  const values = [...readFileSync(log, "utf8").matchAll(/psnr_avg:([\d.]+|inf)/g)].map((m) => (m[1] === "inf" ? 99 : Number(m[1])));
  assert.equal(values.length, 2 * n);
  const worst = Math.min(...values);
  console.log(`leaf transition: ${values.length} frames, worst ${worst.toFixed(2)} dB at frame ${values.indexOf(worst)}`);
  assert.ok(worst >= 30, `${worst.toFixed(2)} dB`);
});
