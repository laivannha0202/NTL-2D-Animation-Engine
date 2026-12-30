// T20: every wrong case has to be caught, and correct text has to pass with no problem at all.
// All data here is made up: DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cagr, changeWording, componentTotal, convertCurrency, convertUnit, extractNumbers, extractSpoken, percentChange, percentagePoints, priceBasis } from "../../pipeline/factcheck/numbers.mjs";
import { checkClaims, checkLines, checkShots, evaluate } from "../../pipeline/factcheck/index.mjs";

const NOW = "2026-12-01T00:00:00Z";
const PLACE = "Quốc gia Mẫu A";
const codes = (problems) => problems.map((p) => p.code);
const source = (id, publisher, extra = {}) => ({ sourceId: id, title: `Báo cáo mô phỏng ${PLACE}`, publisher, canonicalUrl: `https://${id}.example/`, publishedAt: "2026-02-01", originFamily: id, contentHash: id, ...extra });
const passage = (sourceId, text) => ({ sourceId, text });
const claim = (id, statement, extra = {}) => ({ claimId: id, statement, type: "statistic", sourceIds: ["s1", "s2"], value: null, unit: "", location: PLACE, period: "2025", calculation: "", ...extra });

const SENTENCES = {
  net20: `Tỷ lệ hộ gia đình có internet tại ${PLACE} đạt 20% năm 2020.`,
  net25: `Tỷ lệ hộ gia đình có internet tại ${PLACE} đạt 25% năm 2025.`,
  gdp: `Tổng sản phẩm quốc nội của ${PLACE} đạt 1.250 tỷ đồng năm 2025.`,
  trade: `Kim ngạch xuất khẩu của ${PLACE} đạt 3,7 nghìn tỷ USD năm 2025.`,
  people: `Dân số ${PLACE} là 12,5 triệu người năm 2025.`,
  area: `Diện tích rừng của ${PLACE} là 4.200 km² năm 2025.`,
  temp: `Nhiệt độ trung bình của ${PLACE} giảm -1,5 độ C trong tháng lạnh nhất năm 2025.`,
  cause: `Giá điện giảm khiến lượng điện tiêu thụ của ${PLACE} tăng năm 2025.`,
  forecast: `${PLACE} dự báo đạt 30 triệu thuê bao di động vào năm 2030.`,
  school: `${PLACE} có 1.200 trường học năm 2025.`,
};
const SOURCES = [source("s1", "Cơ quan Thống kê Quốc gia Mẫu A", { official: true }), source("s2", "Đại học Mẫu B")];
const EVIDENCE = Object.values(SENTENCES).flatMap((text, i) => [passage("s1", text), passage("s2", `Khảo sát riêng số ${i + 1} của trường ghi nhận: ${text}`)]);
const DATA = [{ datasetId: "d1", sourceId: "s1", title: `Tỷ lệ hộ gia đình có internet, ${PLACE}`, unit: "%", period: "2020–2025", rows: [{ id: "2020", label: "2020", value: 20, period: "2020" }, { id: "2025", label: "2025", value: 25, period: "2025" }] }];
const CLAIMS = [
  claim("net20", SENTENCES.net20, { value: 20, unit: "%", period: "2020", historical: true }),
  claim("net25", SENTENCES.net25, { value: 25, unit: "%" }),
  claim("pp", `Tỷ lệ hộ gia đình có internet tại ${PLACE} tăng 5 điểm phần trăm từ 2020 đến 2025.`, { type: "calculation", sourceIds: ["s1"], value: 5, unit: "điểm phần trăm", period: "2020–2025", calculation: "pp([d1:2020], [d1:2025])" }),
  claim("pct", `Tỷ lệ hộ gia đình có internet tại ${PLACE} tăng tương đối 25% từ 2020 đến 2025.`, { type: "calculation", sourceIds: ["s1"], value: 25, unit: "%", period: "2020–2025", calculation: "pct([d1:2020], [d1:2025])" }),
  claim("gdp", SENTENCES.gdp, { value: 1250, unit: "tỷ đồng" }),
  claim("trade", SENTENCES.trade, { value: 3.7, unit: "nghìn tỷ USD" }),
  claim("people", SENTENCES.people, { value: 12.5, unit: "triệu người" }),
  claim("area", SENTENCES.area, { value: 4200, unit: "km²" }),
  claim("temp", SENTENCES.temp, { value: -1.5, unit: "°C" }),
  claim("cause", SENTENCES.cause, { type: "causal" }),
  claim("forecast", SENTENCES.forecast, { type: "forecast", value: 30, unit: "triệu thuê bao", period: "2030" }),
  claim("school", SENTENCES.school, { value: 1200, unit: "trường học" }),
];
const world = { sources: SOURCES, evidence: EVIDENCE, datasets: DATA, now: NOW };
const checked = () => checkClaims({ claims: CLAIMS, ...world });
const say = (text, ...claimIds) => ({ lineId: "l1", displayText: text, claimIds });

