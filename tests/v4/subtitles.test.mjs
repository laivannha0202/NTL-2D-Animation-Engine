// DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ. T23 checks timeline arithmetic only; no long video is rendered.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkSubtitles, parseSrt, subtitles, toSrt, toVtt } from "../../pipeline/subtitles/index.mjs";

const RATE = 48000, FRAME = 1600;

/** Lines with word timings; word lengths are primes-ish so nothing falls on a frame. */
function film(texts, { pause = 12007, perChar = 3119, chapterEvery = Infinity } = {}) {
  const lines = [], timed = [];
  let at = 7001;
  texts.forEach((displayText, i) => {
    const lineId = `l-${i}`, chapterId = `ch-${Math.floor(i / chapterEvery) + 1}`, start = at;
    const words = [...displayText.matchAll(/\S+/g)].map((m) => {
      const word = { text: m[0], from: m.index, to: m.index + m[0].length, start: at, end: at + m[0].length * perChar + 113, matched: true };
      at = word.end + 211;
      return word;
    });
    lines.push({ lineId, chapterId, displayText });
    timed.push({ lineId, chapterId, start, end: words.at(-1).end, words });
    at = words.at(-1).end + pause + (i % 7) * 331;
  });
  return { lines, timeline: { rate: RATE, fps: 30, samples: at, frames: Math.ceil(at / FRAME), lines: timed, shots: [] } };
}

const TEXTS = [
  "Năm 2026, kinh tế Việt Nam đạt tốc độ tăng trưởng 12,5 % so với cùng kỳ.",
  "Tổng vốn đầu tư khoảng 1.250 tỷ đồng được phân bổ cho Thành phố Hồ Chí Minh và Đà Nẵng.",
  "Vì sao giá điện thay đổi?",
  "Hơn 3 triệu người dân đang sống tại đồng bằng sông Cửu Long, nơi mực nước biển dâng khoảng 3 mm mỗi năm.",
  "Đúng vậy.",
];

const blocking = (problems) => problems.filter((p) => p.severity !== "INFO" && p.severity !== "LOW");

for (const portrait of [false, true]) {
  test(`cues ${portrait ? "portrait" : "landscape"}: limits, frame starts, numbers kept with units`, () => {
    const { lines, timeline } = film(TEXTS), keep = ["mực nước biển"];
    const cues = subtitles(timeline, lines, { portrait, keep });
    assert.deepEqual(checkSubtitles(cues, timeline, lines, { portrait, keep }).filter((p) => p.severity !== "INFO"), []);
    assert.equal(cues.flatMap((c) => c.lines).join(" "), TEXTS.join(" "));
    for (const c of cues) {
      assert.ok(Number.isInteger(c.start) && Number.isInteger(c.end) && c.start % FRAME === 0);
      assert.ok(c.lines.length <= 2 && c.lines.every((l) => [...l].length <= (portrait ? 26 : 42)), c.lines.join(" / "));
      assert.ok((c.end - c.start) / RATE <= 6);
    }
    const rows = cues.flatMap((c) => c.lines);
    for (const phrase of ["Năm 2026", "12,5 %", "1.250 tỷ đồng", "3 triệu người", "3 mm", "Việt Nam", "mực nước biển"]) assert.ok(rows.some((r) => r.includes(phrase)), phrase);
  });
}

test("decomposed Unicode in the script comes out composed", () => {
  const { lines, timeline } = film(["Đường sắt tốc độ cao.".normalize("NFD")]);
  assert.equal(subtitles(timeline, lines)[0].lines.join(" "), "Đường sắt tốc độ cao.");
});

test("checker finds lost text, overlap, drift, long line and split number", () => {
  const { lines, timeline } = film(TEXTS);
  const good = subtitles(timeline, lines);
  const codes = (change) => { const cues = structuredClone(good); change(cues); return new Set(blocking(checkSubtitles(cues, timeline, lines)).map((p) => p.code)); };
  assert.ok(codes((c) => c.splice(1, 1)).has("SUB_TEXT"));
  assert.ok(codes((c) => { c[0].end = c[1].start + FRAME; }).has("SUB_OVERLAP"));
  assert.ok(codes((c) => { c[1].start += 3 * FRAME; }).has("SUB_SYNC"));
  assert.ok(codes((c) => { c[0].end = c[0].start + FRAME; }).has("SUB_SYNC"));
  assert.ok(codes((c) => { c[0].lines = [c[0].lines.join(" ")]; }).has("SUB_WIDTH"));
  assert.ok(codes((c) => { c[0].lines = c[0].lines.join(" ").split(/(?<=12,5) /); }).has("SUB_SPLIT"));
});

