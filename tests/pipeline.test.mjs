// Integration tests with the installed Chrome and FFmpeg. Uses a throwaway episode.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { ENCODERS, ROOT, chromeCandidates, config, encoderStatus, liveChildren, pickEncoder, tools, run } from "../pipeline/env.mjs";
import { EncoderError, cachedSegment, render, segmentJobs, renderSlot, renderSegment, drawInOrder, startEncoder, sweepPartials } from "../pipeline/render.mjs";
import { qa } from "../pipeline/qa.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { openRenderer } from "../pipeline/chrome.mjs";

const ID = "zz-test";
const dir = join(ROOT, "episodes", ID);
const scene = (n) => join(dir, "scenes", `${n}.js`);
const quiet = () => {};
const cleanup = () => {
  rmSync(dir, { recursive: true, force: true });
  rmSync(join(ROOT, "cache", "segments", ID), { recursive: true, force: true });
  for (const f of readdirSync(join(ROOT, "output"))) if (f.startsWith(ID)) rmSync(join(ROOT, "output", f));
};
before(() => {
  // A fresh clone has no output folder yet (git ignores it).
  mkdirSync(join(ROOT, "output"), { recursive: true });
  cleanup();
  cpSync(join(ROOT, "episodes", "ep001-qua-tao"), dir, { recursive: true });
});
after(cleanup);

let good;

test("preview render passes QA", async () => {
  const r = await render(ID, { profile: "preview", log: quiet });
  assert.equal(r.rendered, 4);
  good = r.file;
  const report = await qa(ID, { profile: "preview" });
  assert.deepEqual(report.checks.filter((c) => !c.pass), []);
});

test("unchanged scenes come from cache; only the edited scene is rendered again", async () => {
  assert.equal((await render(ID, { profile: "preview", log: quiet })).rendered, 0);
  writeFileSync(scene("s02-nhay-hut"), readFileSync(scene("s02-nhay-hut"), "utf8") + "\n// edited\n");
  assert.equal((await render(ID, { profile: "preview", log: quiet })).rendered, 1);
});

test("a shared asset invalidates exactly the scenes that import it", async () => {
  const before = segmentJobs(await loadEpisode(ID, config.fps), "preview", "libx264", config.fps).map((j) => j.file);
  const asset = join(ROOT, "src", "assets", "characters", "ti.js");
  const original = readFileSync(asset);
  let afterEdit;
  try {
    writeFileSync(asset, Buffer.concat([original, Buffer.from("\n// probe\n")]));
    afterEdit = segmentJobs(await loadEpisode(ID, config.fps), "preview", "libx264", config.fps).map((j) => j.file);
  } finally {
    writeFileSync(asset, original);
  }
  assert.deepEqual(before.map((f, i) => f !== afterEdit[i]), [false, false, true, true]);
});

test("a failed render leaves no reusable partial and the next run resumes", async () => {
  const path = scene("s03-ti-ni");
  const original = readFileSync(path, "utf8");
  writeFileSync(path, original.replace("draw(g, t) {", "draw(g, t) {\n    if (t > 2) throw new Error('injected failure');"));
  // Scene modules are cached per Node process, so load the broken one in a child process.
  await assert.rejects(run(process.execPath, [join(ROOT, "pipeline", "cli.mjs"), "preview", ID]), /injected failure/);
  const left = readdirSync(join(ROOT, "cache", "segments", ID, "preview"));
  assert.ok(!left.some((f) => f.includes("partial")), left.join());
  writeFileSync(path, original);
  assert.equal((await render(ID, { profile: "preview", log: quiet })).rendered, 0, "good segments are still cached");
});