test("correct claims are accepted without problems", () => {
  const { claims, problems } = checked();
  assert.deepEqual(problems, []);
  assert.deepEqual(claims.filter((c) => !["SUPPORTED", "ATTRIBUTED"].includes(c.status)), []);
  assert.equal(claims.find((c) => c.claimId === "net25").status, "SUPPORTED");
  assert.equal(claims.find((c) => c.claimId === "pp").status, "ATTRIBUTED");
  assert.match(claims.find((c) => c.claimId === "pp").attribution, /Thống kê/);
});

const CORRECT = [
  say(`Năm 2020, 20% hộ gia đình ở ${PLACE} có internet.`, "net20"),
  say("Đến năm 2025, tỷ lệ này đã là 25%.", "net25"),
  say("Cứ bốn hộ thì một hộ đã có mạng, tức 25 phần trăm.", "net25"),
  say("Như vậy tỷ lệ tăng 5 điểm phần trăm.", "pp"),
  say("Tính tương đối, mức tăng là 25%.", "pct"),
  say("Tỷ lệ hộ có internet tăng 25% so với trước.", "pct"),
  say("Từ 20% năm 2020, tỷ lệ tăng lên 25% năm 2025.", "net20", "net25"),
  say("Tỷ lệ tăng từ 20% lên 25%.", "net20", "net25"),
  say("Con số đã tăng thêm 5 điểm phần trăm, tức tăng 25%.", "net20", "net25"),
  say("Trong giai đoạn 2020–2025, tỷ lệ tăng khoảng 5 điểm phần trăm.", "pp"),
  say("Theo cơ quan thống kê, quy mô kinh tế đạt 1.250 tỷ đồng.", "gdp"),
  say("Quy mô kinh tế năm 2025 là hơn 1.200 tỷ đồng.", "gdp"),
  say("Nền kinh tế đạt khoảng 1.300 tỷ đồng.", "gdp"),
  say("Con số của năm 2025 là gần 1.300 tỷ đồng.", "gdp"),
  say("Xuất khẩu đạt 3,7 nghìn tỷ USD.", "trade"),
  say("Xuất khẩu năm 2025 đạt 3.700 tỷ USD.", "trade"),
  say(`${PLACE} có 12,5 triệu người.`, "people"),
  say("Dân số là hơn 12 triệu người.", "people"),
  say("Dân số đạt khoảng mười hai phẩy năm triệu người.", "people"),
  say("Rừng che phủ 4.200 km².", "area"),
  say("Diện tích rừng là khoảng 4.000 km².", "area"),
  say("Tháng lạnh nhất ghi nhận âm 1,5 độ C.", "temp"),
  say("Giá điện giảm khiến người dân dùng điện nhiều hơn.", "cause"),
  say("Nguyên nhân là giá điện đã giảm, nên tiêu thụ tăng.", "cause"),
  say("Số thuê bao di động dự báo đạt 30 triệu thuê bao vào năm 2030.", "forecast"),
  say("Theo dự báo, năm 2030 sẽ có khoảng 30 triệu thuê bao.", "forecast"),
  say(`Năm 2025, ${PLACE} có 1.200 trường học.`, "school"),
  say("Cả nước có hơn một nghìn trường học.", "school"),
  say("Vậy điều gì đã thay đổi?"),
  say("Chúng ta hãy cùng tìm hiểu từng bước."),
  say("Câu hỏi là: mạng internet đã đến với bao nhiêu gia đình?"),
  say("Hãy nhìn vào biểu đồ dưới đây."),
  say("Đây là dữ liệu mô phỏng, chỉ dùng để kiểm thử."),
  say("Phần tiếp theo nói về diện tích rừng."),
];

