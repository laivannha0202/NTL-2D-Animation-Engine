// Đồ họa V4: tỷ lệ dữ liệu, chỗ thiếu số, chữ Việt, vùng an toàn, bản đồ, tính tất định và
// tương phản. Mọi số ở đây là giả: DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { COMPONENTS, fromData, measure } from "../../src/graphics/shot.js";
import { equalEarth, greatCircle, projectRings, COUNTRIES } from "../../src/graphics/map.js";
import { formatNumber, formatValue, missingGlyphs, textWidth, wrap } from "../../src/graphics/text.js";
import { STYLES, STYLE_PAIRS, contrast } from "../../src/graphics/theme.js";
import { ROOT } from "../../pipeline/env.mjs";
import { openRenderer } from "../../pipeline/chrome.mjs";

const WATERMARK = "DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ";
const layer = (component, props, id = component, cues = []) => ({ id, component, props, cues });
const shot = (layers, more = {}) => ({ id: "s", duration: 6, layers, source: "Số liệu giả định", watermark: WATERMARK, ...more });
const boxes = (result, kind) => result.boxes.filter((b) => b.kind === kind);
const codes = (result) => [...new Set(result.problems.map((p) => p.code))];
const series = (...values) => values.map((value, i) => ({ id: `v${i}`, label: `Mục ${i + 1}`, value }));
const BOTH = [false, true];

test("cột tỷ lệ đúng với giá trị và bắt đầu tại 0: 20% và 25%", () => {
  for (const component of ["barChart", "hbarChart", "beforeAfter"]) for (const portrait of BOTH) {
    const props = component === "beforeAfter" ? { left: { id: "a", label: "Trước", value: 20 }, right: { id: "b", label: "Sau", value: 25 }, unit: "%" } : { series: series(20, 25), unit: "%" };
    const result = measure(shot([layer(component, props)]), { portrait }), [a, b] = boxes(result, "bar");
    const length = (box) => (box.axis === "y" ? box.h : box.w);
    assert.ok(length(a) > 100, `${component}: cột đủ dài để so`);
    assert.ok(Math.abs(length(b) / length(a) - 1.25) < 1e-9, `${component} ${portrait}: ${length(b) / length(a)}`);
    // Chung một gốc: đáy (cột đứng) hoặc mép trái (cột ngang) trùng nhau.
    if (a.axis === "y") assert.ok(Math.abs(a.y + a.h - (b.y + b.h)) < 1e-9);
    else if (component !== "beforeAfter" || portrait) assert.ok(Math.abs(a.x - b.x) < 1e-9);
    assert.deepEqual(result.problems, []);
  }
  const words = measure(shot([layer("beforeAfter", { left: { id: "a", label: "Trước", value: 20 }, right: { id: "b", label: "Sau", value: 25 }, unit: "%" })]));
  const change = words.boxes.find((b) => b.id === "change" && b.text).text.replace(/\u00a0/g, " ");
  assert.equal(change, "Tăng 5 điểm phần trăm (tăng tương đối 25%)");
  const third = measure(shot([layer("beforeAfter", { left: { id: "a", label: "Trước", value: 30 }, right: { id: "b", label: "Sau", value: 20 }, unit: "%", decimals: 1 })]));
  assert.equal(third.boxes.find((b) => b.id === "change" && b.text).text.replace(/\u00a0/g, " "), "Giảm 10 điểm phần trăm (giảm tương đối 33,3%)");
});

test("giá trị âm đi xuống dưới vạch 0, vẫn đúng tỷ lệ", () => {
  for (const component of ["barChart", "hbarChart"]) for (const portrait of BOTH) {
    const [up, down] = boxes(measure(shot([layer(component, { series: series(6, -3), unit: "%" })]), { portrait }), "bar");
    if (component === "barChart") {
      assert.ok(Math.abs(up.y + up.h - down.y) < 1e-9, "cùng vạch 0");
      assert.ok(Math.abs(up.h / down.h - 2) < 1e-9);
    } else {
      assert.ok(Math.abs(down.x + down.w - up.x) < 1e-9, "cùng vạch 0");
      assert.ok(Math.abs(up.w / down.w - 2) < 1e-9);
    }
  }
});

