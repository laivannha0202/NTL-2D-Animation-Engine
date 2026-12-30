// Normaliser, validator, cache and recovery run without a model (the worker there is FAKE and the
// GPU errors are INJECTED). The last tests use the real model and are skipped, with a reason, without it.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { openNarrator } from "../../pipeline/tts/index.mjs";
import { hasPython } from "../../pipeline/tts/home.mjs";
import { checkModels } from "../../pipeline/tts/models.mjs";
import { normalize, readInteger, splitSentences } from "../../pipeline/tts/normalize.mjs";
import { validateClip } from "../../pipeline/tts/validate.mjs";
import { writeWav } from "../../pipeline/tts/wav.mjs";

const tmp = mkdtempSync(join(tmpdir(), "ntl-tts-"));
after(() => rmSync(tmp, { recursive: true, force: true }));
const say = (text) => normalize(text).spoken;

test("integers: mười/mươi, lăm, mốt, linh, scales", () => {
  const cases = { 0: "không", 5: "năm", 10: "mười", 11: "mười một", 15: "mười lăm", 21: "hai mươi mốt", 25: "hai mươi lăm", 105: "một trăm linh năm", 1005: "một nghìn không trăm linh năm", 1250: "một nghìn hai trăm năm mươi", 2026: "hai nghìn không trăm hai mươi sáu", 1000000: "một triệu", 1000015: "một triệu không trăm mười lăm", 3000000000: "ba tỷ", 1500000000000: "một nghìn năm trăm tỷ" };
  for (const [n, words] of Object.entries(cases)) assert.equal(readInteger(n), words, n);
});

test("numbers, money, units, percent", () => {
  assert.equal(say("1.250 tỷ đồng"), "một nghìn hai trăm năm mươi tỷ đồng");
  assert.equal(say("12,5%"), "mười hai phẩy năm phần trăm");
  assert.equal(say("tăng 2,5 điểm phần trăm"), "tăng hai phẩy năm điểm phần trăm");
  assert.equal(say("3,7 nghìn tỷ USD"), "ba phẩy bảy nghìn tỷ đô la Mỹ");
  assert.equal(say("$3,7 nghìn tỷ."), "ba phẩy bảy nghìn tỷ đô la.");
  assert.equal(say("tới 340 m/s, -5 °C và 0,05 km²"), "tới ba trăm bốn mươi mét trên giây, âm năm độ C và không phẩy không năm ki lô mét vuông");
});

test("dates, times, years, ranges, ordinals, Roman numerals", () => {
  assert.equal(say("Ngày 2/9/1945"), "Ngày hai tháng chín năm một nghìn chín trăm bốn mươi lăm");
  assert.equal(say("tháng 4/2026"), "tháng tư năm hai nghìn không trăm hai mươi sáu");
  assert.equal(say("lúc 14h30 và 7:00"), "lúc mười bốn giờ ba mươi phút và bảy giờ");
  assert.equal(say("2010-2025"), "hai nghìn không trăm mười đến hai nghìn không trăm hai mươi lăm");
  assert.equal(say("10–20%"), "mười đến hai mươi phần trăm");
  assert.equal(say("đứng thứ 4, hạng 1"), "đứng thứ tư, hạng nhất");
  assert.equal(say("thế kỷ XXI, thế kỷ IV, Thế chiến II, quý III"), "thế kỷ hai mươi mốt, thế kỷ thứ tư, Thế chiến thứ hai, quý ba");
  assert.equal(say("1/3 dân số"), "một phần ba dân số");
});

test("abbreviations, acronyms, names, URLs, NFC", () => {
  assert.equal(say("TP. HCM, v.v."), "thành phố Hồ Chí Minh, vân vân.");
  assert.equal(say("AI của NVIDIA ở ASEAN và NATO"), "ây ai của en vi đi a ở a xê an và na tô");
  assert.equal(say("Liên Hợp Quốc, Singapore, Trung Quốc"), "Liên Hợp Quốc, Singapore, Trung Quốc");
  const url = normalize("Xem https://data.worldbank.org/indicator/NY.GDP nhé");
  assert.equal(url.spoken, "Xem data chấm worldbank chấm org nhé");
  assert.equal(url.problems[0].code, "URL_SHORTENED");
  assert.equal(say("Mã XKQ."), "Mã ích ca quy.");
  assert.equal(say("Vie\u0302\u0323t Nam"), "Việt Nam");
  assert.equal(normalize("GDP", { lexicon: { GDP: "tổng sản phẩm" } }).spoken, "tổng sản phẩm");
});

