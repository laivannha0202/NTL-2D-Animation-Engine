// Character asset, silhouette, rig, colour and multi-angle validation (`npm run validate`).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { CAST } from "../src/assets/characters/cast.js";
import { EXPRESSIONS, INK } from "../src/assets/characters/toon.js";
import { openRenderer } from "../pipeline/chrome.mjs";
import { ROOT } from "../pipeline/env.mjs";
import { buildLock, buildRegistry, registryText } from "../pipeline/registry.mjs";

// Approved by the user; a change here needs their sign-off.
const APPROVED = {
  bruno: [100, "#bd824e #f6dfb5 #48a99a #54372e"],
  bibi: [65, "#9b83c9 #e9ddf8 #d47e9e #503b70"],
  koko: [115, "#fff4dc #edac4d #d95e58 #55483e"],
  mimi: [85, "#e8a1a6 #ffe5d5 #7faf88 #86566a"],
  toro: [55, "#78956b #a9b88a #b68a56 #465c40"],
  pipo: [25, "#d9ac43 #f5db85 #c87942 #735a36"],
  zipp: [50, "#72bbaf #c9e9e3 #344d59 #f3c969"],
};
// Outline, eye white, mouth, tongue, tear and question mark shared by the art system.
const SHARED = [INK, "#fff", "#8d3552", "#f58c9f", "#9fdcf5", "#f3c969"];
const COMMON_POSE = ["hands", "feet", "lean", "lift", "sx", "sy", "roll", "tilt", "headYaw", "look", "blink"];
const variants = (ch) => [{ label: "default", pose: ch.pose }, ...ch.poses, ...(ch.states?.items ?? [])];

let report;
before(async () => {
  const renderer = await openRenderer();
  try {
    const url = pathToFileURL(join(ROOT, "src", "design", "checks.js")).href;
    report = await renderer.evaluate(`import(${JSON.stringify(url)}).then((m) => m.inspect())`);
  } finally {
    await renderer.close();
  }
});

test("assets: cast, approved heights, unique parts and existing source files", () => {
  assert.deepEqual(CAST.map((ch) => ch.id), Object.keys(APPROVED));
  for (const ch of CAST) {
    assert.equal(ch.height, APPROVED[ch.id][0], `${ch.id} height`);
    const names = ch.parts.map((part) => part.name);
    assert.equal(new Set(names).size, names.length, `${ch.id} has duplicate part names`);
    assert.ok(names.includes(ch.crown), `${ch.id} crown part`);
    assert.ok(ch.poses.length >= 5, `${ch.id} pose sheet`);
  }
  for (const entry of buildRegistry().characters) assert.ok(existsSync(join(ROOT, entry.source)), entry.source);
});

test("assets: ASSET_REGISTRY.json matches the modules", () => {
  assert.equal(readFileSync(join(ROOT, "ASSET_REGISTRY.json"), "utf8").replaceAll("\r\n", "\n"), registryText(), "run `npm run registry`");
});

test("lock: design v3 data is unchanged", () => {
  const locked = JSON.parse(readFileSync(join(ROOT, "CHARACTER_LOCK.json"), "utf8"));
  const current = JSON.parse(JSON.stringify(buildLock()));
  assert.deepEqual(current.expressions, locked.expressions, "expressions changed");
  for (const id of Object.keys(locked.characters)) assert.deepEqual(current.characters[id], locked.characters[id], `${id} changed since approval`);
  assert.deepEqual(Object.keys(current.characters), Object.keys(locked.characters));
});

test("colour: palettes are the approved ones and nothing outside them is painted", () => {
  for (const ch of CAST) {
    assert.equal(ch.palette.map(([hex]) => hex).join(" "), APPROVED[ch.id][1], `${ch.id} palette`);
    const allowed = new Set([...ch.palette.map(([hex]) => hex), ...ch.shades, ...SHARED]);
    assert.deepEqual(report.characters[ch.id].colours.filter((hex) => !allowed.has(hex)), [], `${ch.id} undeclared colours`);
  }
});

test("colour: every palette colour is visible from the front", () => {
  for (const ch of CAST) {
    const front = report.characters[ch.id].views[0].palette;
    front.forEach((pixels, i) => assert.ok(pixels > 0, `${ch.id} ${ch.palette[i][0]} not visible`));
  }
});

test("silhouette: no two characters share an outline", () => {
  for (const { pair, iou } of report.silhouettes) assert.ok(iou < 0.82, `${pair} overlap ${iou.toFixed(2)}`);
});