test("số liệu thiếu để trống, ghi rõ và không nối", () => {
  const bars = measure(shot([layer("barChart", { series: series(5, null, 7), unit: "%" })]));
  assert.equal(boxes(bars, "bar").length, 2);
  assert.deepEqual(boxes(bars, "gap").map((b) => [b.id, b.value]), [["v1", null]]);
  assert.ok(bars.boxes.some((b) => b.text === "không có dữ liệu"));
  const lines = measure(shot([layer("lineChart", { x: ["2021", "2022", "2023"], series: [{ id: "a", label: "A", values: [1, null, 3] }], unit: "tỷ USD" })]));
  assert.equal(boxes(lines, "gap").length, 1);
  assert.equal(boxes(lines, "point").length, 2);
  assert.ok(lines.boxes.some((b) => b.text?.includes("thiếu dữ liệu (không nối)")));
  // Cột chồng thiếu một phần thì không in tổng.
  const stack = measure(shot([layer("stackedChart", { x: ["2023", "2024"], series: [{ id: "a", label: "A", values: [10, 10] }, { id: "b", label: "B", values: [5, null] }], unit: "MW" })]));
  assert.deepEqual(stack.boxes.filter((b) => b.id.startsWith("total-")).map((b) => b.text), ["15", "thiếu"]);
});

test("biểu đồ tròn dùng sai bị chặn", () => {
  const slices = (...values) => values.map((value, i) => ({ id: `p${i}`, label: `Phần ${i + 1}`, value }));
  for (const [list, unit] of [[slices(60, 60), "%"], [slices(120, -20), "%"], [slices(1, 1, 1, 1, 1, 1, 1), "người"], [slices(50, null), "người"]]) {
    const result = measure(shot([layer("pieChart", { slices: list, unit })]));
    assert.ok(result.problems.some((p) => p.code === "pie-misuse" && p.severity === "HIGH"), `${unit} ${list.map((s) => s.value)}`);
    assert.equal(boxes(result, "slice").length, 0, "không vẽ hình tròn sai");
  }
  const good = measure(shot([layer("donutChart", { slices: slices(45, 30, 25), unit: "%" })]));
  assert.deepEqual(good.problems, []);
  const angles = boxes(good, "slice").map((b) => b.angle);
  assert.ok(Math.abs(angles[0] / angles[1] - 1.5) < 1e-9 && Math.abs(angles.reduce((a, b) => a + b) - 2 * Math.PI) < 1e-9);
});

test("nhãn tiếng Việt dài: không tràn, không chồng, không tách số khỏi đơn vị", () => {
  const labels = ["Công nghiệp chế biến, chế tạo và xây dựng cơ sở hạ tầng", "Nông nghiệp, lâm nghiệp và thủy sản", "Dịch vụ lưu trú và ăn uống phục vụ khách quốc tế", "Hoạt động tài chính, ngân hàng và bảo hiểm", "Thuế sản phẩm trừ trợ cấp sản phẩm"];
  for (const component of ["barChart", "hbarChart", "rankingChart"]) for (const portrait of BOTH) {
    const result = measure(shot([layer("title", { text: "Cơ cấu nền kinh tế theo khu vực trong năm gần nhất được công bố" }), layer(component, { series: labels.map((label, i) => ({ id: `l${i}`, label, value: 10 + i })), unit: "%" })]), { portrait });
    assert.deepEqual(result.problems, [], `${component} ${portrait ? "dọc" : "ngang"}`);
    for (const [i, label] of labels.entries()) assert.equal(result.boxes.find((b) => b.id === `l${i}-name`).lines.join(" "), label, "đủ chữ");
  }
  const narrow = wrap("Đầu tư đạt 1.250,5 tỷ USD, tăng 5 điểm phần trăm so với năm 2023", 30, 400, 150);
  for (const unbroken of ["1.250,5 tỷ USD,", "5 điểm phần trăm"]) assert.ok(narrow.some((l) => l.includes(unbroken)), narrow.join(" | "));
  assert.equal(formatNumber(1250.5), "1.250,5");
  assert.equal(formatNumber(-6.25, 1), "−6,3");
  assert.equal(formatNumber(-0.001), "0");
  assert.equal(formatValue(25, "%"), "25%");
  assert.equal(formatValue(98500000, "người"), "98.500.000\u00a0người");
  // Chữ quá dài phải bị báo, không lặng lẽ cắt.
  const long = measure(shot([layer("title", { text: "Một tiêu đề rất dài ".repeat(30) })]));
  assert.ok(codes(long).includes("overflow"));
});

