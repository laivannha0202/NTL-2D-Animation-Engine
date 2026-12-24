// Integration tests with the installed Chrome and FFmpeg. Uses a throwaway episode.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config, tools, run } from "../pipeline/env.mjs";
import { render, segmentJobs } from "../pipeline/render.mjs";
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
before(() => { cleanup(); cpSync(join(ROOT, "episodes", "ep001-qua-tao"), dir, { recursive: true }); });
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

for (const [fault, args, check] of [
  ["black frames", ["-vf", "drawbox=color=black:t=fill:enable='between(t,8,8.5)'", "-c:a", "copy"], "no unintended black frames"],
  ["a frozen picture", ["-vf", "loop=loop=45:size=1:start=300,setpts=N/30/TB", "-frames:v", "690", "-c:a", "copy"], "no frozen picture"],
  ["a colour shift", ["-vf", "hue=h=40", "-c:a", "copy"], "frames match source (colour/timeline)"],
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