test(`no false alarm on ${CORRECT.length} correct Vietnamese sentences`, () => {
  assert.ok(CORRECT.length >= 30);
  const { claims } = checked();
  const flagged = CORRECT.flatMap((line) => checkLines({ lines: [line], claims, datasets: DATA }).map((p) => `${line.displayText} → ${p.code} ${p.message}`));
  assert.deepEqual(flagged, []);
});

const WRONG = [
  ["PERCENT_VS_POINT", say("Tỷ lệ tăng 5% trong giai đoạn này.", "net20", "net25")],
  ["PERCENT_VS_POINT", say("Tỷ lệ tăng 5%.", "pp")],
  ["WRONG_NUMBER", say("Đến năm 2025, tỷ lệ này đã là 35%.", "net25")],
  ["WRONG_NUMBER", say("Tỷ lệ tăng 20%.", "net20", "net25")],
  ["WRONG_NUMBER", say("Tỷ lệ giảm 5 điểm phần trăm.", "net20", "net25")],
  ["WRONG_NUMBER", say("Quy mô kinh tế đạt 1.250 triệu đồng.", "gdp")],
  ["WRONG_NUMBER", say("Xuất khẩu đạt 3,7 tỷ USD.", "trade")],
  ["WRONG_NUMBER", say("Dân số đạt mười lăm triệu người.", "people")],
  ["WRONG_UNIT", say("Quy mô kinh tế đạt 1.250 tỷ USD.", "gdp")],
  ["WRONG_UNIT", say("Rừng che phủ 4.200 ha.", "area")],
  ["WRONG_YEAR", say("Năm 2024, tỷ lệ này đã là 25%.", "net25")],
  ["WRONG_DIRECTION", say("Tỷ lệ hộ có internet đã giảm.", "pp")],
  ["UNSUPPORTED_SENTENCE", say("Có tới 90% trường học đã nối mạng.")],
  ["UNSUPPORTED_SENTENCE", say(`Người dân ${PLACE} rất thích mạng xã hội.`)],
  ["UNSUPPORTED_SENTENCE", say("Mạng internet giúp mọi gia đình giàu lên.")],
  ["CAUSAL_UNSUPPORTED", say("Nhờ đó tỷ lệ đạt 25%.", "net25")],
  ["FORECAST_AS_FACT", say("Năm 2030 có 30 triệu thuê bao.", "forecast")],
  ["UNKNOWN_CLAIM", say("Con số đó là 25%.", "khong-co")],
];

test("every wrong sentence is caught", () => {
  const { claims } = checked();
  for (const [code, line] of WRONG) {
    const found = codes(checkLines({ lines: [line], claims, datasets: DATA }));
    assert.ok(found.includes(code), `${line.displayText}: cần ${code}, nhận ${found}`);
  }
});

const one = (c, extra = {}) => {
  const out = checkClaims({ claims: [c], ...world, ...extra });
  return { ...out.claims[0], codes: codes(out.problems) };
};

test("two sites reposting one release count as one origin", () => {
  const text = SENTENCES.net25;
  const sources = [source("r1", "Báo Mẫu Một", { originFamily: "", contentHash: "h" }), source("r2", "Báo Mẫu Hai", { originFamily: "", contentHash: "h" })];
  const result = one(claim("c", text, { value: 25, unit: "%", sourceIds: ["r1", "r2"] }), { sources, evidence: [passage("r1", text), passage("r2", text)], datasets: [] });
  assert.equal(result.status, "UNVERIFIED");
  assert.ok(result.codes.includes("SINGLE_SOURCE"));
  // The same words under different hashes are still one release.
  sources[1].contentHash = "other";
  assert.equal(one(claim("c", text, { value: 25, unit: "%", sourceIds: ["r1", "r2"] }), { sources, evidence: [passage("r1", text), passage("r2", text)], datasets: [] }).status, "UNVERIFIED");
});

test("one official statistic is attributed, social media alone proves nothing", () => {
  const c = claim("c", SENTENCES.net25, { value: 25, unit: "%", sourceIds: ["s1"] });
  assert.equal(one(c).status, "ATTRIBUTED");
  const social = [source("f", "Trang cá nhân", { canonicalUrl: "https://facebook.com/x" })];
  const result = one({ ...c, sourceIds: ["f"] }, { sources: social, evidence: [passage("f", SENTENCES.net25)], datasets: [] });
  assert.equal(result.status, "UNVERIFIED");
  assert.ok(result.codes.includes("SOCIAL_ONLY"));
});