test("a scene error ends FFmpeg and Chrome at once instead of leaving them waiting", async () => {
  const path = join(dir, "scenes", "broken.js"), file = join(ROOT, "output", `${ID}-broken-scene.mp4`);
  writeFileSync(path, "export default { duration: 3, light: false, draw({ c }, t) { if (t > 0.5) throw new Error('injected failure'); c.fillStyle = '#fff'; c.fillRect(0, 0, 1920, 1080); } };\n");
  const slots = [renderSlot(), renderSlot()], t0 = performance.now(), before = liveChildren();
  await assert.rejects(renderSegment(slots, { path, frames: 90, file }, config.profiles.preview, 30, "libx264"), /injected failure/);
  await Promise.all(slots.map((s) => s.close()));
  assert.ok(performance.now() - t0 < 20000, "stopped promptly");
  assert.equal(liveChildren(), before, "no helper process is left");
  assert.ok(!readdirSync(join(ROOT, "output")).some((f) => f.startsWith(`${ID}-broken-scene`)));
});

test("an encoder over its time limit is given up on and ended, not waited for", async () => {
  const file = join(ROOT, "output", `${ID}-stall.mp4`), enc = startEncoder(file, "libx264", 30, { timeout: 0.001 });
  await assert.rejects(enc.end(), (error) => error instanceof EncoderError && /stalled/.test(error.message));
  await enc.abort();
  assert.throws(() => process.kill(enc.pid, 0), "the process is gone");
  rmSync(file, { force: true });
});

test("a damaged or unsealed segment is rendered again, never reused", async () => {
  const [job] = segmentJobs(await loadEpisode(ID, config.fps), "preview", pickEncoder(), config.fps);
  assert.ok(cachedSegment(job.file));
  const whole = readFileSync(job.file);
  writeFileSync(job.file, whole.subarray(0, whole.length >> 1));
  assert.equal(cachedSegment(job.file), false, "cut short");
  assert.equal((await render(ID, { profile: "preview", log: quiet })).rendered, 1);
  assert.ok(cachedSegment(job.file));
  rmSync(`${job.file}.sha256`);
  assert.equal(cachedSegment(job.file), false, "no seal");
  assert.equal((await render(ID, { profile: "preview", log: quiet })).rendered, 1);
});

test("partial files of dead runs are swept; those of a live one are left alone", async () => {
  const folder = join(ROOT, "cache", "segments", ID, "sweep"), other = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"]);
  try {
    mkdirSync(folder, { recursive: true });
    const long = new Date(Date.now() - 3600e3), young = "e.999999.partial.mp4";
    for (const name of ["a.999999.partial.mp4", `b.${other.pid}.partial.mp4`, "c.partial.mp4", "d.mp4", young]) { writeFileSync(join(folder, name), "x"); if (name !== young) utimesSync(join(folder, name), long, long); }
    assert.equal(sweepPartials(folder), 2);
    // A process that cannot be seen may be in another container: its fresh file stays too.
    assert.deepEqual(readdirSync(folder).sort(), [`b.${other.pid}.partial.mp4`, "d.mp4", young]);
  } finally {
    other.kill();
  }
});