test("ngắt dòng cân đối, không xé từ ghép, không để một chữ đứng lẻ", () => {
  const width = textWidth("Đây là dữ liệu mô", 72, 700) + 2;
  assert.deepEqual(wrap("Đây là dữ liệu mô phỏng", 72, 700, width), ["Đây là dữ liệu", "mô phỏng"]);
  assert.deepEqual(wrap("Giá cả của thị trường hôm nay", 40, 400, textWidth("Giá cả của thị trường hôm", 40) + 2).map((l) => l.split(" ").length > 1), [true, true]);
});

test("đủ mọi chữ cái tiếng Việt ở ba độ đậm, dấu chồng nằm trong hộp", () => {
  const vowels = "aăâeêioôơuưy", marks = ["", "\u0301", "\u0300", "\u0309", "\u0303", "\u0323"];
  const all = [...vowels].flatMap((v) => marks.map((m) => (v + m).normalize("NFC"))).join("") + "đ";
  const text = all + all.toLocaleUpperCase("vi");
  assert.deepEqual(missingGlyphs(text), []);
  for (const weight of [400, 600, 700]) for (const ch of text) assert.ok(textWidth(ch, 100, weight) > 15, `${ch} ${weight}`);
  // NFD đưa vào vẫn đo và vẽ như NFC.
  const [a, b] = ["Đường sắt Ỗ Ẫ", "Đường sắt Ỗ Ẫ".normalize("NFD")].map((t) => measure(shot([layer("title", { text: t })])).boxes.find((x) => x.id === "text").w);
  assert.equal(a, b);
});

const EVERY = {
  title: { text: "Tiêu đề thử", kicker: "Chuyên mục" }, chapterTitle: { number: 1, text: "Mở đầu" }, statistic: { value: 1250.5, unit: "tỷ USD", label: "Kim ngạch" },
  quote: { text: "Có công mài sắt, có ngày nên kim.", by: "Tục ngữ" }, summary: { items: [{ id: "a", text: "Ý thứ nhất" }, { id: "b", text: "Ý thứ hai" }] },
  barChart: { series: series(1, 2, 3), unit: "%" }, hbarChart: { series: series(1, 2, 3), unit: "%" }, rankingChart: { series: series(1, 2, 3), unit: "điểm" },
  lineChart: { x: ["1", "2", "3"], series: [{ id: "a", label: "A", values: [1, 2, 3] }, { id: "b", label: "B", values: [3, 2, 1] }], unit: "%" },
  areaChart: { x: ["1", "2"], series: [{ id: "a", label: "A", values: [1, 2] }], unit: "%" },
  stackedChart: { x: ["1", "2"], series: [{ id: "a", label: "A", values: [1, 2] }, { id: "b", label: "B", values: [2, 1] }], unit: "%" },
  pieChart: { slices: series(60, 40), unit: "%" }, donutChart: { slices: series(60, 40), unit: "%" },
  comparison: { left: { id: "a", label: "Trái", value: 3 }, right: { id: "b", label: "Phải", value: 5 }, unit: "km" },
  beforeAfter: { left: { id: "a", label: "Trước", value: 3 }, right: { id: "b", label: "Sau", value: 5 }, unit: "km" },
  progress: { value: 3, max: 10, unit: "km", label: "Đã làm" }, dataCard: { title: "Thẻ", rows: [{ id: "a", label: "Dân số", value: 1000, unit: "người" }] },
  timeline: { events: [{ id: "a", date: "1986", label: "Một" }, { id: "b", date: "1995", label: "Hai" }, { id: "c", date: "2007", label: "Ba" }] },
  worldMap: { highlight: ["DEU"], markers: [{ id: "m", lon: 10, lat: 50, label: "Đức" }] },
  flow: { nodes: [{ id: "a", label: "Nguyên nhân" }, { id: "b", label: "Kết quả" }], edges: [{ id: "e", from: "a", to: "b", label: "dẫn tới" }], layout: "cause" },
  exploded: { layers: [{ id: "a", label: "Lớp trên" }, { id: "b", label: "Lớp dưới" }] },
  photo: { src: "src/assets/brand/thung-lung-hat-de-logo.png", sha256: createHash("sha256").update(readFileSync(join(ROOT, "src/assets/brand/thung-lung-hat-de-logo.png"))).digest("hex"), credit: "Ảnh thử trong dự án", width: 300, height: 300 },
  character: { who: "bibi", mood: "happy" }, lowerThird: { title: "Tên", subtitle: "Chức danh" },
};
const everyShot = (name) => shot([layer(name, EVERY[name])], { subtitles: [{ start: 0, end: 6, lines: ["Phụ đề thử nghiệm dòng một,", "và dòng thứ hai của câu."] }] });