test("SRT and VTT: rounding carries into seconds, escaping, round trip", () => {
  const cues = [{ start: 0, end: 47999, lines: ["A & <b> --> c"] }, { start: 3599 * RATE + 47990, end: 3601 * RATE, lines: ["Tiếng Việt", "hai dòng"] }];
  assert.match(toSrt(cues), /00:00:00,000 --> 00:00:01,000\nA & <b> → c\n/);
  assert.match(toSrt(cues), /01:00:00,000 --> 01:00:01,000/);
  assert.match(toVtt(cues), /^WEBVTT\n\n00:00:00\.000 --> 00:00:01\.000\nA &amp; &lt;b&gt; → c\n/);
  const back = parseSrt(`\uFEFF${toSrt(cues).replaceAll("\n", "\r\n")}`);
  assert.deepEqual(back[1], { start: 3600 * RATE, end: 3601 * RATE, lines: ["Tiếng Việt", "hai dòng"] });
});

test("T23: a simulated 12-minute timeline keeps every mark on the absolute sample clock", () => {
  const texts = Array.from({ length: 150 }, (_, i) => `${TEXTS[i % TEXTS.length].replace(/[.?]$/, "")}, đoạn ${i + 1}.`);
  // Fit the speech into 12 minutes.
  const probe = film(texts, { chapterEvery: 25 });
  const perChar = Math.floor((3119 * (12 * 60 * RATE)) / probe.timeline.samples);
  const { lines, timeline } = film(texts, { chapterEvery: 25, perChar, pause: 9001 });
  const minutes = timeline.samples / RATE / 60;
  assert.ok(minutes > 8 && minutes <= 12.5, `${minutes} min`);
  assert.ok(timeline.lines.some((l) => (l.end - l.start) % FRAME), "segments are not whole frames");

  const cues = subtitles(timeline, lines);
  assert.deepEqual(blocking(checkSubtitles(cues, timeline, lines)), []);

  // Start, middle, end and each chapter boundary: the cue holding that line's first word is
  // less than one frame early, however far into the film.
  let stripped = 0;
  const cueAt = cues.map((c) => { const from = stripped; stripped += c.lines.join("").replace(/\s/g, "").length; return from; });
  const marks = [0, 75, 149, 25, 50, 75, 100, 125];
  for (const i of marks) {
    const offset = lines.slice(0, i).reduce((n, l) => n + l.displayText.replace(/\s/g, "").length, 0);
    const k = cueAt.indexOf(offset);
    if (i % 25 === 0 || i === 0) assert.ok(k >= 0, `line ${i} (chapter start) opens a cue`);
    if (k < 0) continue;
    const late = cues[k].start - timeline.lines[i].start;
    assert.ok(late <= 0 && late > -FRAME, `line ${i}: ${late}`);
  }
  assert.ok(timeline.lines.at(-1).end - cues.at(-1).end <= 0);

  // Text formats add at most half a millisecond, never a running sum.
  const back = parseSrt(toSrt(cues));
  assert.equal(back.length, cues.length);
  const drift = Math.max(...back.map((c, i) => Math.max(Math.abs(c.start - cues[i].start), Math.abs(c.end - cues[i].end))));
  assert.ok(drift <= RATE / 2000, `${drift}`);
});

// DỮ LIỆU MÔ PHỎNG script, word times measured from the real narrator voice.
const real = JSON.parse(readFileSync(new URL("./fixtures/subtitles/real-tts.json", import.meta.url), "utf8"));

for (const portrait of [false, true]) {
  test(`real voice timings, ${portrait ? "portrait" : "landscape"}: compounds whole, no dangling connector, clauses first`, () => {
    const cues = subtitles(real.timeline, real.lines, { portrait });
    assert.deepEqual(checkSubtitles(cues, real.timeline, real.lines, { portrait }).filter((p) => p.severity !== "INFO"), []);
    const rows = cues.flatMap((c) => c.lines);
    for (const phrase of ["hộ gia đình", "Quốc gia", "chỉ dùng để", "tức là"]) assert.ok(rows.some((r) => r.includes(phrase)), `${phrase}: ${rows.join(" | ")}`);
    assert.ok(rows.some((r) => r.endsWith("mô phỏng,")) && rows.some((r) => r.endsWith("phần trăm,")), rows.join(" | "));
    assert.ok(!rows.some((r) => / (tức là|để|là|và|của|trong|tức|có)$/.test(r)), rows.join(" | "));
  });
}

test("checker reports a split compound and a dangling connector by itself", () => {
  const { lines, timeline } = film(["Tỷ lệ hộ gia đình tăng, tức là khá hơn."]);
  const [cue] = subtitles(timeline, lines);
  const found = (rows) => checkSubtitles([{ ...cue, lines: rows }], timeline, lines).map((p) => `${p.severity} ${p.code}`);
  assert.ok(found(["Tỷ lệ hộ gia", "đình tăng, tức là khá hơn."]).includes("MEDIUM SUB_COMPOUND"));
  assert.ok(found(["Tỷ lệ hộ gia đình tăng, tức là", "khá hơn."]).includes("LOW SUB_DANGLING"));
  assert.ok(!found(["Tỷ lệ hộ gia đình tăng,", "tức là khá hơn."]).some((c) => /COMPOUND|DANGLING/.test(c)));
});
