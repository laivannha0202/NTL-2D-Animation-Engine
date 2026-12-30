// T21 with pictures FFmpeg draws here and a local server: DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import { tools } from "../../pipeline/env.mjs";
import { commons, credits, evaluateRights, findImages, checkNeed } from "../../pipeline/assets/index.mjs";
import { validate } from "../../pipeline/schemas/validate.mjs";

const dir = mkdtempSync(join(os.tmpdir(), "ntl-assets-"));
const files = {};
let server, deps;

const draw = (name, source, filter = "null") => {
  const file = join(dir, name);
  execFileSync(tools().ffmpeg, ["-v", "error", "-f", "lavfi", "-i", source, "-vf", filter, "-frames:v", "1", "-y", file]);
  files[`/${name}`] = readFileSync(file);
};

before(async () => {
  draw("sharp.png", "testsrc2=s=1600x900");
  draw("sharp.jpg", "testsrc2=s=1600x900"); // the same picture re-encoded
  draw("other.png", "smptehdbars=s=1600x900");
  draw("small.png", "testsrc2=s=320x180");
  draw("blurry.png", "testsrc2=s=1600x900", "gblur=sigma=30");
  files["/broken.png"] = Buffer.from(files["/sharp.png"].subarray(0, 3000));
  files["/fake.jpg"] = Buffer.from("<html><body>đây không phải ảnh</body></html>");
  files["/script.svg"] = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><script>fetch("http://127.0.0.1/")</script></svg>');
  const types = { png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml" };
  server = http.createServer((req, res) => {
    if (req.url === "/redirect.png") return res.writeHead(302, { location: "http://169.254.169.254/key" }).end();
    const body = files[req.url];
    if (!body) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": types[req.url.split(".").pop()] }).end(body);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  deps = { resolve: async () => ["93.184.216.34"], connect: () => ({ host: "127.0.0.1", port: server.address().port }) };
});
after(() => { server.closeAllConnections(); server.close(); rmSync(dir, { recursive: true, force: true }); });

const candidate = (name, extra = {}) => ({
  provider: "mock", title: `Cảng đảo Thử Nghiệm ${name}`, sourcePage: `http://img.example/page/${name}`, originalUrl: `http://img.example/${name}`, downloadUrl: `http://img.example/${name}`,
  author: "Tác giả Mô Phỏng", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", restrictions: "", mime: "", date: "2024-05-01", description: "cảng, đảo Thử Nghiệm, DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ", ...extra,
});
const need = { subject: "cảng", location: "đảo Thử Nghiệm", period: { from: 2023, to: 2025 }, shotIds: ["s-01"] };
const find = (list, limits = {}, out = mkdtempSync(join(dir, "out-"))) => findImages(need, { adapters: [{ name: "mock", search: async () => list }], dir: out, limits, deps });

test("licences: only what is plainly free passes", () => {
  const status = (license, extra) => evaluateRights(candidate("x", { license, ...extra })).rightsStatus;
  for (const ok of ["CC0", "Public domain", "PD", "CC BY 4.0", "CC BY-SA 3.0"]) assert.equal(status(ok), "APPROVED", ok);
  for (const no of ["", "CC BY-NC 4.0", "CC BY-ND 2.0", "CC BY-NC-SA 4.0", "Fair use", "All rights reserved", "GFDL", "Free to view"]) assert.equal(status(no), "REJECTED", no);
  assert.equal(status("CC BY 4.0", { author: "" }), "NEEDS_REVIEW");
  assert.equal(status("CC0", { restrictions: "personality" }), "NEEDS_REVIEW");
  assert.match(evaluateRights(candidate("x", { license: "CC BY-SA 4.0" })).conditions.join(" "), /SA/);
});

test("subject, place and year must be shown by the metadata", () => {
  const code = (extra) => checkNeed(candidate("x", extra), need)?.code ?? null;
  assert.equal(code({}), null);
  assert.equal(code({ date: "1975:01:01 10:00:00" }), "wrong-year");
  assert.equal(code({ date: "" }), "date-unknown");
  assert.equal(code({ title: "Cảng", description: "một cảng ở nơi khác" }), "wrong-place");
  assert.equal(code({ title: "Rừng núi", description: "đảo Thử Nghiệm" }), "wrong-subject");
});

test("each unusable file is refused for its own reason and nothing of it is kept", async () => {
  const names = ["broken.png", "blurry.png", "small.png", "fake.jpg", "script.svg", "redirect.png"];
  const out = mkdtempSync(join(dir, "out-"));
  const result = await find([candidate("nolicense.png", { license: "" }), candidate("old.png", { date: "1950" }), ...names.map((n) => candidate(n))], {}, out);
  const why = Object.fromEntries(result.rejected.map((r) => [r.sourcePage.split("/").pop(), r.code]));
  assert.deepEqual(why, { "nolicense.png": "license", "old.png": "wrong-year", "broken.png": "corrupt", "blurry.png": "blurry", "small.png": "low-resolution", "fake.jpg": "NET_MIME", "script.svg": "svg-rejected", "redirect.png": "NET_BLOCKED" });
  assert.equal(result.assets.length, 0);
  assert.equal(result.fallback.type, "original-graphics");
  assert.deepEqual(readdirSync(out), []);
});

test("accepted pictures carry their record; a near-duplicate is dropped; credits name the author", async () => {
  const result = await find([candidate("sharp.png"), candidate("sharp.jpg"), candidate("other.png")], { perNeed: 3 });
  assert.equal(result.fallback, null);
  assert.deepEqual(result.assets.map((a) => a.originalUrl.split("/").pop()), ["sharp.png", "other.png"]);
  assert.deepEqual(result.rejected.map((r) => r.code), ["duplicate"]);
  const schema = JSON.parse(readFileSync(new URL("../../pipeline/schemas/asset.json", import.meta.url), "utf8"));
  for (const a of result.assets) {
    assert.deepEqual(validate(schema, a), []);
    assert.ok(existsSync(a.file));
    assert.equal(a.width, 1600);
    assert.equal(a.licenseId, "CC-BY-4.0");
    assert.deepEqual(a.shotIds, ["s-01"]);
  }
  assert.match(credits(result.assets), /Tác giả Mô Phỏng — CC-BY-4\.0 \(https:\/\/creativecommons/);
  assert.match(credits([]), /đồ họa NTL/);
});

test("the Commons adapter takes licence and date from the API, and reports an error inside a 200", async () => {
  const meta = (value) => ({ value });
  const body = { query: { pages: [{ title: "File:Port.jpg", index: 1, imageinfo: [{ url: "https://upload.example/Port.jpg", thumburl: "https://upload.example/1920px-Port.jpg", descriptionurl: "https://commons.example/File:Port.jpg", width: 4000, height: 3000, mime: "image/jpeg", extmetadata: { LicenseShortName: meta("CC BY-SA 4.0"), LicenseUrl: meta("https://creativecommons.org/licenses/by-sa/4.0"), Artist: meta('<a href="x">Ai &amp; đó</a>'), DateTimeOriginal: meta("2024-01-02"), Categories: meta("Ports|Islands") } }] }] } };
  const answer = (data) => ({ deps: { fetch: async () => ({ bytes: Buffer.from(JSON.stringify(data)) }) } });
  const [c] = await commons(answer(body)).search("port");
  assert.equal(c.author, "Ai & đó");
  assert.equal(c.downloadUrl, "https://upload.example/1920px-Port.jpg");
  assert.equal(evaluateRights(c).licenseId, "CC-BY-SA-4.0");
  assert.match(c.description, /Islands/);
  await assert.rejects(commons(answer({ error: { info: "bad request" } })).search("port"), { code: "API_ERROR" });
});