test("mọi component nằm trong vùng an toàn, chừa vùng phụ đề, ở cả hai khung", () => {
  assert.deepEqual(Object.keys(COMPONENTS).filter((n) => !EVERY[n]).sort(), ["callout", "magnifier"]);
  const overlays = ["callout", "magnifier"].map((n) => [n, shot([layer("barChart", EVERY.barChart, "c"), layer(n, { target: "c/v1", text: "Chú ý" }, "o")])]);
  for (const [name, data] of [...Object.keys(EVERY).map((n) => [n, everyShot(n)]), ...overlays]) for (const portrait of BOTH) {
    const { boxes: list, safe, subtitle, problems } = measure(data, { portrait });
    // Ảnh thử chỉ 300 px nên được cảnh báo phóng to là đúng.
    assert.deepEqual(problems.filter((p) => p.code !== "disputed-region" && p.code !== "low-resolution"), [], `${name} ${portrait}`);
    for (const b of list) {
      assert.ok(b.x >= safe.x - 2 && b.y >= safe.y - 2 && b.x + b.w <= safe.x + safe.w + 2 && b.y + b.h <= safe.y + safe.h + 2, `${name} ${portrait} ${b.id} ngoài vùng an toàn`);
      if (b.kind !== "subtitle") assert.ok(b.y + b.h <= subtitle.y + 1 || b.x >= subtitle.x + subtitle.w || b.x + b.w <= subtitle.x, `${name} ${portrait} ${b.id} đè phụ đề`);
      if (b.text !== undefined) assert.ok(b.fontSize >= (b.kind === "caption" || b.kind === "watermark" ? (portrait ? 26 : 22) : portrait ? 32 : 28), `${name} ${b.id} ${b.fontSize}px`);
    }
    assert.ok(list.some((b) => b.kind === "watermark" && b.text === WATERMARK) && list.some((b) => b.text === "Nguồn: Số liệu giả định"));
  }
});

test("props sai, đích lạ và ảnh ngoài dự án bị báo", () => {
  const bad = (l) => codes(measure(shot([l])));
  assert.ok(bad(layer("barChart", { series: series(1) })).includes("bad-props"), "thiếu đơn vị");
  assert.ok(bad(layer("barChart", { series: [{ id: "a", label: "A", value: 1 }, { id: "a", label: "B", value: 2 }], unit: "%" })).includes("bad-props"));
  assert.ok(bad(layer("pie3d", {})).includes("unknown-component"));
  assert.ok(bad(layer("callout", { target: "x/y", text: "?" })).includes("unknown-target"));
  for (const src of ["../../etc/passwd.png", "https://example.com/a.png", "src/assets/brand/a.svg"]) assert.ok(bad(layer("photo", { ...EVERY.photo, src })).includes("bad-asset"), src);
});

