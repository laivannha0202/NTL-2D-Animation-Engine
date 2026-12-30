// T17: one limited run against the real Internet, to show that each door works. It reads one
// technical document and one free geometric picture; nothing it fetches is used for a film.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import os from "node:os";
import { ROOT } from "../env.mjs";
import { writeJson } from "../learning/history.mjs";
import { commons } from "../assets/adapters.mjs";
import { evaluateRights } from "../assets/rights.mjs";
import { inspectImage } from "../assets/index.mjs";
import { safeFetch } from "./net.mjs";
import { extractDocument } from "./extract.mjs";
import { classify } from "./evaluate.mjs";
import { defaults, ompProvider } from "./index.mjs";

export const PROBE_FILE = join(ROOT, "quality", "v4", "probe.json");
const QUERY = "Node.js dns.lookup documentation site:nodejs.org";

/**
 * @returns {{ at, ok, query, steps: [{ step, status: "ok"|"failed"|"skipped", ms, error, detail }] }}
 * Never throws; a failed step says why and the steps that needed it are skipped.
 */
export async function probe({ file = PROBE_FILE, ask, model = defaults().model, deps, log = () => {} } = {}) {
  const report = { at: new Date().toISOString(), ok: false, query: QUERY, steps: [] };
  const step = async (name, needs, work) => {
    if (needs === undefined || needs === null) { report.steps.push({ step: name, status: "skipped", ms: 0, error: "bước trước không đạt", detail: null }); return null; }
    const started = performance.now();
    try {
      const { detail, value = detail } = await work(needs);
      report.steps.push({ step: name, status: "ok", ms: Math.round(performance.now() - started), error: null, detail });
      log(`${name}: đạt`);
      return value;
    } catch (error) {
      report.steps.push({ step: name, status: "failed", ms: Math.round(performance.now() - started), error: `${error.code ?? error.name}: ${error.message}`.slice(0, 500), detail: null });
      log(`${name}: lỗi ${error.code ?? error.message}`);
      return null;
    }
  };
  const sandbox = mkdtempSync(join(os.tmpdir(), "ntl-probe-"));
  try {
    const provider = ompProvider({ ...(ask ? { ask } : {}), model, maxCost: 0.3, maxTime: 180, deps });
    const results = await step("omp-web-search", true, async () => {
      const found = await provider.search(QUERY, { limit: 5 });
      if (!found.length) throw Object.assign(new Error("web_search không trả nguồn"), { code: "NO_SOURCES" });
      return { detail: { results: found.map((r) => r.url), aiCostUsd: provider.priced ? provider.cost : "UNKNOWN" }, value: found };
    });
    await step("open-source-page", results, async (found) => {
      const tiers = JSON.parse(readFileSync(join(ROOT, "config", "research", "sources.json"), "utf8"));
      const pick = found.find((r) => !classify(r.url, tiers).leadOnly) ?? found[0];
      const doc = await provider.open(pick.url);
      if (doc.text.length < 100) throw Object.assign(new Error("trang không có nội dung đọc được"), { code: "EMPTY_PAGE" });
      return { detail: { url: pick.url, canonicalUrl: doc.canonicalUrl, title: doc.title, mime: doc.mime, sizeBytes: doc.sizeBytes, characters: doc.text.length, contentHash: doc.contentHash, tier: classify(doc.canonicalUrl, tiers).tier } };
    });
    const picture = await step("commons-metadata", true, async () => {
      const list = await commons({ deps }).search("geometric circle pattern filemime:image/png", { limit: 15, width: 500 });
      const found = list.map((c) => ({ c, rights: evaluateRights(c) })).find((x) => x.rights.rightsStatus === "APPROVED" && /^(CC0|PD)/.test(x.rights.licenseId));
      if (!found) throw Object.assign(new Error("không thấy ảnh CC0/PD trong kết quả"), { code: "NO_FREE_IMAGE" });
      const { c, rights } = found;
      return { detail: { title: c.title, sourcePage: c.sourcePage, originalUrl: c.originalUrl, author: c.author, licenseId: rights.licenseId, licenseUrl: c.licenseUrl, width: c.width, height: c.height }, value: c };
    });
    await step("download-one-image", picture, async (c) => {
      const res = await safeFetch(c.downloadUrl, { maxBytes: 2e6, accept: "image/png,image/jpeg", retries: 1 }, deps);
      const target = join(sandbox, "probe.img");
      writeFileSync(target, res.bytes);
      const info = await inspectImage(target);
      return { detail: { url: res.finalUrl, bytes: res.bytes.length, mime: info.mime, width: info.width, height: info.height, sha256: info.sha256, sharpness: info.sharpness } };
    });
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
  report.ok = report.steps.every((s) => s.status === "ok");
  if (file) writeJson(file, report);
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const report = await probe({ log: console.error });
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.ok ? 0 : 1;
}
