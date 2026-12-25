// Comedy layer, demo pair, catalogs, skill and episode template.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { ROOT, run } from "../pipeline/env.mjs";
import { loadEpisode } from "../pipeline/episode.mjs";
import { framingProblems } from "../pipeline/qa.mjs";
import { openRenderer } from "../pipeline/chrome.mjs";
import { measureScene } from "../pipeline/motion-check.mjs";
import { DOCS, rendered } from "../pipeline/catalog.mjs";
import { C, FX, LIMITS, VOCAL, drawFx, smearWeight, timeWarp } from "../src/story/comedy.js";
import { scene } from "../src/story/director.js";
import { SFX } from "../pipeline/audio.mjs";
import { CAST } from "../src/assets/characters/cast.js";
import { yard } from "../src/assets/environments/sets.js";

const times = (from, to, step = 1 / 120) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

test("comedy acts keep volume, stay inside each character's limits and recover", () => {
  for (const ch of CAST) {
    const [low, high] = ch.limits.squash;
    for (const [name, factory] of Object.entries(C)) {
      const act = factory(), end = name === "doubleTake" ? 1.6 : 1.3;
      for (const t of times(0, end - 0.001)) {
        const { sx = 1, sy = 1 } = act(ch, t, 0, end, { yaw: 1 });
        assert.ok(sy >= low - 1e-9 && sy <= high + 1e-9, `${ch.id} ${name} sy ${sy} at ${t}`);
        assert.ok(Math.abs(sx * sx * sy - 1) < 1e-9, `${ch.id} ${name} volume at ${t}`);
      }
      const rest = act(ch, end - 0.001, 0, end, { yaw: 1 });
      assert.ok(Math.abs((rest.sy ?? 1) - 1) < 0.02 && Math.abs(rest.eyePop ?? 0) < 0.02 && Math.abs(rest.lift ?? 0) < 1, `${ch.id} ${name} does not recover`);
    }
  }
});

test("every character has a startled voice that exists", () => {
  for (const ch of CAST) assert.ok(SFX[VOCAL[ch.id]], ch.id);
});

test("smears and dust end on time", () => {
  assert.ok(smearWeight(1.15, 1, 9) > 0.9);
  assert.equal(smearWeight(1 + LIMITS.smear + 1e-6, 1, 9), 0);
  for (const [kind, { life }] of Object.entries(FX)) {
    assert.ok(life <= LIMITS.particle, kind);
    let painted = 0;
    const c = new Proxy({}, { get: (_, key) => (typeof key === "string" ? () => painted++ : undefined), set: () => true });
    drawFx(c, kind, 0, 880, life / 2);
    assert.ok(painted > 0, `${kind} draws nothing`);
    painted = 0;
    drawFx(c, kind, 0, 880, life);
    drawFx(c, kind, 0, 880, -0.01);
    assert.equal(painted, 0, `${kind} outlives ${life}s`);
  }
});

test("impact hold stops the action briefly, then catches up without a jump", () => {
  const time = timeWarp([[2, 5]]);
  for (const t of times(2, 2 + LIMITS.hold)) assert.equal(time.warp(t), 2);
  let previous = time.warp(1.5);
  for (const t of times(1.5, 4, 1 / 600)) {
    const now = time.warp(t);
    assert.ok(now >= previous && now - previous <= (4 / 3) / 600 + 1e-9, `jump at ${t}`);
    previous = now;
  }
  assert.ok(Math.abs(time.warp(2 + 4 * LIMITS.hold) - (2 + 4 * LIMITS.hold)) < 1e-9);
  for (const at of [1, 2, 2.1, 2.7, 3]) assert.ok(Math.abs(time.warp(time.unwarp(at)) - at) < 1e-9, `event ${at}`);
});

test("eye pop widens the eyes within the cap, leaves the design alone and ends", () => {
  const s = scene({ id: "t", duration: 3, set: yard, shots: [{ t: 0, x: 960, y: 540, zoom: 1 }], cast: [{ who: "bruno", x: 960, face: "panic", acts: [[0.5, 1.8, C.eyePop()]] }] });
  const rest = s.actor("bruno", 0.2).face.size;
  const sizes = times(0, 2.9, 1 / 30).map((t) => s.actor("bruno", t).face.size);
  assert.ok(Math.max(...sizes) > rest * 1.1);
  assert.ok(Math.max(...sizes) <= LIMITS.eyeSize);
  assert.equal(s.actor("bruno", 2.5).face.size, rest);
});