test("tokens map display characters to spoken characters", () => {
  const { display, spoken, tokens } = normalize("Giá tăng 12,5% (theo GDP).");
  const pairs = tokens.map((t) => [display.slice(...t.display), spoken.slice(...t.spoken)]);
  assert.deepEqual(pairs, [["Giá", "Giá"], ["tăng", "tăng"], ["12,5%", "mười hai phẩy năm phần trăm"], ["theo", "theo"], ["GDP", "GDP"]]);
});

test("sentence splitting keeps numbers and abbreviations whole", () => {
  assert.deepEqual(splitSentences("Dân số TP. Hồ Chí Minh là 9.300.000 người. TS. An nói: tăng 1,5% v.v. là thấp. Vì sao?\nHãy xem."),
    ["Dân số TP. Hồ Chí Minh là 9.300.000 người.", "TS. An nói: tăng 1,5% v.v. là thấp.", "Vì sao?", "Hãy xem."]);
});

/** A tone burst with fades: stands in for speech where only the signal checks matter. */
function tone(seconds, { from = 0, to = seconds, amplitude = 0.3, total = seconds } = {}) {
  const out = new Int16Array(Math.round(total * 48000));
  const a = Math.round(from * 48000), b = Math.round(to * 48000);
  for (let i = a; i < b; i++) out[i] = Math.max(-32767, Math.min(32767, Math.round(amplitude * 32767 * Math.sin((2 * Math.PI * 130 * i) / 48000) * Math.min(1, (i - a) / 960, (b - i) / 960))));
  return out;
}

test("validator reports empty, cut, clipped, implausible and silent-gap clips", () => {
  const codes = (samples, spokenText, extra) => {
    const file = join(tmp, "v.wav");
    writeWav(file, samples);
    return validateClip(file, { spokenText, ...extra }).problems.map((p) => p.code);
  };
  const text = "một hai ba bốn";
  assert.deepEqual(codes(tone(1.2), text), []);
  assert.deepEqual(codes(new Int16Array(48000), text), ["TTS_EMPTY"]);
  assert.ok(codes(tone(1.2).subarray(24000), text).includes("TTS_CUT_START"));
  assert.ok(codes(tone(1.2).subarray(0, 30000), text).includes("TTS_CUT_END"));
  assert.ok(codes(tone(1.2, { amplitude: 1.4 }), text).includes("TTS_CLIPPING"));
  assert.ok(codes(tone(9), text).includes("TTS_DURATION"));
  const gap = tone(3, { to: 0.6 });
  gap.set(tone(3, { from: 2.4 }).subarray(115200), 115200);
  assert.ok(codes(gap, "một hai ba bốn năm sáu bảy tám chín mười").includes("TTS_SILENCE"));
  assert.ok(codes(tone(1.2), text, { asr: { coverage: 0.25, extra: 0 } }).includes("TTS_WORDS_MISSING"));
  assert.ok(codes(tone(1.2), text, { asr: { coverage: 1, extra: 5 } }).includes("TTS_WORDS_REPEATED"));
});

// FAKE worker: writes a tone. Behaviour comes from FAKE_* variables; errors are injected on purpose.
const fake = join(tmp, "fake-worker.mjs");
writeFileSync(fake, `
import { appendFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { writeWav } from ${JSON.stringify(new URL("../../pipeline/tts/wav.mjs", import.meta.url).href)};
const [device, mode, journal] = process.argv.slice(2);
createInterface({ input: process.stdin }).on("line", (line) => {
  const m = JSON.parse(line);
  const reply = (body) => process.stdout.write(JSON.stringify({ id: m.id, ...body }) + "\\n");
  if (m.op === "quit") { reply({ ok: true, data: {} }); process.exit(0); }
  if (m.op === "hello") return reply({ ok: true, data: { backend: "fake-" + device } });
  appendFileSync(journal, device + " " + m.op + " " + m.text + "\\n");
  if (device === "cuda" && mode === "oom" && m.text.includes("hai")) return reply({ ok: false, error: { code: "OOM", message: "LỖI ĐƯỢC TIÊM: CUDA out of memory" } });
  if (mode === "die" && m.text.includes("hai") && !process.env.FAKE_DIED) { if (!journalHas()) process.exit(3); }
  if (mode === "hang") return;
  const s = new Int16Array(48000);
  for (let i = 960; i < 47000; i++) s[i] = Math.round(8000 * Math.sin(i / 60) * Math.min(1, (i - 960) / 960, (47000 - i) / 960));
  writeWav(m.out, s);
  reply({ ok: true, data: { samples: s.length, computeSeconds: 0.5 } });
});
import { readFileSync } from "node:fs";
function journalHas() { return readFileSync(journal, "utf8").split("\\n").filter((l) => l.includes("speak") && l.includes("hai")).length > 1; }
`);
let runs = 0;
function fakeSetup(mode) {
  const journal = join(tmp, `journal-${++runs}.txt`);
  writeFileSync(journal, "");
  return { options: { cacheDir: join(tmp, `cache-${runs}`), launch: ({ device }) => [process.execPath, [fake, device, mode, journal]] }, calls: () => readFileSync(journal, "utf8").trim().split("\n").filter(Boolean) };
}
const line = (lineId, displayText, extra = {}) => ({ lineId, displayText, spokenText: "", ...extra });
const LINES = [line("l1", "câu số một"), line("l2", "câu số hai"), line("l3", "câu số ba")];

