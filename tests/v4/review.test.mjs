// DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { CRITERIA, FORMAT, readFeedback, writeReview } from "../../pipeline/review/index.mjs";

const dir = mkdtempSync(join(tmpdir(), "ntl-review-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const HOSTILE = "</script><img src=x onerror=alert(1)><!-- \u2028";

test("hostile text stays inert data, media stays local, CSP matches the inline code", () => {
  const file = writeReview(dir, {
    jobId: "job-1", title: HOSTILE,
    videos: { full: join(dir, "phim đầy #1.mp4"), vertical: "https://example.com/x.mp4", preview: "//server/share/x.mp4" },
    lines: [{ lineId: "l-1", displayText: HOSTILE, start: 0 }],
    sources: [{ sourceId: "s", title: HOSTILE, canonicalUrl: "javascript:alert(1)" }],
  });
  const html = readFileSync(file, "utf8");
  assert.equal(html.match(/<\/script>/g).length, 2);
  assert.equal(html.match(/<img/g), null);
  const data = JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.lines[0].displayText, HOSTILE);
  assert.deepEqual(data.videos, { full: "phim%20%C4%91%E1%BA%A7y%20%231.mp4" });
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1], style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  for (const body of [script, style]) assert.ok(html.includes(`'sha256-${createHash("sha256").update(body).digest("base64")}'`));
  assert.ok(html.includes("default-src 'none'"));
});

const feedback = (body) => {
  const file = join(dir, "feedback.json");
  writeFileSync(file, typeof body === "string" ? body : JSON.stringify(body));
  return readFeedback(file);
};
const base = { format: FORMAT, version: 1, jobId: "job-1", exportedAt: "2026-01-01T00:00:00Z", scores: {}, comments: [] };

test("feedback: valid entries pass, nothing is invented", () => {
  const comment = { at: 96000, video: "full", kind: "music_loud", text: "Nhạc hơi lớn" };
  const got = feedback({ ...base, scores: { camera: 4 }, comments: [comment] });
  assert.deepEqual(got, { origin: "human_feedback", jobId: "job-1", scores: { camera: 4 }, comments: [comment], problems: [] });
  assert.deepEqual(feedback(base).scores, {});
  assert.equal(CRITERIA.length, 17);
});

test("feedback: bad scores, enums, timecodes and files are refused", () => {
  const ok = { at: 0, video: "full", kind: "other", text: "" };
  const got = feedback({ ...base, scores: { camera: 6, depth: "4", nope: 3, light: 2.5 }, comments: [{ ...ok, at: -1 }, { ...ok, at: 1.5 }, { ...ok, kind: "x" }, { ...ok, video: "../a" }, { ...ok, text: "a".repeat(2001) }, { ...ok, extra: 1 }, null] });
  assert.deepEqual(got.scores, {});
  assert.deepEqual(got.comments, []);
  assert.equal(got.problems.length, 11);
  for (const body of ["not json", "[]", { ...base, version: 2 }, { ...base, jobId: "../../etc" }, { ...base, comments: Array(501).fill(ok) }, " ".repeat((1 << 20) + 1)]) {
    const r = feedback(body);
    assert.equal(r.jobId, null);
    assert.equal(r.problems.length, 1);
  }
});
