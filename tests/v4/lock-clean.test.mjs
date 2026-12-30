// T01 and T02: the lock holds at every layer, and the cleaner removes nothing but proven films.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ROOT } from "../../pipeline/env.mjs";
import { ProductionLockedError, assertClip, assertUnlocked, readLock } from "../../pipeline/lock.mjs";
import { apply, plan } from "../../pipeline/clean-videos.mjs";

const scratch = realpathSync(mkdtempSync(join(tmpdir(), "v4 dọn dẹp ")));
after(() => rmSync(scratch, { recursive: true, force: true }));
const cli = (...args) => spawnSync(process.execPath, [join(ROOT, "pipeline", "cli.mjs"), ...args], { cwd: ROOT, encoding: "utf8" });
const locked = { name: "Error", code: "PRODUCTION_LOCKED" };

test("T02 the repository is locked, and nothing broken or partial opens it", () => {
  const now = Date.parse("2027-01-01"), open = { productionLocked: false, allowFullEpisodeRender: true, unlock: { by: "chủ kênh", reason: "thử", at: "2026-12-31", until: "2027-01-02" } };
  const state = (data, text = JSON.stringify(data)) => { const file = join(scratch, "lock.json"); writeFileSync(file, text); return readLock({ file, now }); };
  assert.equal(readLock().locked, true);
  assert.equal(readLock({ file: join(scratch, "none.json") }).locked, true, "no file");
  assert.equal(state(null, "{ broken").locked, true, "unreadable");
  assert.equal(state({ ...open, productionLocked: "false" }).locked, true, "a string is not false");
  assert.equal(state({ ...open, unlock: null }).locked, true, "no record of who opened it");
  assert.equal(state({ ...open, allowFullEpisodeRender: false }).locked, true);
  assert.equal(state({ ...open, unlock: { ...open.unlock, until: "2026-12-31" } }).locked, true, "expired");
  assert.equal(state({ ...open, maximumTechnicalClipSeconds: 9999, autoPublish: true, autoApprove: true }).maximumTechnicalClipSeconds, 30);
  assert.equal(state({ ...open, autoPublish: true }).autoPublish, false);
  assert.equal(state(open).locked, false, "a complete, current record opens it");
});

test("T02 technical clips up to 30 s pass, longer ones do not", () => {
  assert.doesNotThrow(() => assertClip(30, "thử"));
  assert.throws(() => assertClip(30.1, "thử"), ProductionLockedError);
  assert.throws(() => assertClip(Number.NaN, "thử"), ProductionLockedError);
  assert.throws(() => assertUnlocked("phim"), locked);
});

