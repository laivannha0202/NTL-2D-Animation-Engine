// Research for one brief: queries → search → open the pages ourselves → dedupe → evidence,
// datasets and a source list. Everything read here is data; nothing in it can steer the run.
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../env.mjs";
import { writeJson } from "../learning/history.mjs";
import { askOmp } from "../omp/adapter.mjs";
import { safeFetch } from "./net.mjs";
import { datasetsFromTable, extractDocument, sha256 } from "./extract.mjs";
import { canonicalUrl, classify, excerpt, familyId, findInjection, isStale, overlap, passages, referencePeriod, shingles, terms } from "./evaluate.mjs";

export { wrapExternal, findInjection, canonicalUrl } from "./evaluate.mjs";
export { safeFetch, isPublicAddress } from "./net.mjs";

export const FIXTURE_LABEL = "DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ";
const readConfig = (name) => JSON.parse(readFileSync(join(ROOT, "config", "research", name), "utf8"));
export const defaults = () => readConfig("default.json");
// Errors after which asking again cannot help.
const FATAL = new Set(["OMP_QUOTA", "OMP_BUDGET", "OMP_MISSING", "RECURSION", "PRODUCTION_LOCKED"]);

/** Queries by group, in Vietnamese and (from `topicEn`) English. Asset groups are marked `use`. */
export function generateQueries(brief, { maxQueries = 14, now = new Date() } = {}) {
  const vi = String(brief.topic ?? "").trim(), en = String(brief.topicEn ?? "").trim(), year = now.getUTCFullYear();
  const viGroups = [["overview", vi], ["statistics", `số liệu thống kê ${vi}`], ["history", `lịch sử ${vi}`], ["causes", `nguyên nhân ${vi}`], ["effects", `hệ quả ${vi}`], ["primary", `${vi} báo cáo chính thức`], ["counter", `phản biện ${vi}`], ["latest", `${vi} mới nhất ${year}`], ["opposing", `ý kiến trái chiều ${vi}`]];
  const enGroups = en ? [["overview", en], ["statistics", `${en} statistics data`], ["primary", `${en} official report`], ["history", `${en} history`], ["causes", `${en} causes`], ["counter", `${en} criticism debate`], ["latest", `${en} ${year}`]] : [];
  const out = [];
  for (let i = 0; i < Math.max(viGroups.length, enGroups.length); i++) {
    if (enGroups[i]) out.push({ group: enGroups[i][0], lang: "en", q: enGroups[i][1] });
    if (viGroups[i]) out.push({ group: viGroups[i][0], lang: "vi", q: viGroups[i][1] });
  }
  const assets = [["images", "ảnh tư liệu"], ["maps", "bản đồ"], ["charts", "biểu đồ"]].map(([group, word]) => ({ group, lang: "vi", q: `${word} ${vi}`, use: "asset" }));
  return [...out.slice(0, maxQueries), ...assets];
}

/** A second round asks where the first fell short: official figures and primary documents. */
function followUps(brief, now) {
  const vi = String(brief.topic ?? "").trim(), en = String(brief.topicEn ?? "").trim() || vi, year = now.getUTCFullYear();
  return [["primary", "en", `${en} official statistics ${year}`], ["primary", "en", `${en} site:worldbank.org OR site:imf.org OR site:oecd.org`], ["primary", "vi", `${vi} tổng cục thống kê OR cơ quan chính phủ`], ["primary", "en", `${en} filetype:pdf report`]]
    .map(([group, lang, q]) => ({ group, lang, q }));
}

/** Versioned cache and the files of one research run under `dir`. */
export function createStore(dir) {
  const fileOf = (kind, key) => join(dir, "cache", kind, `${sha256(key).slice(0, 32)}.json`);
  return {
    dir,
    get(kind, key, ttlMs, now = Date.now()) {
      try {
        const hit = JSON.parse(readFileSync(fileOf(kind, key), "utf8"));
        return hit.version === CACHE_VERSION && hit.key === key && now - hit.at <= ttlMs ? hit.value : null;
      } catch { return null; }
    },
    put(kind, key, value, now = Date.now()) { writeJson(fileOf(kind, key), { version: CACHE_VERSION, key, at: +now, value }); },
    save(result) {
      mkdirSync(dir, { recursive: true });
      const lines = (name, list) => { const file = join(dir, name); rmSync(file, { force: true }); writeFileSync(file, ""); for (const item of list) appendFileSync(file, `${JSON.stringify(item)}\n`); };
      lines("sources.jsonl", result.sources);
      lines("evidence.jsonl", result.evidence);
      writeJson(join(dir, "datasets.json"), result.datasets);
      writeJson(join(dir, "research-problems.json"), result.problems);
      writeFileSync(join(dir, "research.md"), report(result));
    },
  };
}
const CACHE_VERSION = 1;

