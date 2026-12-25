// Integration tests with the installed Chrome and FFmpeg. Uses a throwaway episode.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config, tools, run } from "../pipeline/env.mjs";
import { render, segmentJobs, renderSlot, renderSegment, drawInOrder } from "../pipeline/render.mjs";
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
  rmSync(join(ROOT, "cache", "qa"), { recursive: true, force: true });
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

test("Quick Sync failure falls back to libx264", async () => {
  const saved = config.quality.h264_qsv;
  config.quality.h264_qsv = "not-a-number";
  try {
    const r = await render(ID, { profile: "preview", encoder: "h264_qsv", log: quiet });
    assert.equal(r.encoder, "libx264");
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

test("rendered video declares Rec.709 and keeps the drawn colours", async () => {
  const path = join(dir, "scenes", "swatch.js"), file = join(ROOT, "output", `${ID}-swatch.mp4`);
  // BRUNO, BIBI and primary patches.
  const patches = ["#bd824e", "#48a99a", "#9b83c9", "#d47e9e", "#ff0000", "#00ff00", "#0000ff", "#808080"];
  writeFileSync(path, `export default { duration: 1, light: false, draw({ c }) { ${JSON.stringify(patches)}.forEach((colour, i) => { c.fillStyle = colour; c.fillRect((i % 4) * 480, Math.floor(i / 4) * 540, 480, 540); }); } };\n`);
  for (const encoder of ["libx264", "h264_qsv"]) {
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
  }
});

for (const [fault, args, check] of [
  ["black frames", ["-vf", "drawbox=color=black:t=fill:enable='between(t,8,8.5)'", "-c:a", "copy"], "no unintended black frames"],
  ["a frozen picture", ["-vf", "loop=loop=45:size=1:start=300,setpts=N/30/TB", "-frames:v", "690", "-c:a", "copy"], "no frozen picture"],
  ["a colour shift", ["-vf", "hue=h=40", "-c:a", "copy"], "frames match source (colour/timeline)"],
  ["missing colour metadata", ["-vf", "setparams=color_primaries=unknown:color_trc=unknown", "-c:v", "libx264", "-c:a", "copy"], "colour metadata"],
  ["muted audio", ["-af", "volume=0", "-c:v", "copy"], "audio present and normalised"],
  ["late audio", ["-af", "adelay=40:all=1", "-c:v", "copy"], "audio/timeline sync"],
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