test("an old figure is outdated, and has to be dated when told", () => {
  const sources = [source("o", "Cơ quan Thống kê Quốc gia Mẫu A", { official: true, publishedAt: "2016-01-01" })];
  const text = `Tỷ lệ hộ gia đình có internet tại ${PLACE} đạt 12% năm 2015.`;
  const result = one(claim("c", text, { value: 12, unit: "%", period: "2015", sourceIds: ["o"] }), { sources, evidence: [passage("o", text)], datasets: [] });
  assert.equal(result.status, "OUTDATED");
  assert.equal(result.policy, "narrow");
  assert.ok(codes(checkLines({ lines: [say("Tỷ lệ này hiện nay là 12%.", "c")], claims: [result] })).includes("OUTDATED_WITHOUT_PERIOD"));
});

test("a source that does not carry the value, unit, period, place or conclusion does not support it", () => {
  const c = claim("c", SENTENCES.net25, { value: 25, unit: "%", sourceIds: ["s1"] });
  const against = (changes, text = SENTENCES.net25) => one({ ...c, ...changes }, { evidence: [passage("s1", text)], sources: [SOURCES[0]], datasets: [] });
  assert.ok(against({ value: 52, statement: SENTENCES.net25.replace("25%", "52%") }).codes.includes("WRONG_NUMBER"));
  assert.ok(against({ unit: "hộ" }).codes.includes("WRONG_UNIT"));
  assert.ok(against({ period: "2024", statement: SENTENCES.net25.replace("2025", "2024") }).codes.includes("WRONG_PERIOD"));
  assert.ok(against({ location: "Quốc gia Mẫu Z" }).codes.includes("WRONG_LOCATION"));
  const unrelated = against({ statement: `Người dân ${PLACE} hạnh phúc hơn nhờ có internet.`, value: null, unit: "", type: "fact" });
  assert.equal(unrelated.status, "UNVERIFIED");
  const opposite = against({ statement: `${PLACE} không cấm xe máy ở trung tâm.`, value: null, unit: "", type: "fact", period: "" }, `${PLACE} cấm xe máy ở trung tâm.`);
  assert.equal(opposite.status, "UNVERIFIED");
});

test("correlation and forecasts are not turned into causes and facts", () => {
  const text = `Ở ${PLACE}, lượng điện tiêu thụ tương quan với giá điện năm 2025.`;
  const causal = one(claim("c", SENTENCES.cause, { type: "causal", sourceIds: ["s1"] }), { evidence: [passage("s1", text)], datasets: [] });
  assert.equal(causal.status, "UNVERIFIED");
  assert.ok(causal.codes.includes("CAUSATION_UNSUPPORTED"));
  const hedged = `${PLACE} dự kiến đạt 25% hộ gia đình có internet năm 2025.`;
  const fact = one(claim("c", SENTENCES.net25, { value: 25, unit: "%", sourceIds: ["s1"] }), { sources: [SOURCES[0]], evidence: [passage("s1", hedged)], datasets: [] });
  assert.ok(fact.codes.includes("FORECAST_AS_FACT"));
});

test("a new figure that contradicts an old one is surfaced", () => {
  const c = claim("c", SENTENCES.net25, { value: 25, unit: "%", sourceIds: ["s1"] });
  const revised = source("s3", "Ngân hàng Mẫu C", { publishedAt: "2026-09-01" });
  const newText = `Tỷ lệ hộ gia đình có internet tại ${PLACE} đạt 31% năm 2025.`;
  const newer = one(c, { sources: [SOURCES[0], revised], evidence: [passage("s1", SENTENCES.net25), passage("s3", newText)], datasets: [] });
  assert.equal(newer.status, "OUTDATED");
  assert.ok(newer.codes.includes("REVISED_BY_NEWER"));
  const rival = one(c, { sources: [SOURCES[0], { ...revised, publishedAt: "2026-01-01" }], evidence: [passage("s1", SENTENCES.net25), passage("s3", newText)], datasets: [] });
  assert.equal(rival.status, "DISPUTED");
  assert.ok(codes(checkLines({ lines: [say("Tỷ lệ này là 25%.", "c")], claims: [rival] })).includes("DISPUTE_HIDDEN"));
});