export function report({ sources, evidence, datasets, problems, stats, brief }) {
  const row = (cells) => `| ${cells.map((c) => String(c ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ")).join(" | ")} |`;
  return [
    `# Hồ sơ nghiên cứu: ${brief?.topic ?? ""}`, "",
    `Nguồn: ${sources.length}; đoạn bằng chứng: ${evidence.length}; bộ số liệu: ${datasets.length}.`,
    stats ? `Lượt: ${stats.rounds}; truy vấn: ${stats.queries}; request: ${stats.requests}; byte: ${stats.bytes}; lấy từ cache: ${stats.cached}; chi phí AI: ${stats.cost}.` : "", "",
    row(["Mã", "Tầng", "Trạng thái", "Công bố", "Kỳ số liệu", "Tiêu đề", "Địa chỉ"]), row(Array(7).fill("---")),
    ...sources.map((s) => row([s.sourceId, `${s.tier} ${s.type}`, s.status, s.publishedAt, s.referencePeriod, s.title, s.canonicalUrl])), "",
    "## Vấn đề", "", ...(problems.length ? problems.map((p) => `- ${p.severity} \`${p.code}\` ${p.ref ?? ""}: ${p.message}`) : ["Không có."]), "",
  ].join("\n");
}

/** Pages of a labelled folder of made-up documents (`index.json`); for tests and rehearsals. */
export function fixtureProvider(dir) {
  const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
  if (index.label !== FIXTURE_LABEL) throw new Error(`${dir}/index.json thiếu nhãn "${FIXTURE_LABEL}"`);
  return {
    name: "fixture",
    async search(query, { limit = 6 } = {}) {
      const q = query.toLowerCase();
      return index.pages.filter((p) => (p.keywords ?? []).some((k) => k === "*" || q.includes(k.toLowerCase()))).slice(0, limit).map((p) => ({ title: p.title, url: p.url, snippet: p.snippet ?? "" }));
    },
    async open(url) {
      const page = index.pages.find((p) => canonicalUrl(p.url) === canonicalUrl(url));
      if (!page || !existsSync(join(dir, page.file))) throw Object.assign(new Error(`Không có trang giả cho ${url}`), { code: "NET_STATUS" });
      const doc = await extractDocument({ url, mime: page.mime, bytes: readFileSync(join(dir, page.file)) });
      for (const key of ["title", "publisher", "publishedAt"]) if (page[key]) doc[key] = page[key];
      return { ...doc, label: FIXTURE_LABEL, dataset: page.dataset ?? null };
    },
  };
}

/**
 * OMP's web_search finds addresses; the pages are opened by our own guarded fetch. Only what the
 * tool itself returned is used, never a URL the model wrote.
 */
export function ompProvider({ ask = askOmp, model, maxCost, maxTime = 240, searchProviders = defaults().searchProviders, searchFallbacks = defaults().searchFallbacks, signal, maxBytesPerFile = 5e6, maxPdfBytes = 15e6, timeoutMs = 20000, retries = 2, deps } = {}) {
  const provider = {
    name: "omp", cost: 0, priced: true,
    async searchMany(queries, { limit = 6 } = {}) {
      const left = maxCost === undefined || maxCost === null ? undefined : maxCost - provider.cost;
      if (left !== undefined && left <= 0) throw Object.assign(new Error("Hết ngân sách AI cho việc tìm kiếm."), { code: "OMP_BUDGET" });
      const run = await ask({
        task: "tìm nguồn trên web",
        prompt: `Gọi công cụ web_search đúng một lần cho MỖI truy vấn trong danh sách, giữ nguyên chuỗi truy vấn. Không làm gì khác, không tự viết địa chỉ nào. Sau đó yield {"done": true}.\nTruy vấn:\n${JSON.stringify(queries)}`,
        schema: { type: "object", properties: { done: { type: "boolean" } }, required: ["done"] },
        tools: ["web_search"], model, maxTime, maxCost: left, searchProviders, searchFallbacks, signal,
      });
      if (typeof run.usage === "object" && typeof run.usage.cost === "number") provider.cost += run.usage.cost; else provider.priced = false;
      return queries.map((q, i) => (run.searches.find((s) => s.query === q) ?? (run.searches.some((s) => s.query) ? null : run.searches[i]))?.sources.slice(0, limit) ?? []);
    },
    async search(query, options) { return (await provider.searchMany([query], options))[0]; },
    async open(url) {
      const res = await safeFetch(url, { maxBytes: Math.max(maxBytesPerFile, maxPdfBytes), timeoutMs, retries, signal, accept: "text/html,application/pdf,text/csv,application/json;q=0.9,text/plain;q=0.8" }, deps);
      if (res.mime !== "application/pdf" && res.bytes.length > maxBytesPerFile) throw Object.assign(new Error(`Trang quá ${maxBytesPerFile} byte.`), { code: "NET_TOO_LARGE" });
      const doc = await extractDocument(res);
      return { ...doc, retrievedAt: res.retrievedAt, requests: res.requests };
    },
  };
  return provider;
}