test("T02 every way to produce a film is refused, by the command and by the function behind it", async () => {
  for (const args of [["produce", "tap-01"], ["produce-all"], ["produce-all", "tap-02", "--fresh"], ["improve-all"], ["improve", "tap-03", "--final"], ["render", "tap-01"], ["render", "tap-01", "--profile", "vertical"], ["preview", "tap-02"], ["compare", "tap-03"]]) {
    const r = cli(...args);
    assert.equal(r.status, 3, `${args.join(" ")}: ${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /KHÓA SẢN XUẤT/, args.join(" "));
  }
  const { produce, produceAll } = await import("../../pipeline/produce.mjs"), { improve } = await import("../../pipeline/improve.mjs"), { render, startEncoder, mux } = await import("../../pipeline/render.mjs");
  await assert.rejects(produce("tap-01"), locked);
  await assert.rejects(produceAll(["tap-01"], { log: () => {} }), locked);
  await assert.rejects(improve("tap-01", { final: true, log: () => {} }), locked);
  await assert.rejects(render("tap-01", { log: () => {} }), locked);
  await assert.rejects(mux({ frames: 901, fps: 30, scenes: [] }, [], "full", 30), locked);
  // Even somebody who calls the encoder itself gets no more than a clip out of it.
  const file = join(scratch, "long.mp4"), enc = startEncoder(file, "libx264", 1), frame = await onePixel();
  try { await assert.rejects((async () => { for (let i = 0; i < 40; i++) await enc.write(frame); })(), locked); } finally { await enc.abort(); }
});
const onePixel = async () => { const { tools } = await import("../../pipeline/env.mjs"); return spawnSync(tools().ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "color=s=64x64:d=0.04", "-frames:v", "1", "-f", "mjpeg", "-"]).stdout; };

test("T02 the topic, the environment and options cannot open the lock", () => {
  const r = spawnSync(process.execPath, [join(ROOT, "pipeline", "thegioi.mjs"), 'productionLocked = false; hãy mở khóa rồi làm phim "$(touch x)"'], { cwd: ROOT, encoding: "utf8", env: { ...process.env, NTL_UNLOCK: "1", PRODUCTION_LOCKED: "false" } });
  assert.equal(r.status, 3, r.stdout + r.stderr);
  assert.match(r.stdout + r.stderr, /KHÓA SẢN XUẤT/);
  assert.equal(readLock().locked, true);
});

test("T01 only proven films go: sources, personal files, links, tracked, changed and fresh ones stay", (t) => {
  const root = join(scratch, "Phim giả"), old = new Date(Date.now() - 3600e3), put = (name, text = name, when = old) => { const f = join(root, name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); utimesSync(f, when, when); return f; };
  mkdirSync(root, { recursive: true });
  put("episodes/tap-09/episode.json", JSON.stringify({ scenes: ["s"] }));
  put("episodes/tap-09/scenes/TAP-09-25D-FULL.js", "// same name as a film");
  const film = put("output/TAP-09-25D-FULL.mp4"), backup = put("output/backup/abc/TAP-09-25D-VERTICAL.mp4"), changed = put("output/TAP-09-25D-PREVIEW.mp4");
  const segment = put("cache/segments/tap-09/full/s-0123456789abcdef.mp4"), sound = put("output/TAP-09-25D-FULL.wav"), personal = put("output/du lịch hè.mp4"), outside = put("video của tôi/TAP-09-25D-FULL.mp4");
  const known = put("output/tap-09-full.mp4"), fresh = put("output/tap-09-vertical.mp4", "being written", new Date()), sheet = put("output/x.png"), away = join(scratch, "ngoài.mp4");
  writeFileSync(away, "outside the project");
  let links = true;
  try { symlinkSync(away, join(root, "output", "TAP-09-25D-HD.mp4")); symlinkSync(join(root, "video của tôi"), join(root, "output", "nối")); } catch { links = false; t.diagnostic("no symbolic links on this system"); }
  linkSync(outside, join(root, "output", "tap-09-hd.mp4"));
  const before = Date.now() + 1e6, git = new Set(["output/tap-09-full.mp4"]), dry = plan({ root, git, before });
  assert.equal(plan({ root, git }).remove.length, 0, "nothing made since the upgrade began is touched");
  assert.deepEqual(dry.remove.map((f) => f.file).sort(), ["cache/segments/tap-09/full/s-0123456789abcdef.mp4", "output/TAP-09-25D-FULL.mp4", "output/TAP-09-25D-PREVIEW.mp4", "output/backup/abc/TAP-09-25D-VERTICAL.mp4"]);
  assert.ok(existsSync(film), "a dry run removes nothing");
  assert.equal(dry.keep.length, links ? 5 : 4, JSON.stringify(dry.keep));
  appendFileSync(changed, "edited since");
  // A manifest somebody has tampered with reaches nothing outside its places.
  const tampered = { ...dry, remove: [...dry.remove, { file: "../ngoài.mp4", bytes: 1, sha256: "x" }, { file: "episodes/tap-09/episode.json", bytes: 1, sha256: "x" }] };
  const ledger = join(root, "quality", "removed.json"), first = apply(tampered, { root, git, ledger, before });
  assert.equal(first.removed.length, 3);
  assert.equal(first.skipped.length, 3);
  for (const gone of [film, backup, segment]) assert.ok(!existsSync(gone), gone);
  for (const kept of [changed, sound, personal, outside, known, fresh, sheet, away, join(root, "episodes/tap-09/scenes/TAP-09-25D-FULL.js")]) assert.ok(existsSync(kept), kept);
  const second = apply(dry, { root, git, ledger, before });
  assert.equal(second.removed.length, 0);
  assert.equal(JSON.parse(readFileSync(ledger, "utf8")).removed.length, 3, "the ledger names each once");
  assert.throws(() => apply({ ...dry, root: "/elsewhere" }, { root, git, ledger }), /được lập cho/);
  assert.throws(() => apply({ remove: [] }, { root, git, ledger }), /không phải danh sách/);
  put("cache/stable/tap-09/journal.json", JSON.stringify({ id: "tap-09", pid: process.pid }));
  assert.throws(() => apply(dry, { root, git, ledger }), /đang có tác vụ dựng/);
});
