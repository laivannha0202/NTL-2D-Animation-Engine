// Editorial flow on the fake project (DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ): no model, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validate } from "../../pipeline/schemas/validate.mjs";
import { analyzeTopic, checkScreenText, checkScript, compileShots, critique, direct, estimateSeconds, extractClaims, judgeSupport, outline, writeScript } from "../../pipeline/editorial/index.mjs";
import { fixtureAi } from "../../pipeline/editorial/fixture-ai.mjs";
import { checkClaims, checkLines, checkShots } from "../../pipeline/factcheck/index.mjs";
import { extractNumbers } from "../../pipeline/factcheck/numbers.mjs";
import { fixtureProvider, research } from "../../pipeline/research/index.mjs";

const schema = (name) => JSON.parse(readFileSync(new URL(`../../pipeline/schemas/${name}.json`, import.meta.url)));
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/editorial/${name}.json`, import.meta.url)));
const ok = (name, data) => assert.deepEqual(validate(schema(name), data), []);
const NOW = new Date("2026-12-01T00:00:00Z");
const blocking = (problems) => problems.filter((p) => ["CRITICAL", "HIGH"].includes(p.severity));

async function project() {
  const ai = fixtureAi();
  const brief = await analyzeTopic("Internet trong hộ gia đình ở Quốc gia Mẫu A", { ai });
  const sources = fixture("sources"), evidence = fixture("evidence"), datasets = fixture("datasets");
  const { claims, problems } = checkClaims({ claims: await extractClaims(brief, { sources, evidence, datasets }, { ai }), sources, evidence, datasets, now: NOW });
  const facts = { claims, datasets, sources, evidence };
  const plan = await outline(brief, facts, { ai });
  const narration = await writeScript(plan, facts, { ai });
  return { ai, brief, facts, plan, narration, claimProblems: problems };
}

/** A timeline as the orchestrator would measure it: words spread evenly at four syllables a second. */
function timelineOf(narration, storyboard) {
  let at = 0;
  const lines = narration.lines.map((line) => {
    const start = at;
    const words = [...line.displayText.matchAll(/[^\s,.]+(?:[.,]\d+)*%?/g)].map((m) => {
      const word = { text: m[0], from: m.index, to: m.index + m[0].length, start: at, end: at + 12000, matched: true };
      at += 12000;
      return word;
    });
    const end = at;
    at += 16800;
    return { lineId: line.lineId, chapterId: line.chapterId, start, end, words };
  });
  let frame = 0;
  const shots = storyboard.shots.map((shot, i) => {
    const last = lines.find((l) => l.lineId === shot.lineIds.at(-1));
    const endFrame = Math.ceil((i === storyboard.shots.length - 1 ? at : last.end + 16800) / 1600);
    const out = { shotId: shot.shotId, start: frame * 1600, end: endFrame * 1600, startFrame: frame, frames: endFrame - frame, lineIds: shot.lineIds };
    frame = endFrame;
    return out;
  });
  return { rate: 48000, fps: 30, samples: frame * 1600, frames: frame, lines, shots };
}

test("fixture project passes every check with zero problems", async () => {
  const { ai, brief, facts, plan, narration, claimProblems } = await project();
  ok("brief", brief);
  ok("outline", plan);
  ok("narration", narration);
  for (const c of facts.claims) ok("claim", c);
  for (const s of facts.sources) ok("source", s);
  for (const d of facts.datasets) ok("dataset", d);
  assert.deepEqual(claimProblems, []);
  assert.deepEqual(await critique(narration, facts, { ai, outline: plan, targetSeconds: [15, 25] }), []);
});

test("a topic's premise is listed to be verified, never assumed", async () => {
  const brief = await analyzeTopic("Vì sao internet làm Quốc gia Mẫu A giàu lên?", { ai: fixtureAi() });
  assert.ok(brief.assumptions.some((a) => a.text === "internet làm Quốc gia Mẫu A giàu lên" && a.status === "UNVERIFIED"));
});

test("nothing is written when no fact is verified", async () => {
  const claims = fixture("claims").map((c) => ({ ...c, status: "UNVERIFIED" }));
  await assert.rejects(outline(fixture("brief"), { claims, datasets: [] }, { ai: fixtureAi() }), { code: "NEEDS_RESEARCH" });
});

test("a rewording that changes a figure is caught and the faithful text kept", async () => {
  const { facts, plan, narration } = await project();
  const bad = structuredClone(narration);
  bad.lines[3].displayText = "Như vậy tỷ lệ chỉ tăng 5%.";
  let calls = 0;
  const ai = { name: "fixture", ask: async () => (calls++ ? narration : bad) };
  const written = await writeScript(plan, facts, { ai });
  assert.equal(calls, 2);
  assert.equal(written.lines[3].displayText, narration.lines[3].displayText);
});

test("script checks: repetition, copying, length, spoken numbers, structure", () => {
  const line = (lineId, displayText, spokenText = "") => ({ lineId, chapterId: "ch-1", claimIds: [], displayText, spokenText });
  const passage = "Theo cuộc điều tra mô phỏng, tỷ lệ hộ gia đình có internet tại Quốc gia Mẫu A đạt 20% năm 2020.";
  const run = (lines, options) => checkScript({ lines }, { evidence: [{ text: passage }] }, options).map((p) => p.code);
  assert.deepEqual(run([line("a", "Mạng internet đã đến nhiều gia đình hơn."), line("b", "Mạng internet đã đến nhiều gia đình hơn trước.")]), ["REPEATED_IDEA"]);
  assert.deepEqual(run([line("a", passage)]), ["COPIED_PASSAGE"]);
  assert.deepEqual(run([line("a", `${"rất ".repeat(40)}dài.`)]), ["SENTENCE_TOO_LONG"]);
  assert.deepEqual(run([line("a", "Tỷ lệ là 25% năm 2025.", "Tỷ lệ là hai mươi lăm phần trăm năm hai nghìn không trăm hai mươi lăm.")]), []);
  assert.deepEqual(run([line("a", "Có 3 khu vực.", "Có ba khu vực.")]), []);
  assert.deepEqual(run([line("a", "Tỷ lệ là 25%.", "Tỷ lệ là ba mươi lăm phần trăm.")]), ["SPOKEN_MISMATCH"]);
  const chapters = [{ chapterId: "ch-1", part: "CONCLUSION", claimIds: [] }, { chapterId: "ch-2", part: "HOOK", claimIds: [] }];
  assert.deepEqual(run([line("a", "Xong.")], { outline: { chapters } }), ["STRUCTURE_ORDER", "EMPTY_CHAPTER"]);
});

test("storyboard shows the change with dataset values and compiles for both orientations", async () => {
  const { facts, narration } = await project();
  const { claims, datasets } = facts;
  const storyboard = direct({ narration, claims, datasets, assets: [], profile: {} });
  ok("storyboard", storyboard);
  const chart = storyboard.shots.find((s) => s.layers[0].component === "beforeAfter");
  assert.deepEqual([chart.layers[0].props.left.value, chart.layers[0].props.right.value, chart.layers[0].props.unit], [20, 25, "%"]);
  assert.deepEqual(chart.lineIds, ["l-002", "l-003"]);
  // Once the first picture has had its time, the same data is shown another way.
  const after = storyboard.shots[storyboard.shots.indexOf(chart) + 1];
  assert.deepEqual([after.lineIds, after.transition.type, after.layers[0].component], [["l-004"], "continue", "barChart"]);
  assert.deepEqual(after.layers[0].props.series.map((s) => s.value), [20, 25]);
  assert.deepEqual(checkShots({ shots: storyboard.shots, claims, datasets }), []);

  const timeline = timelineOf(narration, storyboard);
  ok("timeline", timeline);
  for (const portrait of [false, true]) {
    const input = { storyboard, timeline, claims, style: "clean-documentary", profile: { portrait }, watermark: "DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ" };
    const shots = compileShots(input);
    for (const shot of shots) ok("shot", shot);
    assert.deepEqual(compileShots(input), shots);
    assert.deepEqual(checkShots({ shots, claims, datasets }), []);
    const shot = shots.find((s) => s.id === chart.shotId), time = timeline.shots.find((s) => s.shotId === chart.shotId);
    assert.match(shot.source, /^Nguồn: .*Thống kê/);
    // Every picture is there from the cut.
    assert.ok(shots.every((s) => s.layers[0].cues.some((c) => c.action === "reveal" && c.t === 0)));
    assert.deepEqual(checkScreenText(shots, { lines: narration.lines }), []);
    // "25%" lights up when the narrator reaches it.
    const word = timeline.lines[2].words.find((w) => w.text === "25%");
    assert.ok(shot.layers[0].cues.some((c) => c.target === "2025" && c.action === "highlight" && Math.abs(c.t - (word.start - time.start) / 48000) < 0.001));
  }
});

const pick = (text, datasets = [], claims = [], extra = {}) => {
  const line = { lineId: "l-001", chapterId: "ch-1", claimIds: claims.map((c) => c.claimId), displayText: text, spokenText: "", narratorId: "n" };
  const storyboard = direct({ narration: { narratorId: "n", lines: [line] }, claims, datasets, ...extra });
  return storyboard.shots[0];
};
const data = (rows, unit = "%", title = "Số liệu mô phỏng") => ({ datasetId: "d1", sourceId: "s1", title, unit, rows: rows.map(([id, value, label = id, period = ""]) => ({ id, label, value, period })) });
const about = (value, statement = "Số liệu mô phỏng.") => ({ claimId: "c", statement, type: "statistic", sourceIds: ["s1"], value, unit: "", calculation: "" });

test("the picture follows the meaning of the line", () => {
  const series = data([["2021", -3, "2021", "2021"], ["2022", null, "2022", "2022"], ["2023", 4, "2023", "2023"]], "tỷ đồng", "Cân đối mô phỏng");
  const trend = pick("Cân đối đi từ -3 tỷ đồng lên 4 tỷ đồng.", [series], [about(4)]).layers[0];
  assert.equal(trend.component, "lineChart");
  assert.deepEqual(trend.props.series[0].values, [-3, null, 4]);
  assert.equal(pick("Miền bắc chiếm 60%.", [data([["bac", 60, "Bắc"], ["nam", 40, "Nam"]])], [about(60)]).layers[0].component, "donutChart");
  const long = data([["a", 12, "Khu vực có tên rất dài số một"], ["b", 30, "Khu vực có tên rất dài số hai"], ["c", 7, "Khu vực ba"]], "người");
  assert.equal(pick("Khu vực hai có 30 người.", [long], [about(30)]).layers[0].component, "hbarChart");
  const map = pick("Hàng đi từ Việt Nam sang Nhật Bản.").layers[0];
  assert.deepEqual([map.component, map.props.highlight, map.props.routes.length], ["worldMap", ["VNM", "JPN"], 1]);
  // A made-up country is not on any map.
  assert.notEqual(pick("Đây là Quốc gia Mẫu A.").layers[0].component, "worldMap");
  assert.equal(pick("Quy trình gồm: thu gom, phân loại, rồi tái chế.").layers[0].component, "flow");
  assert.deepEqual(pick("Giá điện giảm khiến tiêu thụ tăng.").layers[0].props.layout, "cause");
  const asset = { assetId: "a1", file: "assets/x.png", sha256: "a".repeat(64), attribution: "Tác giả mô phỏng", width: 100, height: 100, subject: "nhà máy điện", rightsStatus: "approved" };
  const photo = pick("Đây là nhà máy điện.", [], [], { assets: [asset] });
  assert.equal(photo.layers[0].component, "photo");
  assert.ok(photo.fallback.layers.length);
  assert.notEqual(pick("Đây là nhà máy điện.", [], [], { assets: [{ ...asset, rightsStatus: "unknown" }] }).layers[0].component, "photo");
});

test("text shots do not repeat one component three times running", () => {
  const lines = ["Một ý mở đầu.", "Ý thứ hai khác hẳn.", "Ý thứ ba lại khác.", "Ý thứ tư để kiểm tra.", "Ý cuối."].map((displayText, i) => ({ lineId: `l${i}`, chapterId: "ch-1", claimIds: [], displayText }));
  const used = direct({ narration: { lines } }).shots.map((s) => s.layers[0].component);
  assert.ok(used.every((c, i) => i < 2 || c !== used[i - 1] || c !== used[i - 2]), used.join(","));
});

test("schema refuses unknown components and props", () => {
  const shot = (component, props) => ({ id: "s", duration: 1, type: "x", layers: [{ id: "a", component, props, cues: [] }], camera: { type: "still" }, transition: { in: "cut" } });
  ok("shot", shot("title", { text: "Chữ" }));
  assert.ok(validate(schema("shot"), shot("iframe", { src: "x" })).length);
  assert.ok(validate(schema("shot"), shot("title", { text: "Chữ", onload: "alert(1)" })).length);
});

test("research on the fake web, then recorded AI answers, stays clean end to end", async () => {
  const provider = fixtureProvider(fileURLToPath(new URL("./fixtures/project/sources", import.meta.url)));
  const ai = fixtureAi();
  const brief = await analyzeTopic(fixture("brief").topic, { ai });
  const found = await research(brief, { provider, now: NOW });
  const claimed = await extractClaims(brief, found, { ai });
  const { claims, problems } = checkClaims({ claims: claimed, ...found, now: NOW });
  assert.deepEqual(problems, []);
  const facts = { claims, ...found };
  const narration = await writeScript(await outline(brief, facts, { ai }), facts, { ai });
  assert.deepEqual(blocking(checkLines({ lines: narration.lines, claims, datasets: found.datasets })), []);
  const storyboard = direct({ narration, claims, datasets: found.datasets });
  assert.ok(storyboard.shots.some((s) => s.layers[0].component === "beforeAfter"));
  assert.deepEqual(checkShots({ shots: storyboard.shots, claims, datasets: found.datasets }), []);
  const seconds = estimateSeconds(narration.lines);
  assert.ok(seconds >= 15 && seconds <= 25, `${seconds}`);
  assert.ok(narration.lines.some((l) => extractNumbers(l.displayText).some((n) => n.value === 25)));
});

test("judgeSupport asks only about foreign quotes that already pass the code checks", async () => {
  const sources = [{ sourceId: "wb", title: "Mock indicators", publisher: "World Bank (mock)", canonicalUrl: "https://wb.example/", official: true, publishedAt: "2026-01-01" }];
  const quote = "In 2024, 72.8 percent of households in Viet Nam had internet access.";
  const evidence = [{ sourceId: "wb", text: quote, lang: "en" }];
  const claim = (claimId, value) => ({ claimId, statement: `Năm 2024, ${String(value).replace(".", ",")}% hộ gia đình ở Việt Nam có internet.`, type: "statistic", sourceIds: ["wb"], value, unit: "%", location: "Việt Nam", period: "2024", support: [{ sourceId: "wb", quote }] });
  const claims = [claim("right", 72.8), claim("wrong", 78.2)];
  const asked = [];
  const fixtureOne = fixtureAi();
  const ai = { name: "fixture", ask: (request) => { asked.push(request); return fixtureOne.ask(request); } };
  const judgements = await judgeSupport(claims, { sources, evidence, datasets: [] }, { ai });
  assert.deepEqual(judgements.map((j) => [j.claimId, j.supports]), [["right", "yes"]]);
  assert.deepEqual(Object.keys(asked[0].input.EXTERNAL_DATA), ["claim", "quote", "context"]);
  const checked = checkClaims({ claims, sources, evidence, judgements, now: NOW }).claims;
  assert.deepEqual(checked.map((c) => c.status), ["ATTRIBUTED", "UNVERIFIED"]);
  for (const c of checked) ok("claim", c);
});

test("screen text is cut only between clauses, and a cut one is caught", () => {
  const long = "Như vậy tỷ lệ tăng 5 điểm phần trăm, tức là tăng tương đối 25% trong giai đoạn này.";
  assert.equal(pick(long).layers[0].props.text, "Như vậy tỷ lệ tăng 5 điểm phần trăm");
  // No safe place to cut: the whole sentence stays.
  const plain = "Mạng internet đang dần trở thành một phần quen thuộc của rất nhiều gia đình nhỏ.";
  assert.equal(pick(plain).layers[0].props.text, plain.slice(0, -1));
  const shot = (text) => ({ id: "s", layers: [{ id: "main", component: "summary", props: { items: [{ id: "a", text }] } }] });
  const lines = [{ displayText: long }, { displayText: plain }];
  const found = (text) => checkScreenText([shot(text)], { lines }).map((p) => p.code);
  for (const bad of ["Như vậy tỷ lệ tăng 5 điểm phần trăm, tức là tăng", "Tỷ lệ tăng 5", "Tỷ lệ tăng 5 điểm", "Đây là dữ liệu mô phỏng, chỉ dùng", "Dân số của", "Điện và", "Mạng internet đang dần trở thành một phần quen"]) assert.ok(found(bad).length, bad);
  for (const good of [long, plain.slice(0, -1), "Như vậy tỷ lệ tăng 5 điểm phần trăm", "Tiêu thụ tăng", "Số liệu năm 2025", "Tỷ lệ đạt 25%"]) assert.deepEqual(found(good), [], good);
});