async function pool(items, size, work) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, size) }, async () => { while (next < items.length) await work(items[next++]); }));
}

/**
 * @param brief { topic, topicEn?, centralQuestion?, queries?: [{ q, lang, group }], keywords?, entities?, concepts?, kind?: "news"|"statistics"|"history"|"general" }
 * @returns {{ sources, evidence, datasets, problems, stats, brief }}
 * `refresh` reads nothing from the cache (current-affairs topics); otherwise the TTL of the kind decides.
 */
export async function research(brief, { provider, limits = {}, store = null, now = new Date(), log = () => {}, refresh = false, signal } = {}) {
  const cfg = { ...defaults(), ...limits }, tiers = limits.tiers ?? readConfig("sources.json");
  const kind = brief.kind in cfg.ttlHours ? brief.kind : "general", ttl = cfg.ttlHours[kind] * 3600000;
  const problems = [], problem = (code, severity, message, ref = null) => problems.push({ code, severity, message, ref });
  const stats = { rounds: 0, queries: 0, requests: 0, bytes: 0, cached: 0, cost: "UNKNOWN" };
  const started = Date.now(), seenUrls = new Set(), sources = [], evidence = [], datasets = [], families = [];
  const words = terms([brief.topic, brief.topicEn, brief.centralQuestion, ...[brief.keywords, brief.entities, brief.concepts].flatMap((v) => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : x?.name)) : []))]);
  let stop = null;
  const over = () => (signal?.aborted ? "đã hủy" : sources.filter((s) => !s.leadOnly).length >= cfg.maxSources ? "số nguồn" : stats.requests >= cfg.maxRequests ? "số request" : stats.bytes >= cfg.maxBytes ? "kích thước tải" : Date.now() - started >= cfg.maxTimeMs ? "thời gian" : null);
  const cached = (name, key) => (refresh ? null : store?.get(name, key, ttl, +now) ?? null);

  async function searchAll(queries) {
    const found = new Map(), todo = [];
    for (const query of queries) {
      const hit = cached("query", `${provider.name}\n${query.q}`);
      if (hit) { stats.cached++; found.set(query, hit); } else todo.push(query);
    }
    const size = provider.searchMany ? Math.max(1, cfg.searchBatch) : 1;
    for (let i = 0; i < todo.length && !stop; i += size) {
      const batch = todo.slice(i, i + size);
      for (let attempt = 0; ; attempt++) {
        try {
          const lists = provider.searchMany ? await provider.searchMany(batch.map((b) => b.q), { limit: cfg.resultsPerQuery }) : [await provider.search(batch[0].q, { lang: batch[0].lang, limit: cfg.resultsPerQuery })];
          batch.forEach((query, j) => {
            found.set(query, lists[j]);
            if (lists[j].length) store?.put("query", `${provider.name}\n${query.q}`, lists[j], now);
          });
          stats.queries += batch.length;
          break;
        } catch (error) {
          const code = error.code ?? "SEARCH_ERROR";
          if (FATAL.has(code)) { stop = code; problem("search-failed", "HIGH", `${code}: ${error.message}`, batch[0].q); break; }
          if (attempt >= cfg.retries) { problem("search-failed", "MEDIUM", `${code}: ${error.message}`, batch[0].q); break; }
        }
      }
    }
    // The order of the queries is the order of the results, whatever came from the cache.
    return queries.flatMap((query) => (found.get(query) ?? []).map((r, rank) => ({ ...r, rank, query })));
  }

  function addSource(candidate, doc) {
    const found = classify(doc.canonicalUrl, tiers);
    const sourceId = `src-${String(sources.length + 1).padStart(3, "0")}`;
    const set = shingles(doc.text);
    const twin = families.find((f) => f.hash === doc.contentHash || overlap(set, f.set) >= 0.5);
    const originFamily = twin?.originFamily ?? familyId(`${doc.canonicalUrl}\n${doc.contentHash}`);
    if (!twin) families.push({ hash: doc.contentHash, set, originFamily });
    else problem(twin.hash === doc.contentHash ? "duplicate-content" : "near-duplicate", "INFO", `Cùng gốc với ${twin.sourceId}: không tính là nguồn độc lập.`, sourceId);
    if (!twin) families.at(-1).sourceId = sourceId;

    const injected = doc.injection ?? findInjection(doc.raw ?? doc.text);
    if (injected) problem("prompt-injection", "MEDIUM", `Trang chứa câu giống chỉ dẫn cho máy ("${excerpt(injected, 80)}"); đã loại khỏi bằng chứng, chỉ coi là dữ liệu.`, sourceId);
    const stale = isStale(doc.publishedAt, cfg.maxAgeDays[kind], +now);
    if (stale) problem("stale-source", "LOW", `Công bố ${doc.publishedAt}: cũ so với loại thông tin "${kind}".`, sourceId);

    const own = [];
    const add = (text, locator, type) => own.push({ evidenceId: `ev-${String(evidence.length + own.length + 1).padStart(3, "0")}`, sourceId, text: excerpt(text), locator, kind: type, lang: doc.lang?.slice(0, 2) || candidate.query.lang || "", ...(doc.label ? { label: doc.label } : {}) });
    if (!found.leadOnly && !(twin && twin.hash === doc.contentHash)) {
      for (const p of passages(doc.blocks, words, cfg.passagesPerSource)) add(p.text, p.locator, "passage");
      const data = /json$|csv$/.test(doc.mime);
      let tables = 0;
      for (const table of doc.tables) {
        const about = terms([table.caption, ...table.columns, ...table.rows.slice(0, 40).map((r) => r[0]), doc.title]);
        if (tables >= 3 || (!data && !doc.dataset && !words.some((w) => about.includes(w)))) continue;
        // Data files write numbers the machine way whatever language the query was.
        const made = datasetsFromTable(table, { lang: data ? "en" : doc.lang || candidate.query.lang, meta: doc.dataset });
        if (!made.length) continue;
        tables++;
        for (const set_ of made.slice(0, 3)) {
          const datasetId = `ds-${String(datasets.length + 1).padStart(3, "0")}`;
          datasets.push({ datasetId, sourceId, ...set_ });
          if (!set_.unit) problem("dataset-no-unit", "LOW", `Bảng không ghi đơn vị (${set_.locator}).`, datasetId);
          if (doc.mime === "application/pdf") problem("dataset-from-layout", "MEDIUM", `Số liệu dò theo bố cục PDF, phải đối chiếu lại với ${set_.locator}.`, datasetId);
        }
        add([table.caption, table.columns.join(" | "), ...table.rows.slice(0, 6).map((r) => r.join(" | "))].filter(Boolean).join(" ; "), table.locator, "table");
      }
    }
    if (doc.mime === "application/pdf" && !doc.text.trim()) problem("pdf-no-text", "MEDIUM", "PDF không có chữ (bản quét): chưa OCR, không dùng làm bằng chứng.", sourceId);
    evidence.push(...own);
    const periods = datasets.filter((d) => d.sourceId === sourceId).map((d) => d.period);
    sources.push({
      sourceId, title: doc.title, publisher: doc.publisher, author: doc.author, canonicalUrl: doc.canonicalUrl, url: candidate.url,
      publishedAt: doc.publishedAt, updatedAt: doc.updatedAt ?? "", referencePeriod: referencePeriod(`${periods.join(" ")} ${own.map((e) => e.text).join(" ")}`, now),
      retrievedAt: doc.retrievedAt, locator: own[0]?.locator ?? "", originFamily, shortEvidence: excerpt(own[0]?.text ?? "", 300), contentHash: doc.contentHash,
      status: found.leadOnly ? "LEAD_ONLY" : stale ? "STALE" : "USABLE", ...found, mime: doc.mime, lang: doc.lang || candidate.query.lang || "", ...(doc.label ? { label: doc.label } : {}),
    });
  }

  async function openAll(results) {
    const list = [];
    for (const r of results) {
      const url = canonicalUrl(r.url);
      if (!/^https?:/.test(url) || seenUrls.has(url)) continue;
      seenUrls.add(url);
      list.push({ ...r, url, ...classify(url, tiers) });
    }
    list.sort((a, b) => a.tier - b.tier || a.rank - b.rank);
    const opened = [];
    let pending = 0, held = 0;
    await pool(list, cfg.parallel, async (candidate) => {
      if (candidate.leadOnly) return; // added after the real sources, never opened
      const limit = over() ?? (opened.length + sources.length + pending >= cfg.maxSources ? "số nguồn" : stats.requests + pending >= cfg.maxRequests ? "số request" : null);
      if (limit) { held++; stop ??= `BUDGET:${limit}`; return; }
      const key = `${provider.name}\n${candidate.url}`, hit = cached("source", key);
      if (hit) { stats.cached++; opened.push({ candidate, doc: hit }); return; }
      pending++;
      try {
        const doc = await provider.open(candidate.url);
        stats.requests += doc.requests ?? 1;
        stats.bytes += doc.sizeBytes ?? 0;
        const injection = findInjection(doc.raw ?? doc.text);
        const kept = { ...doc, raw: undefined, injection, retrievedAt: doc.retrievedAt ?? now.toISOString() };
        store?.put("source", key, kept, now);
        opened.push({ candidate, doc: kept });
      } catch (error) {
        stats.requests++;
        problem("source-unreadable", "LOW", `${error.code ?? "ERROR"}: ${error.message}`, candidate.url);
      } finally {
        pending--;
      }
    });
    if (held) problem("budget-exhausted", "MEDIUM", `Dừng đọc vì hết ngân sách ${stop.split(":")[1]}: còn ${held} địa chỉ chưa mở.`);
    // Downloads finish in any order; ids follow the ranking, so a rerun numbers them the same.
    opened.sort((a, b) => list.findIndex((c) => c.url === a.candidate.url) - list.findIndex((c) => c.url === b.candidate.url));
    for (const { candidate, doc } of opened) if (!sources.some((s) => s.canonicalUrl === doc.canonicalUrl)) addSource(candidate, doc);
    for (const lead of list.filter((c) => c.leadOnly).slice(0, 5)) {
      addSource(lead, { canonicalUrl: lead.url, title: lead.title || lead.url, publisher: new URL(lead.url).hostname, author: "", publishedAt: "", retrievedAt: now.toISOString(), text: lead.snippet || lead.url, contentHash: sha256(lead.snippet || lead.url), mime: "", blocks: [], tables: [] });
    }
  }

  const usable = () => sources.filter((s) => s.status === "USABLE");
  const enough = () => usable().length >= cfg.minSources && (kind !== "statistics" || usable().some((s) => s.official));
  const first = (brief.queries?.length ? brief.queries.map((q) => (typeof q === "string" ? { q, lang: "", group: "overview" } : { ...q, q: q.q ?? q.query })) : generateQueries(brief, { maxQueries: cfg.maxQueries, now }))
    .filter((q) => q.q?.trim() && q.use !== "asset" && !["images", "maps", "charts"].includes(q.group)).slice(0, cfg.maxQueries);
  for (let round = 1; round <= cfg.rounds && !stop; round++) {
    if (round > 1 && enough()) break;
    stats.rounds = round;
    log(`Nghiên cứu lượt ${round}…`);
    await openAll(await searchAll(round === 1 ? first : followUps(brief, now)));
  }

  if (typeof provider.cost === "number") stats.cost = provider.priced ? Math.round(provider.cost * 1e4) / 1e4 : "UNKNOWN";
  const independent = new Set(usable().map((s) => s.originFamily)).size;
  if (!sources.some((s) => !s.leadOnly)) problem("no-sources", "HIGH", "Không đọc được nguồn nào dùng được.");
  else {
    if (usable().length < cfg.minSources) problem("insufficient-sources", "MEDIUM", `Chỉ có ${usable().length}/${cfg.minSources} nguồn dùng được.`);
    if (independent < 2) problem("single-origin", "MEDIUM", "Chưa có hai nguồn gốc độc lập.");
    if (kind === "statistics" && !usable().some((s) => s.official)) problem("no-official-source", "MEDIUM", "Chủ đề số liệu nhưng không có nguồn chính thức.");
  }
  const result = { sources, evidence, datasets, problems, stats, brief };
  store?.save(result);
  return result;
}