test("a run that ends in a standstill does not snap the arms", () => {
  const s = scene({ id: "t", duration: 3, set: yard, shots: [{ t: 0, x: 960, y: 540, zoom: 1 }], cast: [{ who: "bruno", x: [[0, -380], [1, 120], [2.3, 1470, "inQuad"], [3, 1470]] }] });
  const [{ worst }] = measureScene(s);
  // In arm lengths: 60 px on BRUNO.
  assert.ok(worst.hand[0] < 0.58, `hand moved ${worst.hand[0]} arm lengths at ${worst.hand[1]}s`);
});

test("demo: effects carry exactly their own sounds, on the frame they are seen", async () => {
  const [{ scene: demo }] = (await loadEpisode("comedy-after", 60)).scenes;
  const at = (sound) => demo.sfx.filter(([, s]) => s === sound).map(([t]) => t);
  const bump = 10.6;
  assert.equal(at("n_skid").length, 1);
  assert.deepEqual(at("n_thud").filter((t) => Math.abs(t - bump) < 0.1), [bump], "one thud on the hit");
  assert.equal(at("bruno_gasp").length, 2, "double take and take");
  assert.equal(at("koko_gasp").length, 1, "delayed reaction");
  // Pose is frozen through the hold while the picture time moves on.
  assert.deepEqual(demo.actor("bruno", bump + 0.05).pose, demo.actor("bruno", bump + 0.13).pose);
});

test("demo: bones, limits and framing hold in both formats; eyes follow the object", async () => {
  for (const id of ["comedy-before", "comedy-after"]) {
    const episode = await loadEpisode(id, 60);
    for (const row of measureScene(episode.scenes[0].scene)) {
      assert.equal(row.boneError, 0, `${id} ${row.id}`);
      assert.equal(row.limitFrames, 0, `${id} ${row.id}`);
    }
    for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
      assert.deepEqual(framingProblems(episode, size, 60).lost, [], `${id} ${size.width}x${size.height}`);
    }
  }
  const [{ scene: demo }] = (await loadEpisode("comedy-after", 60)).scenes;
  // The car rolls in from the left of BRUNO, then stops to his right.
  assert.ok(demo.actor("bruno", 3.3).pose.look[0] < -0.2);
  assert.ok(demo.actor("bruno", 5).pose.look[0] > 0.2);
});

test("catalogs match the code", () => {
  for (const [file, block] of DOCS) assert.equal(rendered(file, block), readFileSync(join(ROOT, file), "utf8").replaceAll("\r\n", "\n"), `run \`npm run catalog\` (${file})`);
});

test("skill: discoverable layout and no dead references", () => {
  const dir = join(ROOT, ".agents", "skills", "ntl-2d-production");
  const text = readFileSync(join(dir, "SKILL.md"), "utf8").replaceAll("\r\n", "\n");
  const [, head] = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.match(head, /^name: ntl-2d-production$/m);
  assert.match(head, /^description: .{40,}/m);
  for (const [, ref] of text.matchAll(/skill:\/\/ntl-2d-production\/([\w./-]+\.md)/g)) assert.ok(existsSync(join(dir, ref)), ref);
  for (const [, path] of text.matchAll(/`((?:[\w.-]+\/)*[\w-]+\.(?:md|json|js|mjs))`/g)) {
    // Files the commands write (ignored by git) are not there in a fresh clone.
    assert.ok(path.includes("<") || /^(cache|output|renders)\//.test(path) || existsSync(join(ROOT, path)), path);
  }
});

const TEMPLATE = "zz-template";
const clean = () => {
  for (const d of [join("episodes", TEMPLATE), join("episodes", `${TEMPLATE}-animatic`)]) rmSync(join(ROOT, d), { recursive: true, force: true });
};
after(clean);

test("template: a new episode builds, draws and plans without edits", async () => {
  clean();
  await run(process.execPath, [join(ROOT, "pipeline", "cli.mjs"), "new", TEMPLATE]);
  const episode = await loadEpisode(TEMPLATE, 30);
  assert.equal(episode.mix, "natural");
  await run(process.execPath, [join(ROOT, "pipeline", "cli.mjs"), "storyboard", TEMPLATE]);
  const renderer = await openRenderer();
  try {
    for (const path of [episode.scenes[0].path, join(ROOT, "episodes", `${TEMPLATE}-animatic`, "scenes", "s01.js")]) {
      await renderer.load(path, 640, 360, 30);
      assert.ok((await renderer.frame(60)).length > 10000, path);
    }
  } finally {
    await renderer.close();
  }
});
