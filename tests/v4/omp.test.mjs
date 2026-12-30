// T16 and T18 against a fake `omp` executable: no model, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { askOmp, defang, insideOmpChild } from "../../pipeline/omp/adapter.mjs";
import { installCommand, TEMPLATE } from "../../pipeline/omp/install.mjs";

const fake = fileURLToPath(new URL("fixtures/research/fake-omp.mjs", import.meta.url));
const schema = { type: "object", properties: { answer: { type: "integer" } }, required: ["answer"] };
const env = (mode, extra = {}) => ({ ...process.env, NTL_OMP_CHILD: "", FAKE_MODE: mode, ...extra });
const ask = (mode, options = {}) => askOmp({ task: "kiểm thử", prompt: "2+2?", schema, command: [process.execPath, fake], maxTime: 20, env: env(mode), ...options });
const code = (mode, options) => ask(mode, options).then(() => "no error", (e) => e.code ?? e.message);
const temp = (t) => { const d = mkdtempSync(join(os.tmpdir(), "ntl-t-")); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };

test("a valid answer comes back with usage; unmeasured usage is UNKNOWN", async () => {
  const run = await ask("ok");
  assert.deepEqual(run.data, { answer: 4 });
  assert.deepEqual(run.usage, { tokens: 100, cost: 0.001 });
  assert.equal((await ask("nousage")).usage, "UNKNOWN");
  assert.deepEqual((await ask("recovered")).data, { answer: 4 }, "a retried turn that succeeded is not an error");
});

test("every kind of failure has its own code", async () => {
  const want = {
    badjson: "BAD_JSON", stringdata: "BAD_JSON", noyield: "BAD_JSON", missing: "BAD_SCHEMA", wrongtype: "BAD_SCHEMA", schemaexit: "BAD_SCHEMA",
    exit: "OMP_EXIT", provider: "OMP_PROVIDER", quota: "OMP_QUOTA", budget: "OMP_BUDGET", body: "OMP_PROVIDER", fallback: "OMP_PROVIDER",
  };
  for (const [mode, expected] of Object.entries(want)) assert.equal(await code(mode), expected, mode);
});

test("web_search without real sources is never accepted", async () => {
  const web = { tools: ["web_search"] };
  assert.equal(await code("nosources", web), "NO_SOURCES");
  assert.equal(await code("nosearch", web), "NO_SOURCES");
  assert.equal(await code("searcherror", web), "OMP_PROVIDER");
  assert.equal(await code("searchquota", web), "OMP_QUOTA");
  assert.equal(await code("otherengine", { ...web, searchProviders: ["parallel"] }), "OMP_PROVIDER");
  const run = await ask("search", web);
  assert.equal(run.searches[0].query, "q1");
  assert.equal(run.searches[0].sources[0].url, "https://stats.example.gov/kinh-te-2024");
});

test("secrets in provider messages are not repeated", async () => {
  for (const mode of ["provider", "exit"]) {
    const error = await ask(mode).then(() => null, (e) => e);
    assert.doesNotMatch(error.message, /sk-abcdefgh|abcdef123456/);
  }
});

test("missing executable, hang and abort", async () => {
  assert.equal(await code("ok", { command: [join(os.tmpdir(), "khong-co-omp-nao")] }), "OMP_MISSING");
  assert.equal(await code("hang", { maxTime: -29 }), "OMP_TIMEOUT"); // hard limit = maxTime + 30 s
  const control = new AbortController();
  setTimeout(() => control.abort(), 200);
  assert.equal(await code("hang", { signal: control.signal }), "OMP_TIMEOUT");
});

test("a child cannot call OMP again", async () => {
  assert.equal(await code("ok", { env: env("ok", { NTL_OMP_CHILD: "1" }) }), "RECURSION");
  assert.equal(insideOmpChild({ NTL_OMP_CHILD: "1" }), true);
  assert.equal(insideOmpChild({}), false);
});

test("the prompt is data: stdin only, no tools beyond web_search, no file mentions", async (t) => {
  const out = join(temp(t), "seen.json");
  const prompt = 'Chủ đề "đắt" $(rm -rf /) `id` ; & | @/etc/passwd ^opus --tools bash';
  await ask("ok", { prompt, env: env("ok", { FAKE_OUT: out }) });
  const seen = JSON.parse(readFileSync(out, "utf8"));
  assert.ok(seen.input.includes(defang(prompt)));
  assert.doesNotMatch(seen.input, /[@^]/);
  assert.ok(seen.argv.every((a) => !a.includes("rm -rf") && !a.includes("Chủ đề")), "nothing of the prompt on the command line");
  for (const flag of ["-p", "--no-session", "--no-tools", "--no-skills", "--no-extensions", "--no-rules", "--no-context-files", "--output-schema", "--max-time"]) assert.ok(seen.argv.includes(flag), flag);
  assert.ok(!seen.argv.includes("--tools"));
  assert.equal(seen.child, "1");
  assert.notEqual(seen.cwd, process.cwd());
  await assert.rejects(ask("ok", { tools: ["bash"] }), /không cho phép/);
});

test("the slash command installs once and never overwrites the user's own file", (t) => {
  const root = temp(t);
  const first = installCommand({ root });
  assert.equal(first.status, "installed");
  assert.equal(readFileSync(first.path, "utf8"), readFileSync(TEMPLATE, "utf8"));
  assert.equal(installCommand({ root }).status, "unchanged");
  writeFileSync(first.path, "của tôi\n");
  assert.equal(installCommand({ root }).status, "conflict");
  assert.equal(readFileSync(first.path, "utf8"), "của tôi\n");
});

test("the template never puts the topic on a command line", () => {
  const fenced = readFileSync(TEMPLATE, "utf8").split("```");
  assert.equal(fenced.length, 3, "exactly one command block");
  assert.doesNotMatch(fenced[1], /\$/);
});