test("unverified information stops a central claim and drops a side one", () => {
  const c = claim("c", "Có 7 sân bay mới.", { value: 7, unit: "sân bay", sourceIds: [] });
  const central = one({ ...c, central: true });
  assert.equal(central.status, "UNVERIFIED");
  assert.equal(central.policy, "NEEDS_RESEARCH");
  assert.ok(central.codes.includes("NEEDS_RESEARCH"));
  assert.equal(one(c).policy, "drop");
  assert.ok(codes(checkLines({ lines: [say("Có 7 sân bay mới.", "c")], claims: [central] })).includes("UNVERIFIED_CLAIM"));
  assert.ok(codes(checkLines({ lines: [say("Có 7 sân bay mới.", "c")], claims: [c] })).includes("UNCHECKED_CLAIM"));
});

test("calculations are redone, and only arithmetic is understood", () => {
  assert.equal(evaluate("pp([d1:2020], [d1:2025])", DATA).value, 5);
  assert.equal(evaluate("pct([d1:2020], [d1:2025])", DATA).value, 25);
  assert.equal(evaluate("-(2 + 3) * sum([d1:2020], [d1:2025]) / 5", DATA).value, -45);
  for (const bad of ["process.exit(1)", "[d1:2099]", "1/0", "constructor(1)", "2 +", "pct(1)"]) assert.throws(() => evaluate(bad, DATA), Error, bad);
  const wrong = one({ ...CLAIMS[3], value: 5 });
  assert.equal(wrong.status, "UNVERIFIED");
  assert.ok(wrong.codes.includes("WRONG_CALCULATION"));
});

test("Vietnamese numbers, arithmetic and units", () => {
  const value = (text) => extractNumbers(text).map((n) => [n.value, n.unit, n.kind]);
  assert.deepEqual(value("1.250 tỷ đồng"), [[1.25e12, "đồng", "number"]]);
  assert.deepEqual(value("12,5%"), [[12.5, "%", "number"]]);
  assert.deepEqual(value("3,7 nghìn tỷ USD"), [[3.7e12, "USD", "number"]]);
  assert.deepEqual(value("năm 2026"), [[2026, "", "year"]]);
  assert.deepEqual(value("từ 10–15% và 5 đến 7 triệu người"), [[10, "%", "number"], [15, "%", "number"], [5e6, "người", "number"], [7e6, "người", "number"]]);
  assert.deepEqual(value("tỷ lệ 3 tỷ lệ, G7, COVID-19"), [[3, "", "number"]]);
  const spoken = (text) => extractSpoken(text).map((n) => n.value);
  assert.deepEqual(spoken("hai nghìn không trăm hai mươi lăm"), [2025]);
  assert.deepEqual(spoken("mười hai phẩy năm phần trăm và một phẩy hai tỷ đồng"), [12.5, 1.2e9]);
  assert.deepEqual(spoken("năm nay tỷ lệ của một hộ không đổi, đầu tư tăng"), []);
  assert.equal(percentagePoints(20, 25), 5);
  assert.equal(percentChange(20, 25), 25);
  assert.equal(Math.round(cagr(100, 121, 2) * 1000) / 1000, 10);
  assert.equal(componentTotal([33.3, 33.3, 33.3], 100, { step: 0.1 }).ok, true);
  assert.equal(componentTotal([30, 30, 30], 100).ok, false);
  assert.equal(convertUnit(2, "nghìn ha", "km²"), 20);
  assert.throws(() => convertUnit(1, "kg", "km"));
  assert.equal(convertCurrency(2, { from: "USD", to: "đồng", rate: 25000, date: "2026-01-02" }).value, 50000);
  assert.throws(() => convertCurrency(2, { from: "USD", to: "đồng" }));
  assert.equal(priceBasis("GDP theo giá hiện hành"), "nominal");
  assert.equal(priceBasis("tính theo giá so sánh"), "real");
  assert.deepEqual(changeWording("tăng 5%", 20, 25).map((p) => p.code), ["PERCENT_VS_POINT"]);
  assert.deepEqual(changeWording("tăng 25 điểm phần trăm", 20, 25).map((p) => p.code), ["PERCENT_VS_POINT"]);
  assert.deepEqual(changeWording("tăng 5 điểm phần trăm, tức tăng 25%", 20, 25), []);
});