test("bản đồ: vị trí Việt Nam, Singapore không có ở 1:110m, vùng tranh chấp", () => {
  const points = [{ id: "hn", lon: 105.85, lat: 21.03, label: "Hà Nội" }, { id: "sg", lon: 103.82, lat: 1.35, label: "Singapore" }];
  for (const portrait of BOTH) {
    const result = measure(shot([layer("worldMap", { highlight: ["VNM", "SGP"], markers: points, focus: { bbox: [95, -5, 120, 25] } })]), { portrait });
    const box = (id) => result.boxes.find((b) => b.id === id && ["highlight", "marker"].includes(b.kind));
    const [vn, sg, hn, sgm] = [box("VNM"), box("SGP"), box("hn"), box("sg")];
    const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];
    // Hai điểm đã biết định tỷ lệ; khung của Việt Nam phải khớp phép chiếu độc lập.
    const project = (lon, lat) => equalEarth(lon - 108, lat);
    const k = (mid(hn)[1] - mid(sgm)[1]) / (project(105.85, 21.03)[1] - project(103.82, 1.35)[1]);
    const screen = (lon, lat) => { const [x, y] = project(lon, lat), [x0, y0] = project(105.85, 21.03); return [mid(hn)[0] - (x - x0) * k, mid(hn)[1] + (y - y0) * k]; };
    const [north, south] = [screen(105, 23.35)[1], screen(105, 8.6)[1]];
    assert.ok(Math.abs(vn.y - north) < 3 && Math.abs(vn.y + vn.h - south) < 3, `bắc/nam ${vn.y} ${north} ${vn.y + vn.h} ${south}`);
    assert.ok(mid(hn)[0] > vn.x && mid(hn)[0] < vn.x + vn.w);
    assert.equal(sg.tiny, true);
    assert.ok(Math.hypot(mid(sg)[0] - mid(sgm)[0], mid(sg)[1] - mid(sgm)[1]) < 25, "Singapore đúng chỗ");
    assert.ok(result.problems.some((p) => p.code === "tiny-country" && p.ref === "worldMap/SGP"));
    const disputed = result.problems.find((p) => p.code === "disputed-region");
    assert.equal(disputed.severity, "MEDIUM");
    assert.match(disputed.message, /Hoàng Sa và Trường Sa/);
  }
  const clean = measure(shot([layer("worldMap", { highlight: ["AUS"] })]));
  assert.deepEqual(clean.problems, []);
  assert.ok(codes(measure(shot([layer("worldMap", { highlight: ["XYZ"] })]))).includes("unknown-country"));
  // Cue highlight theo iso3 thêm nước vào bản đồ.
  assert.ok(measure(shot([layer("worldMap", {}, "m", [{ t: 2, action: "highlight", target: "BRA" }])])).boxes.some((b) => b.iso3 === "BRA"));
});

test("bản đồ: tuyến và đa giác qua ±180° được cắt, không kéo ngang bản đồ", () => {
  const parts = greatCircle([170, 0], [-170, 0], 0);
  assert.equal(parts.length, 2);
  assert.equal(greatCircle([170, 0], [-170, 0], 180).length, 1);
  const half = equalEarth(180, 0)[0];
  for (const lon0 of [0, 106, -150]) for (const code of ["RUS", "FJI", "USA"]) for (const ring of projectRings(COUNTRIES.get(code).rings, lon0)) {
    for (let i = 1; i < ring.length; i++) assert.ok(Math.abs(ring[i][0] - ring[i - 1][0]) < half || ring[i][2], `${code} ${lon0}`);
    for (const [x] of ring) assert.ok(Math.abs(x) <= half + 1e-9);
  }
});

test("phong cách: đủ mười preset, tương phản, khớp config, dùng được bằng tên hoặc token", () => {
  const dir = join(ROOT, "config", "styles"), files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.equal(files.length, 10);
  for (const file of files) {
    const style = JSON.parse(readFileSync(join(dir, file), "utf8"));
    assert.deepEqual(STYLES[style.id], style, `${file}: chạy lại src/graphics/build/styles.mjs`);
    for (const [a, b] of STYLE_PAIRS) assert.ok(contrast(style.colors[a], style.colors[b]) >= 4.5, `${style.id} ${a}/${b}`);
    for (const colour of style.data) assert.ok(contrast(colour, style.colors.surface) >= 3, `${style.id} ${colour}`);
    for (const name of ["barChart", "lineChart", "worldMap", "flow", "stackedChart"]) assert.deepEqual(measure(shot([layer(name, EVERY[name])], { style: style.id })).problems.filter((p) => p.code !== "disputed-region"), [], `${style.id} ${name}`);
  }
  assert.deepEqual(measure(shot([layer("title", EVERY.title)], { style: STYLES.technology })).problems, []);
  const weak = { colors: { text: "#aaaaaa" } };
  assert.ok(codes(measure(shot([layer("title", EVERY.title)], { style: weak }))).includes("contrast"));
  assert.ok(codes(measure(shot([layer("title", EVERY.title)], { style: "neon" }))).includes("unknown-style"));
});

test("cảnh: chuyển cảnh, máy đứng yên khi đọc số liệu", () => {
  const chart = fromData(shot([layer("barChart", EVERY.barChart)], { camera: { type: "push" }, transition: { in: "dissolve" } }));
  assert.equal(chart.transitionIn.type, "dissolve");
  assert.deepEqual(chart.camera(5), chart.camera(0));
  const quote = fromData(shot([layer("quote", EVERY.quote)], { camera: { type: "push", zoom: 9 }, transition: { in: "match" } }));
  assert.equal(quote.transitionIn, undefined);
  assert.ok(quote.camera(6).zoom > 1 && quote.camera(6).zoom <= 1.04, "đẩy nhẹ rồi đứng");
  assert.deepEqual(quote.camera(5), quote.camera(6));
});

