// Runs inside REVIEW.html. Data is only ever written with textContent and checked URLs.
"use strict";
(() => {
  const data = JSON.parse(document.getElementById("data").textContent);
  const RATE = 48000, MAX_TEXT = 2000;
  const VIDEO_NAMES = { full: "Bản đầy đủ (ngang)", vertical: "Bản dọc", preview: "Bản xem trước" };
  const STATUS = { PASS: "ĐẠT", FAIL: "KHÔNG ĐẠT", PARTIAL: "MỚI MỘT PHẦN", BLOCKED: "BỊ CHẶN", SKIPPED: "CHƯA CHẠY", NEEDS_REVIEW: "CẦN NGƯỜI DUYỆT", NOT_RUN_BY_REQUEST: "CHƯA LÀM THEO YÊU CẦU" };
  const CLAIM = { SUPPORTED: "Có bằng chứng", ATTRIBUTED: "Dẫn theo nguồn", DISPUTED: "Còn tranh cãi", OUTDATED: "Đã cũ", UNVERIFIED: "Chưa kiểm chứng" };
  const SEVERITY = { CRITICAL: "Nghiêm trọng", HIGH: "Cao", MEDIUM: "Vừa", LOW: "Nhẹ", INFO: "Thông tin" };

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs ?? {})) {
      if (k === "onclick" || k === "onchange" || k === "oninput") el.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(typeof c === "object" ? c : document.createTextNode(String(c)));
    return el;
  }
  const clock = (samples) => {
    const tenths = Math.round((samples / RATE) * 10);
    return `${String(Math.floor(tenths / 600)).padStart(2, "0")}:${((tenths % 600) / 10).toFixed(1).padStart(4, "0")}`;
  };
  const webLink = (url, text) => (/^https?:\/\//i.test(url ?? "") ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, text ?? url) : h("span", null, text ?? url ?? ""));

  // --- video players -------------------------------------------------------------------------
  const videos = {};
  let active = null;
  const jump = (samples) => {
    const v = videos[active];
    if (!v) return;
    v.currentTime = samples / RATE;
    v.scrollIntoView({ block: "nearest" });
  };
  const timeButton = (samples) => (Number.isFinite(samples) ? h("button", { type: "button", class: "time", title: "Xem đoạn này", onclick: () => jump(samples) }, clock(samples)) : null);

  function player() {
    const names = Object.keys(data.videos ?? {});
    if (!names.length) return h("p", { class: "empty" }, "Gói duyệt này chưa có video.");
    active = names[0];
    const tabs = h("div", { class: "tabs" });
    const stage = h("div", { class: "stage" });
    const select = (name) => {
      active = name;
      for (const [k, v] of Object.entries(videos)) { v.hidden = k !== name; if (k !== name) v.pause(); }
      for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.video === name));
    };
    for (const name of names) {
      const v = h("video", { controls: true, preload: "metadata", src: data.videos[name], class: name });
      const cues = (name === "vertical" && data.subtitles?.portraitCues) || data.subtitles?.cues;
      if (cues?.length && window.VTTCue) {
        // A <track> file is refused from file://; cues added from script are not.
        const track = v.addTextTrack("subtitles", "Tiếng Việt", "vi");
        for (const c of cues) track.addCue(new VTTCue(c.start / RATE, c.end / RATE, c.lines.join("\n")));
        track.mode = "showing";
      } else if (data.subtitles?.vtt) v.append(h("track", { kind: "subtitles", srclang: "vi", label: "Tiếng Việt", src: data.subtitles.vtt, default: true }));
      v.addEventListener("error", () => v.after(h("p", { class: "warn" }, `Không mở được video ${VIDEO_NAMES[name]}. Hãy giữ REVIEW.html cùng thư mục với video.`)), { once: true });
      videos[name] = v;
      stage.append(v);
      tabs.append(h("button", { type: "button", "data-video": name, onclick: () => select(name) }, VIDEO_NAMES[name]));
    }
    select(active);
    return h("div", null, tabs, stage);
  }

  // --- timecoded comments --------------------------------------------------------------------
  const key = `ntl-review:${data.jobId ?? data.title ?? ""}`;
  let saved = { scores: {}, comments: [] };
  try {
    const old = JSON.parse(localStorage.getItem(key));
    if (old && typeof old.scores === "object" && Array.isArray(old.comments)) saved = old;
  } catch { /* storage may be unavailable for file:// */ }
  const note = h("p", { class: "hint", role: "status" });
  const keep = () => {
    try { localStorage.setItem(key, JSON.stringify(saved)); } catch { note.textContent = "Trình duyệt không cho lưu tạm: hãy bấm Xuất phản hồi trước khi đóng trang."; }
  };

  function comments() {
    const kind = h("select", { id: "kind" }, data.kinds.map(([id, label]) => h("option", { value: id }, label)));
    const at = h("input", { id: "at", size: 8, placeholder: "đang xem", title: "phút:giây, để trống = thời điểm video đang dừng" });
    const text = h("textarea", { id: "note", rows: 2, maxlength: MAX_TEXT, placeholder: "Ghi chú thêm (không bắt buộc)" });
    const list = h("ul", { class: "comments" });
    const label = Object.fromEntries(data.kinds);
    const draw = () => {
      list.replaceChildren(...saved.comments.map((c, i) => h("li", null, timeButton(c.at), h("b", null, ` ${label[c.kind] ?? c.kind}`), ` · ${VIDEO_NAMES[c.video] ?? c.video}`, c.text ? h("div", null, c.text) : null,
        h("button", { type: "button", class: "remove", onclick: () => { saved.comments.splice(i, 1); keep(); draw(); } }, "Xóa"))));
    };
    const add = () => {
      let samples = Math.round((videos[active]?.currentTime ?? 0) * RATE);
      const typed = at.value.trim();
      if (typed) {
        const m = typed.match(/^(?:(\d{1,3}):)?(\d{1,5}(?:[.,]\d+)?)$/);
        if (!m) { note.textContent = "Thời điểm phải có dạng phút:giây, ví dụ 02:15."; return; }
        samples = Math.round(((+(m[1] ?? 0)) * 60 + +m[2].replace(",", ".")) * RATE);
      }
      if (saved.comments.length >= 500) { note.textContent = "Đã đủ 500 ghi chú."; return; }
      saved.comments.push({ at: samples, video: active ?? "full", kind: kind.value, text: text.value.slice(0, MAX_TEXT) });
      saved.comments.sort((a, b) => a.at - b.at);
      text.value = at.value = "";
      note.textContent = "Đã lưu ghi chú.";
      keep();
      draw();
    };
    draw();
    return h("div", { class: "card", id: "comment-box" }, h("h2", null, "Ghi chú theo thời điểm"),
      h("div", { class: "row" }, h("label", null, "Loại ", kind), h("label", null, "Lúc ", at), h("button", { type: "button", id: "add", class: "primary", onclick: add }, "Thêm ghi chú")),
      text, note, list,
      h("button", { type: "button", id: "export", class: "primary", onclick: exportFeedback }, "Xuất phản hồi (tệp JSON)"),
      h("p", { class: "hint" }, "Ghi chú và điểm chỉ lưu trên máy này. Không có gì được gửi lên mạng."));
  }

  function exportFeedback() {
    const body = { format: data.format, version: 1, jobId: String(data.jobId || "khong-ro"), exportedAt: new Date().toISOString(), scores: saved.scores, comments: saved.comments.map(({ at, video, kind, text }) => ({ at, video, kind, text })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }));
    const a = h("a", { href: url, download: `phan-hoi-${body.jobId.replace(/[^\p{L}\p{N}._-]+/gu, "-")}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // --- content -------------------------------------------------------------------------------
  const sections = [];
  const section = (id, title, count, ...body) => sections.push({ id, title, el: h("section", { id, class: "card" }, h("h2", null, title, count ? h("span", { class: "count" }, count) : null), ...body) });
  const table = (head, rows) => h("div", { class: "scroll" }, h("table", null, h("thead", null, h("tr", null, head.map((t) => h("th", null, t)))), h("tbody", null, rows.map((r) => h("tr", null, r.map((c) => h("td", null, c)))))));
  const pairs = (value) => (typeof value === "string" ? h("p", null, value)
    : table(["Mục", "Giá trị"], Object.entries(value).map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)])));
  const lineStart = new Map((data.lines ?? []).map((l) => [l.lineId, l.start]));

  if (data.reviewItems?.length) section("review", "Cần bạn duyệt", data.reviewItems.length, h("ul", null, data.reviewItems.map((r) => h("li", null, timeButton(r.t), " ", h("b", null, r.title), r.detail ? h("div", null, r.detail) : null))));
  if (data.problems?.length) {
    section("problems", "Lỗi máy kiểm tra thấy", data.problems.length, table(["Lúc", "Mức", "Nội dung", "Vị trí"],
      data.problems.map((p) => [timeButton(p.t ?? lineStart.get(p.ref)) ?? "–", h("span", { class: `sev ${SEVERITY[p.severity] ? p.severity : "INFO"}` }, SEVERITY[p.severity] ?? p.severity ?? ""), p.message, [p.ref, p.code].filter(Boolean).join(" · ")])));
  }
  if (data.chapters?.length) section("chapters", "Chương", data.chapters.length, h("ol", null, data.chapters.map((c) => h("li", null, timeButton(c.start), " ", c.title ?? c.chapterId))));
  if (data.lines?.length) {
    section("script", "Kịch bản", data.lines.length, h("p", { class: "hint" }, "Bấm vào câu để xem đúng đoạn đó."), h("ul", { class: "script" }, data.lines.map((l) => h("li", null,
      h("button", { type: "button", class: "line", onclick: () => jump(l.start ?? 0) }, h("span", { class: "time" }, Number.isFinite(l.start) ? clock(l.start) : ""), h("span", null, l.displayText)),
      l.claimIds?.length ? h("small", null, l.claimIds.join(", ")) : null))));
  }
  if (data.subtitles?.cues?.length) {
    section("subs", "Phụ đề", data.subtitles.cues.length, h("details", null, h("summary", null, "Xem danh sách phụ đề"),
      h("ul", { class: "script" }, data.subtitles.cues.map((c) => h("li", null, h("button", { type: "button", class: "line", onclick: () => jump(c.start) }, h("span", { class: "time" }, clock(c.start)), h("span", { class: "sub" }, c.lines.join("\n"))))))));
  }
  if (data.claims?.length) {
    section("claims", "Phát biểu và kiểm chứng", data.claims.length, table(["Mã", "Phát biểu", "Trạng thái", "Số liệu", "Nguồn", "Lý do"],
      data.claims.map((c) => [c.claimId, c.statement, h("span", { class: `claim ${CLAIM[c.status] ? c.status : "UNVERIFIED"}` }, CLAIM[c.status] ?? c.status ?? ""), [c.value, c.unit, c.period].filter((v) => v !== null && v !== undefined && v !== "").join(" "), (c.sourceIds ?? []).join(", "), c.reason])));
  }
  if (data.sources?.length) {
    section("sources", "Nguồn", data.sources.length, table(["Mã", "Tiêu đề", "Nơi công bố", "Ngày", "Trích ngắn", "Trạng thái"],
      data.sources.map((s) => [s.sourceId, webLink(s.canonicalUrl, s.title || s.canonicalUrl), s.publisher, s.publishedAt, s.shortEvidence, s.status])));
  }
  if (data.datasets?.length) {
    section("datasets", "Số liệu", data.datasets.length, data.datasets.map((d) => h("details", null, h("summary", null, `${d.title ?? d.datasetId} (${[d.unit, d.period, d.sourceId].filter(Boolean).join(" · ")})`),
      table(["Nhãn", "Giá trị", "Kỳ"], (d.rows ?? []).map((r) => [r.label, r.value === null || r.value === undefined ? "không có" : String(r.value), r.period])), d.locator ? h("small", null, `Vị trí trong nguồn: ${d.locator}`) : null)));
  }
  if (data.assets?.length) {
    section("assets", "Ảnh minh họa và giấy phép", data.assets.length, h("div", { class: "gallery" }, data.assets.map((a) => h("figure", null, a.url ? h("img", { src: a.url, alt: a.subject || a.assetId || "", loading: "lazy" }) : null,
      h("figcaption", null, h("b", null, a.subject || a.assetId), h("div", null, `Tác giả: ${a.author || "chưa rõ"}`), h("div", null, "Giấy phép: ", webLink(a.licenseUrl, a.licenseId || "chưa rõ")),
        a.attribution ? h("div", null, a.attribution) : null, a.rightsStatus ? h("div", null, `Quyền: ${a.rightsStatus}`) : null, a.sourcePage ? h("div", null, webLink(a.sourcePage, "Trang gốc")) : null)))));
  }
  if (data.credits) section("credits", "Ghi công", 0, h("pre", null, data.credits));
  if (data.stems?.length) section("stems", "Âm thanh từng lớp", data.stems.length, data.stems.map((s) => h("div", { class: "stem" }, h("b", null, s.label), s.url ? h("audio", { controls: true, preload: "none", src: s.url }) : h("i", null, "không có tệp"))));
  if (data.learning) section("learning", "Trạng thái tự học", 0, pairs(data.learning));
  if (data.performance) section("performance", "Hiệu năng", 0, pairs(data.performance));

  const total = h("p", { class: "hint" });
  const tally = () => { total.textContent = `Đã chấm ${Object.keys(saved.scores).length}/${data.criteria.length} tiêu chí. Mục tiêu: mỗi tiêu chí từ 4/5 trở lên.`; };
  section("scores", "Phiếu đánh giá của bạn (1 = kém, 5 = rất tốt)", 0, total, table(["Tiêu chí", "Điểm"], data.criteria.map(([id, label]) => {
    const radios = [1, 2, 3, 4, 5].map((n) => h("label", { class: "score" }, h("input", { type: "radio", name: `score-${id}`, value: n, checked: saved.scores[id] === n, onchange: () => { saved.scores[id] = n; keep(); tally(); } }), String(n)));
    const clear = h("button", { type: "button", class: "remove", onclick: () => { delete saved.scores[id]; for (const r of radios) r.firstChild.checked = false; keep(); tally(); } }, "Bỏ");
    return [label, h("span", { class: "scores" }, radios, clear)];
  })));
  tally();

  document.body.append(
    h("header", null, h("h1", null, data.title ?? data.jobId ?? "Gói duyệt"),
      h("p", null, data.jobId ? `Mã công việc: ${data.jobId}` : "", data.status ? h("span", { class: "status" }, STATUS[data.status] ?? data.status) : null),
      data.watermark ? h("p", { class: "watermark" }, data.watermark) : null,
      h("nav", null, sections.map((s) => h("a", { href: `#${s.id}` }, s.title.replace(/ \(.*/, ""))))),
    h("main", null, h("div", { class: "side" }, h("div", { class: "card" }, player()), comments()), h("div", { class: "content" }, sections.map((s) => s.el))));
})();