test("an interrupted render resumes from the scenes it had finished", async () => {
  rmSync(join(ROOT, "cache", "segments", ID, "preview"), { recursive: true, force: true });
  const child = spawn(process.execPath, [join(ROOT, "pipeline", "cli.mjs"), "preview", ID, "--workers", "2"], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  await new Promise((ok, no) => { child.stdout.on("data", (d) => String(d).includes("rendered") && ok()); child.on("exit", () => no(new Error("finished too early"))); });
  child.removeAllListeners("exit");
  const gone = new Promise((ok) => child.once("exit", ok));
  child.kill("SIGKILL");
  await gone;
  const r = await render(ID, { profile: "preview", log: quiet });
  assert.ok(r.rendered < 4, `${r.rendered} scenes rendered again`);
  assert.ok(!readdirSync(join(ROOT, "cache", "segments", ID, "preview")).some((f) => f.includes("partial")));
});

test("Chrome is looked for where each system keeps it", () => {
  assert.ok(chromeCandidates("win32", { PROGRAMFILES: "C:\\P" }).every((p) => p.endsWith("chrome.exe")));
  const linux = chromeCandidates("linux", { PATH: "/a:/b" });
  assert.ok(linux.includes("/a/google-chrome-stable") && linux.includes("/usr/bin/chromium"));
});

test("Quick Sync failure falls back to a working encoder", async () => {
  const saved = config.quality.h264_qsv;
  config.quality.h264_qsv = "not-a-number";
  try {
    const r = await render(ID, { profile: "preview", encoder: "h264_qsv", log: quiet });
    assert.notEqual(r.encoder, "h264_qsv");
    assert.equal(r.encoder, ENCODERS.slice(1).find((e) => encoderStatus(e).ok));
  } finally {
    config.quality.h264_qsv = saved;
  }
});

test("frames are deterministic regardless of render order", async () => {
  const r = await openRenderer();
  try {
    await r.load(scene("s04-chia-doi"), 640, 360, 30);
    const first = await r.frame(100);
    await r.frame(7);
    assert.ok(first.equals(await r.frame(100)));
  } finally {
    await r.close();
  }
});

test("a sprite effect does not change how later frames are rasterised", async () => {
  const path = join(dir, "scenes", "sparks.js");
  const draw = join(ROOT, "src", "engine", "draw.js").replaceAll("\\", "/");
  writeFileSync(path, `import { dizzyStars } from "file:///${draw}";
export default { duration: 2, draw({ c }, t) {
  c.strokeStyle = "#543"; c.lineWidth = 7;
  for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(960 + i * 3, 540, 40 + i * 7, i, i + 4); c.stroke(); }
  if (t > 0.5) dizzyStars(c, 960, 300, t);
} };
`);
  const r = await openRenderer();
  try {
    await r.load(path, 1920, 1080, 30);
    const before = await r.frame(1);
    await r.frame(30);
    assert.ok(before.equals(await r.frame(1)));
  } finally {
    await r.close();
  }
});

test("several workers give the same file as one, frame for frame", async () => {
  const path = scene("s04-chia-doi"), size = config.profiles.preview;
  const outputs = [];
  for (const workers of [1, 3]) {
    const slots = Array.from({ length: workers }, () => renderSlot());
    const file = join(ROOT, "output", `${ID}-w${workers}.mp4`);
    try {
      await renderSegment(slots, { path, frames: 130, file }, size, 30, "libx264");
    } finally {
      await Promise.all(slots.map((s) => s.close()));
    }
    // Decoded checksum and timestamp of every frame.
    outputs.push((await run(tools().ffmpeg, ["-v", "error", "-i", file, "-f", "framemd5", "-"])).out);
  }
  assert.equal(outputs[0].split("\n").filter((l) => l && !l.startsWith("#")).length, 130);
  assert.equal(outputs[1], outputs[0]);
});

test("a crashed browser is replaced and no frame is lost, repeated or reordered", async () => {
  let opened = 0;
  // Stand-in browsers: the first one dies on its third frame.
  const open = async () => {
    const id = opened++;
    let drawn = 0, dead = false;
    return {
      get dead() { return dead; },
      load: async () => {},
      frame: async (i) => {
        await new Promise((ok) => setTimeout(ok, (i * 7) % 5));
        if (id === 0 && ++drawn === 3) { dead = true; throw new Error("Chrome exited (1)"); }
        return i;
      },
      close: async () => {},
    };
  };
  const seen = [];
  await drawInOrder([renderSlot(open), renderSlot(open)], "scene.js", 60, { width: 1, height: 1 }, 30, async (f) => seen.push(f));
  assert.deepEqual(seen, Array.from({ length: 60 }, (_, i) => i));
  assert.equal(opened, 3);
});

for (const encoder of ENCODERS) test(`${encoder}: video declares Rec.709 and keeps the drawn colours`, async (t) => {
  // libx264 is always checked; a hardware encoder only where the machine can run it.
  const { ok, reason } = encoderStatus(encoder);
  if (!ok && encoder !== "libx264") return t.skip(`SKIPPED: ${encoder} cannot run here: ${reason}`);
  const path = join(dir, "scenes", "swatch.js"), file = join(ROOT, "output", `${ID}-swatch.mp4`);
  // BRUNO, BIBI and primary patches.
  const patches = ["#bd824e", "#48a99a", "#9b83c9", "#d47e9e", "#ff0000", "#00ff00", "#0000ff", "#808080"];
  writeFileSync(path, `export default { duration: 1, light: false, draw({ c }) { ${JSON.stringify(patches)}.forEach((colour, i) => { c.fillStyle = colour; c.fillRect((i % 4) * 480, Math.floor(i / 4) * 540, 480, 540); }); } };\n`);
  const slots = [renderSlot()];
  try {
    await renderSegment(slots, { path, frames: 10, file }, config.profiles.preview, 30, encoder);
  } finally {
    await slots[0].close();
  }
  const [v] = JSON.parse((await run(tools().ffprobe, ["-v", "error", "-show_streams", "-of", "json", file])).out).streams;
  assert.deepEqual([v.color_primaries, v.color_transfer, v.color_space, v.color_range, v.pix_fmt], ["bt709", "bt709", "bt709", "tv", "yuv420p"], encoder);
  const raw = join(ROOT, "output", `${ID}-swatch.rgb`);
  await run(tools().ffmpeg, ["-v", "error", "-y", "-i", file, "-frames:v", "1", "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", "-f", "rawvideo", raw]);
  const rgb = readFileSync(raw);
  patches.forEach((colour, i) => {
    const at = ((Math.floor(i / 4) * 180 + 90) * 640 + (i % 4) * 160 + 80) * 3;
    const want = [1, 3, 5].map((o) => parseInt(colour.slice(o, o + 2), 16));
    // Rounding through JPEG and 8-bit video is a few levels; a wrong matrix or range is 15+.
    want.forEach((value, channel) => assert.ok(Math.abs(rgb[at + channel] - value) <= 8, `${encoder} ${colour}: ${[...rgb.subarray(at, at + 3)]}`));
  });
});

for (const [fault, args, check] of [
  ["black frames", ["-vf", "drawbox=color=black:t=fill:enable='between(t,8,8.5)'", "-c:a", "copy"], "no unintended black frames"],
  ["a frozen picture", ["-vf", "loop=loop=45:size=1:start=300,setpts=N/30/TB", "-frames:v", "690", "-c:a", "copy"], "no frozen picture"],
  ["a colour shift", ["-vf", "hue=h=40", "-c:a", "copy"], "frames match source (colour/timeline)"],
  ["missing colour metadata", ["-vf", "setparams=color_primaries=unknown:color_trc=unknown", "-c:v", "libx264", "-c:a", "copy"], "colour metadata"],
  ["muted audio", ["-af", "volume=0", "-c:v", "copy"], "audio present and normalised"],
  ["late audio", ["-af", "adelay=40:all=1", "-c:v", "copy"], "audio/timeline sync"],
  ["sound that slips only near the end", ["-filter_complex", "[0:a]asplit[a][b];[a]atrim=0:15[x];[b]atrim=15,asetpts=PTS-STARTPTS,adelay=45:all=1[y];[x][y]concat=n=2:v=0:a=1[o]", "-map", "0:v", "-map", "[o]", "-c:v", "copy"], "audio/timeline sync"],
  ["a hole in the sound", ["-af", "volume=0:enable='between(t,6,7.6)'", "-c:v", "copy"], "no dropouts"],
  ["a flash", ["-vf", "drawbox=color=white:t=fill:enable='between(t,6,6.04)'", "-c:a", "copy"], "no flashes"],
]) {
  test(`QA detects ${fault}`, async () => {
    const broken = join(ROOT, "output", `${ID}-broken.mp4`);
    await run(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", good, ...args, broken]);
    const report = await qa(ID, { profile: "preview", file: broken });
    assert.equal(report.checks.find((c) => c.name === check).pass, false, JSON.stringify(report.checks));
  });
}

test("portrait render passes QA", async () => {
  await render(ID, { profile: "vertical", log: quiet });
  const report = await qa(ID, { profile: "vertical" });
  assert.deepEqual(report.checks.filter((c) => !c.pass), []);
});