test("graphics must show the dataset's numbers and units", () => {
  const shot = (component, props) => ({ shotId: "sh", layers: [{ id: "main", component, props, cues: [] }] });
  const run = (component, props, datasets = DATA) => codes(checkShots({ shots: [shot(component, props)], datasets }));
  const pair = (left, right, unit = "%") => ({ left: { id: "2020", label: "2020", value: left }, right: { id: "2025", label: "2025", value: right }, unit });
  assert.deepEqual(run("beforeAfter", pair(20, 25)), []);
  assert.deepEqual(run("beforeAfter", pair(20, 52)), ["WRONG_NUMBER"]);
  assert.deepEqual(run("beforeAfter", pair(20, 25, "tỷ đồng")), ["WRONG_UNIT", "WRONG_UNIT"]);
  assert.deepEqual(run("statistic", { value: 77, unit: "%", label: "Tỷ lệ" }), ["NOT_IN_DATA"]);
  assert.deepEqual(run("title", { text: "Tăng 40% trong một năm" }), ["NOT_IN_DATA"]);
  const gaps = [{ datasetId: "g", sourceId: "s1", title: "Cân đối mô phỏng", unit: "tỷ đồng", rows: [{ id: "2021", value: -3, period: "2021" }, { id: "2022", value: null, period: "2022" }, { id: "2023", value: 4, period: "2023" }] }];
  const line = (values) => ({ x: ["2021", "2022", "2023"], series: [{ id: "g", label: "Cân đối", values }], unit: "tỷ đồng" });
  assert.deepEqual(run("lineChart", line([-3, null, 4]), gaps), []);
  assert.deepEqual(run("lineChart", line([-3, 0.5, 4]), gaps), ["NOT_IN_DATA"]);
  assert.deepEqual(run("lineChart", line([3, null, 4]), gaps), ["WRONG_NUMBER"]);
  assert.deepEqual(run("lineChart", line([null, null, 4]), gaps), ["HIDDEN_DATA"]);
  assert.ok(run("donutChart", { slices: [{ id: "2020", label: "2020", value: 20 }, { id: "2025", label: "2025", value: 25 }], unit: "%" }).includes("COMPONENT_TOTAL"));
});

// Official sources mostly write English. Real country names, made-up figures: DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ.
const WB = source("wb", "World Bank (mock)", { official: true, title: "Mock indicators" });
const EN_DATA = [{ datasetId: "w1", sourceId: "wb", title: "Households with internet access (% of households), Viet Nam", unit: "%", period: "2020–2024", rows: [{ id: "2020", label: "2020", value: 61.5, period: "2020" }, { id: "2024", label: "2024", value: 72.8, period: "2024" }] }];
const EN = {
  table: "Year | Households with internet (%) ; 2020 | 61.5 ; 2024 | 72.8",
  gdp: "Indonesia's gross domestic product reached US$1,371.2 billion in 2023.",
  people: "Singapore had a resident population of 4.15 million people in 2023.",
  rise: "In Japan, the share of renewable electricity rose by 3.5 percentage points between 2022 and 2023.",
  export: "Thailand's exports grew 5.4 percent in 2023.",
};
const enEvidence = Object.values(EN).map((text) => ({ sourceId: "wb", text, lang: "en" }));
const vi = (id, statement, quote, extra = {}) => claim(id, statement, { sourceIds: ["wb"], location: "", support: [{ sourceId: "wb", quote }], ...extra });
const EN_CLAIMS = {
  table: vi("t", "Năm 2024, 72,8% hộ gia đình ở Việt Nam có internet.", "2024 | 72.8", { value: 72.8, unit: "%", period: "2024", location: "Việt Nam" }),
  gdp: vi("g", "GDP của Indonesia đạt khoảng 1.371 tỷ USD năm 2023.", EN.gdp, { value: 1371, unit: "tỷ USD", period: "2023", location: "Indonesia" }),
  people: vi("p", "Singapore có 4,15 triệu người dân thường trú năm 2023.", EN.people, { value: 4.15, unit: "triệu người", period: "2023", location: "Singapore" }),
  rise: vi("r", "Tỷ trọng điện tái tạo của Nhật Bản tăng 3,5 điểm phần trăm từ 2022 đến 2023.", EN.rise, { value: 3.5, unit: "điểm phần trăm", period: "2022–2023", location: "Nhật Bản" }),
  export: vi("e", "Xuất khẩu của Thái Lan tăng 5,4% năm 2023.", EN.export, { value: 5.4, unit: "%", period: "2023", location: "Thái Lan" }),
};
const yes = (claims, supports = "yes") => claims.flatMap((c) => c.support.map((s) => ({ claimId: c.claimId, ...s, supports, reason: "mock" })));
const english = (claims, judgements = yes(claims)) => checkClaims({ claims, sources: [WB], evidence: enEvidence, datasets: EN_DATA, judgements, now: NOW });

