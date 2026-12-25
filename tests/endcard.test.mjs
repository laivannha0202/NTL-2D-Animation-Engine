// The closing card: one gag per episode, a length per format, and Shorts' covered edges.
import test from "node:test";
import assert from "node:assert/strict";
import { endCards, loadEpisode } from "../pipeline/episode.mjs";
import { measureScene } from "../pipeline/motion-check.mjs";
import { COOLDOWN, GAGS, LAYOUTS, NEARBY, SHORTS_COVERED, cards, endcard, endcardVertical, nextCard, repeats, signatureOf } from "../src/story/endcard.js";

test("no episode repeats the end card of another", async () => {
  const used = await endCards();
  for (const { id } of used) assert.equal(repeats(used, id), null, id);
});

test("a hundred new episodes all get a card, never the same one or the same gag too soon", () => {
  const used = [];
  for (let n = 1; n <= 100; n++) {
    const card = nextCard(used);
    used.push({ id: `ep${n}`, gag: card.gag, signature: signatureOf(card) });
  }
  for (const { id } of used) assert.equal(repeats(used, id), null, id);
  assert.equal(new Set(used.map((u) => u.signature)).size, cards().length, "every card gets its turn");
  assert.match(repeats([...used, { ...used.at(-1), id: "copy" }], "copy"), /is also in ep100/);
  assert.ok(cards().length > COOLDOWN + NEARBY);
});

test("an episode can bring a gag of its own", () => {
  const card = endcard({ gag: { id: "wave", play: () => ({ sfx: [[3, "n_pop"]] }) } });
  assert.equal(card.endcard.signature, "own:wave/-/0");
  assert.throws(() => endcard({ gag: { play: () => ({}) } }), /needs an id/);
  assert.throws(() => endcard({ gag: "boo", variant: 9 }), /3 variant/);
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
  assert.ok(Object.keys(GAGS).length >= 6);
  for (const card of cards()) for (const make of [endcard, endcardVertical]) {
    for (const row of measureScene(make(card))) {
      const where = `${signatureOf(card)} ${make.name} ${row.id}`;
      assert.equal(row.boneError, 0, where);
      assert.equal(row.limitFrames, 0, where);
      assert.equal(row.feet?.slide ?? 0, 0, where);
      assert.equal(row.short, 0, where);
    }
  }
  assert.throws(() => endcard({ gag: "steal", guest: "toro" }), /is played by pipo/);
});
