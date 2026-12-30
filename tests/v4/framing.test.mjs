// LỖI 04 / T05: what is really in the picture, not the centre of a box.
import test from "node:test";
import assert from "node:assert/strict";
import { config } from "../../pipeline/env.mjs";
import { loadEpisode } from "../../pipeline/episode.mjs";
import { compositionIssues, frameAt, planIssues } from "../../pipeline/composition.mjs";
import { inspect } from "../../pipeline/check.mjs";
import { framingProblems } from "../../pipeline/qa.mjs";
import { weight } from "../../pipeline/issues.mjs";
import { scene } from "../../src/story/director.js";
import { yard } from "../../src/assets/environments/sets.js";

const FULL = config.profiles.full, TALL = config.profiles.vertical;
const BASE = { episode: "film", scene: "s0", start: 0, fps: 30 };
const make = ({ shot = {}, cast = [{ who: "mimi", x: 960 }], ...extra } = {}) => scene({ id: "f", duration: 3, set: yard, motion: 3, cast, shots: [{ t: 0, x: 960, y: 640, zoom: 1.4, see: ["mimi"], v: { x: 960, w: 800 }, ...shot }], ...extra });
const entry = (s) => ({ name: "s0", scene: s, frames: Math.round(s.duration * 30), start: 0 });
const found = (s, size = TALL) => compositionIssues(entry(s), BASE, size).map((i) => `${i.severity} ${i.category} ${i.character ?? i.prop ?? ""}`.trim());
const film = (s, size) => ({ id: "film", fps: 30, size, scenes: [entry(s)], frames: entry(s).frames });
const TWO = [{ who: "mimi", x: 1100 }, { who: "bruno", x: 560 }];
const BOOK = { box: [60, 60], important: true, path: [{ t: 0, by: "bruno", hands: [1] }], grips: [[0, 0], [0, 0]] };

test("a well framed body has nothing to report, and the share seen is measured", () => {
  const s = make();
  assert.deepEqual(found(s), []);
  assert.deepEqual(found(s, FULL), []);
  const [a] = frameAt(entry(s), TALL, 1).actors;
  assert.equal(a.head.shown, 1);
  assert.equal(a.eyes, 1);
});

test("an unlisted body that plays along is not sliced by the edge; a bystander is only noted", () => {
  const playing = make({ cast: TWO, shot: { v: { x: 960, w: 800 } }, props: { book: BOOK } });
  assert.ok(found(playing).includes("MEDIUM cut-character bruno"), found(playing).join("; "));
  assert.ok(found(make({ cast: TWO, shot: { v: { x: 960, w: 800 } } })).includes("INFO cut-character bruno"));
  // Framing that holds both, or says why it does not, is fine.
  assert.deepEqual(found(make({ cast: TWO, shot: { v: { x: 830, w: 960, see: ["mimi", "bruno"] } }, props: { book: BOOK } })), []);
  assert.deepEqual(found(make({ cast: TWO, shot: { v: { x: 960, w: 800, crop: "BRUNO cắt có chủ ý ở mép" } }, props: { book: BOOK } })), []);
});

test("a sliced face, a sunk head and a subject against one side are seen although the centre is inside", () => {
  const sliced = make({ shot: { v: { x: 1180, w: 560 } } });
  assert.ok(found(sliced).some((x) => /face-partial|subject-cut/.test(x)), found(sliced).join("; "));
  // Against the left edge and looking out of it; looking into the free half would be composition.
  const aside = (yaw) => found(make({ cast: [{ who: "mimi", x: 960, yaw }], shot: { v: { x: 1140, w: 700 } } }));
  assert.ok(aside(-0.75).some((x) => x.includes("off-centre")), aside(-0.75).join("; "));
  assert.ok(!aside(0.75).some((x) => x.includes("off-centre")), aside(0.75).join("; "));
  assert.ok(found(make({ shot: { y: 340 } }), FULL).some((x) => x.includes("headroom")));
  assert.ok(framingProblems(film(sliced, TALL), TALL, 30).lost.length > 0, "QA loses it too");
  assert.deepEqual(framingProblems(film(make(), TALL), TALL, 30).lost, []);
});

test("the camera against the plan the shots declare: a fault is seen, a correction in tuning is not one", () => {
  const s = make(), off = { ...s, vertical: (t) => ({ ...s.vertical(t), x: s.vertical(t).x + 200 }) };
  assert.deepEqual(planIssues(entry(s), BASE, TALL), []);
  const [issue] = planIssues(entry(off), BASE, TALL);
  assert.equal(issue.category, "plan-deviation");
  assert.equal(issue.autoFix.to.dx, -200);
  const corrected = { ...off, tuning: [{ from: 0, to: 3, portrait: true, dx: -200, dy: 0, zoom: 1 }] };
  assert.deepEqual(planIssues(entry(corrected), BASE, TALL), []);
  const tuned = { ...s, tuning: [{ from: 0, to: 3, portrait: true, dx: 60, dy: 0, zoom: 1 }] };
  assert.deepEqual(planIssues(entry(tuned), BASE, TALL), [], "a declared correction of a sound shot");
});

test("TAP-03 at 40 s: the old portrait framing slices BRUNO; the current one holds him and MIMI near 32.5 s", async () => {
  const episode = await loadEpisode("tap-03", 30, { profile: "vertical" }), at = episode.scenes.find((s) => s.name === "s04-dung-mo");
  const old = at.scene.vary(({ shots }) => ({ shots: shots.map((s, i) => (i === 1 ? { ...s, v: { x: 950, w: 700, see: ["pipo"] } } : s)) }));
  const before = compositionIssues({ ...at, scene: old }, { ...BASE, scene: at.name, start: at.start }, TALL);
  assert.ok(before.some((i) => i.category === "cut-character" && i.character === "bruno" && i.severity === "MEDIUM" && i.shot === 2), JSON.stringify(before.map((i) => i.category)));
  assert.ok(framingProblems({ ...episode, scenes: [{ ...at, scene: old }] }, TALL, 30).lost.some((x) => x.includes("bruno")));
  assert.deepEqual(framingProblems(episode, TALL, 30).lost, []);
  for (const [seconds, who] of [[40, "bruno"], [32.5, "mimi"]]) {
    const i = Math.round(seconds * episode.fps), here = episode.scenes.findLast((s) => s.start <= i);
    const body = frameAt(here, TALL, (i - here.start) / episode.fps).actors.find((a) => a.id === who);
    assert.ok(body.head.shown >= 0.95 && body.trunk.shown >= 0.95, `${who} at ${seconds}s: head ${body.head.shown}, trunk ${body.trunk.shown}`);
  }
});

test("the approved films stay clean in both formats", async () => {
  for (const id of ["tap-01", "tap-02", "tap-03"]) for (const profile of ["full", "vertical"]) assert.equal(weight(await inspect(id, { profile })), 0, `${id} ${profile}`);
});

test("S01E01 candidate: nobody jumps across a cut and no hand pops; the original is as it was", async () => {
  for (const profile of ["full", "vertical"]) {
    const issues = await inspect("s01e01-fix", { profile, mode: "2.5d", quality: "high" });
    assert.deepEqual(issues.filter((i) => !["LOW", "INFO"].includes(i.severity)).map((i) => `${i.scene} ${i.category} ${i.character}`), [], profile);
  }
  const original = await inspect("s01e01", { profile: "full", mode: "2.5d", quality: "high" });
  assert.equal(original.filter((i) => i.category === "seam-actor" && i.severity === "MEDIUM").length, 23);
});
