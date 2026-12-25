// The closing card: one gag per episode, a length per format, and Shorts' covered edges.
import test from "node:test";
import assert from "node:assert/strict";
import { endGags, loadEpisode } from "../pipeline/episode.mjs";
import { measureScene } from "../pipeline/motion-check.mjs";
import { GAGS, LAYOUTS, SHORTS_COVERED, endcard, endcardVertical, nextGag } from "../src/story/endcard.js";

test("no two episodes close with the same gag, and a new one gets an unused gag", async () => {
  const gags = Object.values(await endGags());
  assert.equal(new Set(gags).size, gags.length, gags.join());
  assert.equal(nextGag(["steal"]), Object.keys(GAGS)[1]);
  assert.throws(() => nextGag(Object.keys(GAGS)), /add a new one/);
});

test("each format closes with its own cut", async () => {
  const seconds = async (options) => (await loadEpisode("tap-01", 30, options)).frames / 30;
  const story = await seconds({ endcard: false });
  assert.equal(await seconds({ profile: "full" }), story + 5);
  assert.equal(await seconds({ profile: "vertical" }), story + 3);
});

test("Shorts: nothing that matters sits under the platform's buttons", () => {
  const { width, height, icons, r, arrows } = LAYOUTS.portrait;
  const right = width * (1 - SHORTS_COVERED.right), bottom = height * (1 - SHORTS_COVERED.bottom);
  for (const [id, x, y] of icons) assert.ok(x + r < right && x - r > 0 && y + r < bottom, id);
  // Half an arrow plus its bob.
  for (const [x, y] of arrows) assert.ok(x + 53 < right && y + 53 < bottom, `arrow ${x},${y}`);
  const card = endcardVertical({ gag: "steal" });
  for (let t = 0; t < card.duration; t += 1 / 30) {
    for (const who of ["bruno", "bibi"]) for (const i of [0, 1]) {
      const [x, y] = card.actor(who, t).hand(i);
      assert.ok(x > 0 && x < right && y < bottom, `${who} hand at ${t}`);
    }
  }
});

test("every gag and guest moves cleanly in both layouts", () => {
  for (const [gag, { guests }] of Object.entries(GAGS)) for (const guest of guests.length ? guests : [undefined]) for (const make of [endcard, endcardVertical]) {
    for (const row of measureScene(make({ gag, guest }))) {
      const where = `${gag} ${guest ?? ""} ${make.name} ${row.id}`;
      assert.equal(row.boneError, 0, where);
      assert.equal(row.limitFrames, 0, where);
      assert.equal(row.feet?.slide ?? 0, 0, where);
      assert.equal(row.short, 0, where);
    }
  }
  assert.throws(() => endcard({ gag: "steal", guest: "toro" }), /is played by pipo/);
});