test("trong Chrome: 0,3 s sau nhát cắt đã thấy nội dung, khung đầu của fade đã có watermark", async () => {
  const renderer = await openRenderer(), scene = join(ROOT, "src", "graphics", "shot.js");
  const W = 480, H = 270;
  // Đếm điểm khác nhau giữa hai cảnh cùng nền tại cùng thời điểm.
  const pixels = async (data, frame) => {
    await renderer.load(scene, W, H, 30, { data });
    await renderer.frame(frame);
    return renderer.evaluate(`Array.from(document.getElementById("stage").getContext("2d").getImageData(0, 0, ${W}, ${H}).data)`);
  };
  const differing = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; };
  try {
    const bare = await pixels(shot([]), 9);
    for (const name of Object.keys(EVERY)) {
      // Cue lộ dữ liệu muộn theo lời: khung sườn vẫn phải có mặt.
      const late = shot([layer(name, EVERY[name], name, [{ t: 3, action: "reveal", target: name }])]);
      for (const data of [shot([layer(name, EVERY[name])]), ...(["barChart", "beforeAfter", "summary", "statistic", "flow", "timeline", "worldMap", "dataCard"].includes(name) ? [late] : [])]) {
        const n = differing(bare, await pixels(data, 9));
        assert.ok(n > 150, `${name}: chỉ ${n} điểm ảnh khác nền sau 0,3 s`);
      }
    }
    const blank = { ...shot([], { transition: { in: "fade" } }), watermark: undefined };
    const first = shot([layer("title", EVERY.title)], { transition: { in: "fade" } });
    const n = differing(await pixels(blank, 0), await pixels(first, 0));
    assert.ok(n > 100, `khung đầu phải có watermark: ${n}`);
  } finally {
    await renderer.close();
  }
});

test("trong Chrome: đo chữ khớp Node dưới 1%, khung giống hệt khi vẽ lại, ảnh và phông nạp được", async () => {
  const renderer = await openRenderer(), scene = join(ROOT, "src", "graphics", "shot.js");
  try {
    const frame = async (data, i, w = 480, h = 270) => { await renderer.load(scene, w, h, 30, { data }); return renderer.frame(i); };
    const photo = shot([layer("photo", EVERY.photo)]);
    const first = await frame(photo, 90);
    await assert.rejects(renderer.load(scene, 480, 270, 30, { data: shot([layer("photo", { ...EVERY.photo, sha256: "0".repeat(64) })]) }), /sha256/);
    const cases = ["Ẫ Ỗ Ữ ợ ỵ Đường đi của hạt cà phê", "1.250,5 tỷ USD – 25%", "AVATAR To fi fl Yêu (Wa)"].flatMap((s) => [400, 600, 700].flatMap((w) => [28, 112].map((size) => [s, size, w])));
    const widths = await renderer.evaluate(`import("./graphics/kit.js").then(({ setFont }) => { const c = new OffscreenCanvas(1, 1).getContext("2d"); return ${JSON.stringify(cases)}.map(([s, size, w]) => { setFont(c, size, w); return c.measureText(s).width; }); })`);
    cases.forEach(([s, size, w], i) => assert.ok(Math.abs(widths[i] / textWidth(s, size, w) - 1) < 0.01, `${s} ${size}/${w}: ${widths[i]} ≠ ${textWidth(s, size, w)}`));
    for (const [w, h] of [[480, 270], [270, 480]]) {
      const map = shot([layer("worldMap", EVERY.worldMap), layer("character", EVERY.character)]);
      const a = await frame(map, 40, w, h);
      await renderer.frame(150);
      await renderer.frame(3);
      assert.ok(a.equals(await renderer.frame(40)), "cùng khung sau khi vẽ khung khác");
      assert.ok(a.equals(await frame(map, 40, w, h)), "cùng khung sau khi nạp lại");
    }
    assert.ok(!first.equals(await frame(shot([layer("photo", EVERY.photo)]), 0)), "có chuyển động hiện ra");
  } finally {
    await renderer.close();
  }
});