test("English tables and prose support Vietnamese claims", () => {
  const { claims, problems } = english(Object.values(EN_CLAIMS));
  assert.deepEqual(problems, []);
  assert.deepEqual(claims.map((c) => [c.status, c.method]), claims.map(() => ["ATTRIBUTED", "code+ai"]));
});

test("a yes from the judge never outweighs a wrong number, unit, scale, year, country or direction", () => {
  const { table, gdp, people, rise, export: exports } = EN_CLAIMS;
  const swap = (c, from, to, extra) => ({ ...c, statement: c.statement.replace(from, to), ...extra });
  const cases = [
    ["WRONG_NUMBER", swap(table, "72,8", "78,2", { value: 78.2 })],
    ["WRONG_NUMBER", swap(gdp, "tỷ", "triệu", { unit: "triệu USD" })],
    ["WRONG_NUMBER", swap(people, "triệu", "tỷ", { unit: "tỷ người" })],
    ["WRONG_UNIT", swap(gdp, "USD", "đồng", { unit: "tỷ đồng" })],
    ["WRONG_UNIT", swap(rise, "3,5 điểm phần trăm", "3,5%", { unit: "%" })],
    ["WRONG_PERIOD", swap(gdp, "2023", "2022", { period: "2022" })],
    // The value of 2024 told as 2020: both years are on the page, the row decides.
    ["WRONG_PERIOD", swap(table, "2024", "2020", { period: "2020" })],
    ["WRONG_LOCATION", swap(table, "Việt Nam", "Thái Lan", { location: "Thái Lan" })],
    ["WRONG_LOCATION", swap(gdp, "Indonesia", "Malaysia", { location: "Malaysia" })],
    ["WRONG_LOCATION", swap(gdp, "Indonesia", "Malaysia", { location: "" })],
    ["OPPOSITE_OF_SOURCE", swap(exports, "tăng", "giảm")],
  ];
  for (const [code, c] of cases) {
    const result = english([c]);
    assert.equal(result.claims[0].status, "UNVERIFIED", c.statement);
    assert.ok(codes(result.problems).includes(code), `${c.statement}: cần ${code}, nhận ${codes(result.problems)}`);
  }
});

test("invented quotes, a refusing or missing judge, and a missing quote give no support", () => {
  const c = EN_CLAIMS.gdp;
  const fails = (claims, judgements, code) => {
    const result = english(claims, judgements);
    assert.equal(result.claims[0].status, "UNVERIFIED", code);
    assert.ok(codes(result.problems).includes(code), `cần ${code}, nhận ${codes(result.problems)}`);
    return result;
  };
  const invented = { ...c, support: [{ sourceId: "wb", quote: "Indonesia's GDP was US$1,371 billion in 2023, a record." }] };
  fails([invented], yes([invented]), "QUOTE_NOT_FOUND");
  fails([c], yes([c], "no"), "JUDGE_REJECTED");
  fails([c], yes([c], "partly"), "JUDGE_REJECTED");
  assert.match(fails([c], [], "NO_JUDGEMENT").claims[0].reason, /judgeSupport/);
  fails([{ ...c, support: undefined }], [], "NO_QUOTE");
  // Spacing and line breaks are not a different quote.
  const spaced = { ...c, support: [{ sourceId: "wb", quote: EN.gdp.replace(/ /g, "  ") }] };
  assert.equal(english([spaced]).claims[0].status, "ATTRIBUTED");
});

test("the judge's no also removes a source in the claim's own language", () => {
  const c = { ...CLAIMS[1], sourceIds: ["s1"] };
  const result = one(c, { judgements: [{ claimId: c.claimId, sourceId: "s1", quote: SENTENCES.net25, supports: "no" }] });
  assert.equal(result.status, "UNVERIFIED");
});