test("rig: every part is drawn and pivots sit on their part", () => {
  for (const [id, r] of Object.entries(report.characters)) {
    assert.deepEqual(r.neverDrawn, [], `${id} parts never drawn`);
    assert.deepEqual(r.strayPivots, [], `${id} pivots away from their part`);
    assert.ok(r.deterministic, `${id} is not deterministic`);
  }
});

test("rig: poses use declared controls and stay inside the limits", () => {
  for (const ch of CAST) {
    const known = new Set([...COMMON_POSE, ...ch.controls]);
    const shoulders = ch.parts.filter((part) => /^(arm|wing)[LR]$/.test(part.name)).map((part) => part.pivot);
    for (const { label, pose = {} } of variants(ch)) {
      const where = `${ch.id} "${label}"`;
      assert.deepEqual(Object.keys(pose).filter((key) => !known.has(key)), [], `${where} unknown controls`);
      const { tilt = 0, lean = 0, sx = 1, sy = 1, hands } = pose;
      const inside = (value, [low, high]) => value >= low && value <= high;
      assert.ok(inside(tilt, ch.limits.tilt), `${where} tilt ${tilt}`);
      assert.ok(inside(lean, ch.limits.lean), `${where} lean ${lean}`);
      assert.ok(inside(sx, ch.limits.squash) && inside(sy, ch.limits.squash), `${where} squash`);
      for (const [x, y, z] of hands ?? []) {
        const shoulder = shoulders.find((s) => Math.sign(s[0]) === Math.sign(x)) ?? shoulders[0];
        const reach = Math.hypot(Math.abs(x) - Math.abs(shoulder[0]), y - shoulder[1], z);
        assert.ok(reach <= ch.limits.armReach, `${where} reach ${reach.toFixed(0)} > ${ch.limits.armReach}`);
      }
    }
  }
});

test("rig: tail, wings and beak move without moving anything else", () => {
  assert.deepEqual(report.independent, { tail: ["tail"], wings: ["wingL", "wingR"], pipoWings: ["wingL", "wingR"], beak: ["beak"] });
});

test("small size: PIPO's beak states and KOKO's rear tail stay readable", () => {
  const [closed, half, wide] = report.small.beak;
  assert.equal(closed, 0, "closed beak shows a mouth cavity");
  assert.ok(half >= 8, `half-open cavity ${half}px`);
  assert.ok(wide >= half * 1.6, `wide ${wide}px vs half ${half}px`);
  assert.ok(report.small.kokoTail >= 250, `KOKO tail ${report.small.kokoTail}px`);
});

test("expressions: all ten look different on every character", () => {
  assert.equal(Object.keys(EXPRESSIONS).length, 10);
  for (const [id, r] of Object.entries(report.characters)) assert.ok(r.closestExpressions > 20, `${id}: two expressions differ by ${r.closestExpressions} px`);
});

test("multi-angle: height, ground contact and main colour hold from every side", () => {
  for (const ch of CAST) {
    const r = report.characters[ch.id];
    for (const view of r.views) {
      const where = `${ch.id} yaw ${view.yaw.toFixed(2)}`;
      assert.ok(Math.abs(view.crown - ch.height * 3.6) <= 8, `${where} crown ${view.crown}px, expected ${ch.height * 3.6}`);
      assert.ok(view.feet >= -4 && view.feet <= 16, `${where} feet at ${view.feet}px`);
      assert.ok(view.mainColour > 200, `${where} main colour missing`);
    }
  }
});

test("multi-angle: turning never pops and left mirrors right", () => {
  for (const [id, r] of Object.entries(report.characters)) {
    assert.ok(r.worstTurn > 0.75, `${id} outline jumps while turning (overlap ${r.worstTurn.toFixed(2)})`);
    // BIBI's tail changes sides straight behind by design; nobody else may jump there.
    if (id !== "bibi") assert.ok(r.seam > 0.95, `${id} jumps straight behind (overlap ${r.seam.toFixed(2)})`);
    assert.ok(r.mirror > 0.7, `${id} left and right profiles differ (overlap ${r.mirror.toFixed(2)})`);
  }
});

test("BIBI: the tail leaves most of the body visible from behind", () => {
  report.bibiTailCover.forEach((cover, i) => assert.ok(cover < 0.3, `tail covers ${(cover * 100).toFixed(0)}% at ${i * 7.5}°`));
});
