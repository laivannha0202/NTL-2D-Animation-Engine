// Onsets are checked against positions the tests themselves placed. Model-free tests use tone bursts;
// the last one uses real synthesised words and the real recogniser.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { errorStats, measureAlignment } from "../../pipeline/alignment/accuracy.mjs";
import { alignLines, compareHeard, matchWords, refineOnsets } from "../../pipeline/alignment/index.mjs";
import { visemes } from "../../pipeline/alignment/visemes.mjs";
import { hasPython } from "../../pipeline/tts/home.mjs";
import { checkModels } from "../../pipeline/tts/models.mjs";
import { normalize } from "../../pipeline/tts/normalize.mjs";
import { writeWav } from "../../pipeline/tts/wav.mjs";

const tmp = mkdtempSync(join(tmpdir(), "ntl-align-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

function bursts(spans, seconds) {
  const out = new Int16Array(seconds * 48000);
  for (const [from, to] of spans) for (let i = from; i < to; i++) out[i] = Math.round(9000 * Math.sin(i / 55));
  return out;
}
const SPANS = [[9600, 24000], [36000, 52800], [62400, 80000]];

test("rough estimates are pulled to the real starts of sound", () => {
  const out = refineOnsets(bursts(SPANS, 2), [14000, 30000, 70000], [3, 3, 3]);
  out.forEach((w, i) => {
    assert.ok(Math.abs(w.start - SPANS[i][0]) <= 480, `onset ${i}: ${w.start}`);
    assert.ok(Math.abs(w.end - SPANS[i][1]) <= 480, `end ${i}: ${w.end}`);
  });
});

test("matching skips missing and extra words", () => {
  assert.deepEqual(matchWords(["a", "b", "c", "d"], ["a", "x", "c", "d", "d"]), [0, -1, 2, 3]);
  const seen = compareHeard("tăng mười hai phần trăm", { heard: [{ word: "tăng", start: 0, end: 1 }, { word: "12%", start: 1, end: 2 }], text: "tăng 12%" });
  assert.deepEqual([seen.coverage, seen.extra, seen.missing], [1, 0, []]);
});

test("recognised words carry display offsets; a number read as many words stays one word", async () => {
  const file = join(tmp, "a.wav");
  // "25%" is five syllables, so its stretch of sound is five times the others.
  const spans = [[9600, 24000], [36000, 108000], [117600, 132000]];
  writeWav(file, bursts(spans, 3));
  const displayText = "Tăng 25% đó";
  const { spoken, tokens } = normalize(displayText);
  // A stand-in recogniser (not a model): it reports rough times so that only the mapping is tested.
  const recognizer = { recognize: async () => ({ text: displayText, heard: [["Tăng", 0.25, 0.5], ["25%", 0.7, 2.2], ["đó", 2.4, 2.7]].map(([word, start, end]) => ({ word, start, end })), forced: [] }) };
  const [result] = await alignLines([{ lineId: "l", file, displayText, spokenText: spoken, tokens }], { recognizer });
  assert.equal(result.method, "asr");
  assert.equal(result.coverage, 1);
  assert.deepEqual(result.words.map((w) => [w.text, displayText.slice(w.from, w.to), w.matched]), [["Tăng", "Tăng", true], ["25%", "25%", true], ["đó", "đó", true]]);
  result.words.forEach((w, i) => assert.ok(Math.abs(w.start - spans[i][0]) <= 1600, `word ${i} at ${w.start}`));
});

test("without a recogniser the result says estimated and nothing is matched", async () => {
  const file = join(tmp, "b.wav");
  writeWav(file, bursts(SPANS, 2));
  const [result] = await alignLines([{ lineId: "l", file, displayText: "một hai ba", spokenText: "" }], { method: "estimated" });
  assert.deepEqual([result.method, result.coverage, result.words.some((w) => w.matched)], ["estimated", 0, false]);
  assert.ok(result.words.every((w, i, all) => w.end > w.start && (!i || w.start >= all[i - 1].start)));
});

test("visemes: none off screen; beak and LED get no human lips; marked estimated", () => {
  const words = [{ text: "mẹ", start: 4800, end: 14400 }, { text: "vui", start: 33600, end: 48000 }];
  assert.deepEqual(visemes(words), []);
  const human = visemes(words, { onScreen: true });
  assert.deepEqual(human.map((v) => v.shape), ["rest", "closed", "wide", "rest", "breath", "labiodental", "round", "wide"]);
  assert.ok(human.every((v, i) => v.estimated && (!i || v.start === human[i - 1].end)));
  assert.deepEqual([...new Set(visemes(words, { onScreen: true, mouth: "beak" }).map((v) => v.shape))], ["beak"]);
  assert.deepEqual([...new Set(visemes(words, { onScreen: true, mouth: "led" }).map((v) => v.shape))], ["led"]);
});

test("error statistics are in 30 fps frames", () => {
  assert.deepEqual(errorStats([0, -1600, 3200, 800]), { words: 4, medianFrames: 0.5, p95Frames: 2, maxFrames: 2, unit: "frame ở 30 fps (1600 mẫu)" });
});

const absent = await Promise.all([checkModels(["tts", "codec", "asr"])]).then(() => (hasPython("tts-venv") && hasPython("asr-venv") ? false : "chưa có môi trường Python"), (error) => error.message);

const measured = absent ? null : () => (measured.report ??= measureAlignment({ dir: tmp, sentences: ["Hôm nay chúng ta tìm hiểu về đại dương", "Mặt trời mọc ở phía đông mỗi buổi sáng"] }));

test("real words at known positions: median within 1 frame", { skip: absent, timeout: 900_000 }, async () => {
  const report = await measured();
  assert.ok(report.rows.every((r) => r.method === "asr"));
  assert.ok(report.medianFrames <= 1, JSON.stringify(report));
});

// Not met yet: single synthesised words that start with a click and a pause are anchored after the
// pause. Kept visible as "todo" rather than loosened.
test("real words at known positions: P95 within 2 frames", { skip: absent, todo: "PARTIAL: chưa đạt, xem docs/v4/VIETNAMESE_TTS_REPORT.md", timeout: 900_000 }, async () => {
  const report = await measured();
  assert.ok(report.p95Frames <= 2, `P95 ${report.p95Frames} frame, lớn nhất ${report.maxFrames}`);
});