test("cache: unchanged sentences are not remade, damaged entries are, seeds and lexicon count", async () => {
  const { options, calls } = fakeSetup("ok");
  let narrator = await openNarrator({ ...options, device: "CPU_ONLY" });
  const first = await narrator.speak(LINES[0]);
  const again = await narrator.speak(line("l9", "câu số một", { emotion: "curious" }));
  assert.equal(first.cached, false);
  assert.deepEqual([again.cached, again.key, again.lineId], [true, first.key, "l9"]);
  assert.ok(again.validation.problems.some((p) => p.code === "TTS_PROSODY_UNSUPPORTED"));
  writeFileSync(first.file, "hỏng");
  const remade = await narrator.speak(LINES[0]);
  assert.deepEqual([remade.cached, remade.sha256], [false, first.sha256]);
  assert.notEqual((await narrator.speak(LINES[1])).key, first.key);
  await narrator.close();
  narrator = await openNarrator({ ...options, device: "CPU_ONLY", lexicon: { một: "mốt" } });
  assert.notEqual((await narrator.speak(LINES[0])).key, first.key);
  await narrator.close();
  assert.equal(calls().length, 4);
});

test("INJECTED GPU out of memory: bounded retry, then CPU, no sentence lost", async () => {
  const { options, calls } = fakeSetup("oom");
  const narrator = await openNarrator({ ...options, device: "GPU_PREFERRED" });
  assert.equal(narrator.backend, "pytorch-cuda");
  const clips = [];
  for (const l of LINES) clips.push(await narrator.speak(l));
  assert.deepEqual(clips.map((c) => [c.lineId, c.backend]), [["l1", "pytorch-cuda"], ["l2", "onnx-cpu"], ["l3", "onnx-cpu"]]);
  assert.equal(calls().filter((c) => c.startsWith("cuda") && c.includes("hai")).length, 2);
  assert.ok(narrator.events.some((e) => e.includes("out of memory")));
  assert.equal(narrator.backend, "onnx-cpu");
  await narrator.close();
});

test("a dead worker is restarted; a silent one times out; cancel stops the call", async () => {
  const dying = fakeSetup("die");
  let narrator = await openNarrator({ ...dying.options, device: "CPU_ONLY" });
  assert.equal((await narrator.speak(LINES[1])).samples, 48000);
  assert.equal(dying.calls().length, 2);
  await narrator.close();

  const hung = fakeSetup("hang");
  narrator = await openNarrator({ ...hung.options, device: "CPU_ONLY", timeout: 400 });
  await assert.rejects(narrator.speak(LINES[0]), { code: "TIMEOUT" });
  assert.equal(hung.calls().length, 2);
  await narrator.close();

  narrator = await openNarrator({ ...hung.options, device: "CPU_ONLY" });
  const controller = new AbortController();
  const speaking = narrator.speak(LINES[2], { signal: controller.signal });
  setTimeout(() => controller.abort(), 100);
  await assert.rejects(speaking, { name: "AbortError" });
  await narrator.close();
});

const absent = await checkModels(["tts", "codec"]).then(() => (hasPython("tts-venv") ? false : "chưa có tts-venv"), (error) => error.message);

test("real model: same sentence gives the same bytes; offline worker refuses the network", { skip: absent, timeout: 300_000 }, async () => {
  const open = () => openNarrator({ device: "CPU_ONLY", cacheDir: mkdtempSync(join(tmp, "real-")) });
  const text = "Đại dương hấp thụ phần lớn lượng nhiệt dư thừa.";
  const clips = [];
  for (let i = 0; i < 2; i++) {
    const narrator = await open();
    assert.equal(narrator.info.offline, true);
    clips.push(await narrator.speak(line("r", text)));
    await narrator.close();
  }
  assert.equal(clips[0].sha256, clips[1].sha256);
  assert.equal(clips[0].validation.ok, true, JSON.stringify(clips[0].validation.problems));
  assert.ok(existsSync(clips[1].file));
});
