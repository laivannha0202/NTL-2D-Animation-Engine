// Bytes to a Document: HTML (no script is run), PDF page by page, CSV and JSON. Every passage and
// table keeps where it was found.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { delimiter, join } from "node:path";
import os from "node:os";

const clean = (s) => s.replace(/[\t\r\f\v\u00a0 ]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", deg: "°", times: "×", euro: "€", pound: "£", copy: "©", middot: "·" };
// Vietnamese pages often write their letters as named Latin-1 entities.
const ACCENT = { grave: "\u0300", acute: "\u0301", circ: "\u0302", tilde: "\u0303", uml: "\u0308" };
export const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, name) => {
  if (name[0] === "#") {
    const code = Number.parseInt(name.slice(name[1] === "x" || name[1] === "X" ? 2 : 1), name[1] === "x" || name[1] === "X" ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  }
  if (NAMED[name]) return NAMED[name];
  const m = /^([a-z])(grave|acute|circ|tilde|uml)$/i.exec(name);
  return m ? `${m[1]}${ACCENT[m[2].toLowerCase()]}`.normalize("NFC") : all;
});

const strip = (html) => clean(decodeEntities(html.replace(/<br\s*\/?>/gi, " ").replace(/<sup[\s\S]*?<\/sup>/gi, "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " "));
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([a-zA-Z_:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)].map((m) => [m[1].toLowerCase(), decodeEntities(m[2] ?? m[3] ?? m[4] ?? "")]));

/** A number as written on a page of that language, or null when it is not plainly a number. */
export function parseNumber(input, lang = "en") {
  let s = String(input).replace(/\[[^\]]*\]/g, "").replace(/[\s\u00a0]/g, "").replace(/^(US\$|\$|€|£|¥)|(%|‰)$/g, "").replace(/^−/, "-");
  if (!/^[+-]?\d[\d.,]*$/.test(s)) return null;
  const vi = /^vi/i.test(lang);
  const group = vi ? "." : ",", point = vi ? "," : ".";
  const [whole, ...rest] = s.split(point);
  if (rest.length > 1) return null;
  if (whole.includes(group) && !new RegExp(`^[+-]?\\d{1,3}(\\${group}\\d{3})+$`).test(whole)) return null;
  if (rest[0]?.includes(group)) return null;
  const n = Number(`${whole.replaceAll(group, "")}${rest.length ? `.${rest[0]}` : ""}`);
  return Number.isFinite(n) ? n : null;
}

const slug = (s, i) => String(s).normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40) || `r${i + 1}`;

/** One dataset per numeric column of a table whose first column names the rows. */
export function datasetsFromTable(table, { lang = "en", meta = null } = {}) {
  const { columns, rows } = table;
  if (rows.length < 2 || columns.length < 2) return [];
  const at = (name) => columns.findIndex((c) => c === name);
  const label = meta?.columns?.label ? at(meta.columns.label) : 0;
  const idCol = meta?.columns?.id ? at(meta.columns.id) : -1, periodCol = meta?.columns?.period ? at(meta.columns.period) : -1;
  const values = meta?.columns?.value ? [at(meta.columns.value)] : columns.map((_, i) => i).filter((i) => i !== label && i !== idCol && i !== periodCol);
  if (label < 0) return [];
  return values.flatMap((col) => {
    if (col < 0) return [];
    const numbers = rows.map((r) => parseNumber(r[col] ?? "", lang));
    if (numbers.filter((n) => n !== null).length < Math.max(2, rows.length * 0.6)) return [];
    const head = columns[col] ?? "";
    const unit = meta?.unit ?? head.match(/\(([^)]{1,30})\)\s*$/)?.[1] ?? (rows.every((r) => !r[col] || /%\s*$/.test(r[col])) ? "%" : "");
    const seen = new Set();
    const out = rows.map((r, i) => {
      let id = slug(idCol >= 0 ? r[idCol] : r[label], i);
      while (seen.has(id)) id = `${id}-${i + 1}`;
      seen.add(id);
      return { id, label: r[label] ?? "", value: numbers[i], period: periodCol >= 0 ? r[periodCol] : /^(1[5-9]|20)\d\d$/.test(r[label] ?? "") ? r[label] : meta?.period ?? "" };
    });
    const years = out.map((r) => r.period).filter(Boolean).sort();
    return [{ title: meta?.title ?? [table.caption, head].filter(Boolean).join(" – "), unit, period: meta?.period ?? (years.length ? (years[0] === years.at(-1) ? years[0] : `${years[0]}–${years.at(-1)}`) : ""), rows: out, locator: `${table.locator}, cột "${head}"` }];
  });
}

function htmlTables(body) {
  return [...body.matchAll(/<table\b[\s\S]*?<\/table>/gi)].flatMap((m, i) => {
    const caption = strip(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i.exec(m[0])?.[1] ?? "");
    const rows = [...m[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) => [...r[1].matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => strip(c[2]))).filter((r) => r.length);
    if (rows.length < 2 || rows[0].length < 2) return [];
    return [{ id: `t${i + 1}`, caption, columns: rows[0], rows: rows.slice(1), locator: `bảng ${i + 1}${caption ? ` "${caption.slice(0, 60)}"` : ""}` }];
  });
}

function jsonLd(html) {
  const found = {};
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(m[1]); } catch { continue; }
    for (const node of [data, data?.["@graph"]].flat()) {
      if (!node || typeof node !== "object") continue;
      found.datePublished ??= node.datePublished;
      found.dateModified ??= node.dateModified;
      found.author ??= [node.author].flat()[0]?.name;
      found.publisher ??= node.publisher?.name;
    }
  }
  return found;
}

export function extractHtml(html) {
  const meta = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]), key = (a.property ?? a.name ?? a.itemprop)?.toLowerCase();
    if (key && a.content) meta[key] ??= a.content;
  }
  const ld = jsonLd(html);
  const pick = (...keys) => clean(String(keys.map((k) => meta[k]).find(Boolean) ?? ""));
  const canonical = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => a.rel?.toLowerCase() === "canonical")?.href ?? "";
  let body = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|template|svg|iframe|select)\b[\s\S]*?<\/\1\s*>/gi, " ");
  const main = [/<article\b[\s\S]*<\/article>/i, /<main\b[\s\S]*<\/main>/i].map((re) => re.exec(body)?.[0]).find((s) => s && strip(s).length > 500);
  body = (main ?? body).replace(/<(nav|footer|aside|form|button)\b[\s\S]*?<\/\1\s*>/gi, " ");
  const tables = htmlTables(body);
  const blocks = [];
  let section = "", n = 0;
  for (const part of body.replace(/<table\b[\s\S]*?<\/table>/gi, " ").split(/(?=<(?:h[1-6]|p|li|blockquote|pre|div|section|dt|dd|figcaption)\b)|<\/(?:h[1-6]|p|li|blockquote|pre|div|section|dt|dd|figcaption)>/i)) {
    const text = strip(part);
    if (/^\s*<h[1-6]\b/i.test(part)) { section = text.slice(0, 80); n = 0; continue; }
    if (text.length < 30) continue;
    blocks.push({ text, locator: `${section ? `§ ${section}` : "đầu trang"} ¶${++n}` });
  }
  return {
    title: pick("og:title", "citation_title", "dc.title") || strip(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "") || strip(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? ""),
    publisher: pick("og:site_name", "citation_publisher", "dc.publisher") || (ld.publisher ?? ""),
    author: pick("author", "citation_author", "article:author", "dc.creator") || (ld.author ?? ""),
    publishedAt: pick("article:published_time", "citation_publication_date", "datepublished", "dc.date", "date", "pubdate") || (ld.datePublished ?? "") || (attrs(/<time\b[^>]*datetime[^>]*>/i.exec(html)?.[0] ?? "").datetime ?? ""),
    updatedAt: pick("article:modified_time", "datemodified", "last-modified") || (ld.dateModified ?? ""),
    canonical, lang: attrs(/<html\b[^>]*>/i.exec(html)?.[0] ?? "").lang ?? "", blocks, tables,
  };
}

export function parseCsv(text) {
  const src = text.replace(/^\ufeff/, "");
  const first = src.slice(0, src.indexOf("\n") + 1 || src.length);
  const sep = [",", ";", "\t"].map((s) => [first.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c !== '"') cell += c; else if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

function jsonTables(data) {
  // World Bank API: [paging, [{ indicator, country, date, value }]].
  if (Array.isArray(data) && data.length === 2 && Array.isArray(data[1]) && data[1][0]?.indicator) {
    const rows = [...data[1]].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const byCountry = Map.groupBy(rows, (r) => r.country?.value ?? "");
    return [...byCountry].map(([country, list], i) => ({ id: `t${i + 1}`, caption: `${list[0].indicator.value} (${list[0].indicator.id}) – ${country}`, columns: ["date", "value"], rows: list.map((r) => [String(r.date), r.value === null ? "" : String(r.value)]), locator: `chỉ tiêu ${list[0].indicator.id}, ${country}` }));
  }
  const list = Array.isArray(data) ? data : Object.values(data ?? {}).find((v) => Array.isArray(v) && typeof v[0] === "object");
  if (!list?.length || typeof list[0] !== "object" || !list[0]) return [];
  const columns = Object.keys(list[0]).filter((k) => typeof list[0][k] !== "object" || list[0][k] === null);
  return [{ id: "t1", caption: "", columns, rows: list.slice(0, 2000).map((r) => columns.map((c) => (r?.[c] === null || r?.[c] === undefined ? "" : String(r[c])))), locator: `JSON, ${list.length} mục` }];
}

export const toolHome = (env = process.env) => env.NTL_TOOL_HOME ?? (process.platform === "win32" ? join(env.LOCALAPPDATA ?? join(os.homedir(), "AppData", "Local"), "ntl-studio") : join(os.homedir(), ".local", "share", "ntl-studio"));
export const PYPDF = "pypdf==7.4.2";
const venvPython = () => join(toolHome(), "pdf-venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const onPath = (name) => (process.env.PATH ?? process.env.Path ?? "").split(delimiter).filter(Boolean).map((d) => join(d, process.platform === "win32" ? `${name}.exe` : name)).find((f) => existsSync(f));
const exec = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { timeout: 60000, maxBuffer: 40e6, windowsHide: true, encoding: "utf8" }, (error, out) => (error ? no(error) : ok(out))));

/** Make the private Python environment with the pinned PDF library. Needs the network once. */
export async function setupPdf() {
  const uv = [join(toolHome(), process.platform === "win32" ? "uv.exe" : "uv"), onPath("uv")].find((f) => f && existsSync(f));
  if (!uv) throw new Error("Không thấy uv; không tạo được môi trường đọc PDF.");
  await exec(uv, ["venv", "--allow-existing", join(toolHome(), "pdf-venv")]);
  await exec(uv, ["pip", "install", "--python", venvPython(), PYPDF]);
  return venvPython();
}

const PYPDF_SCRIPT = "import sys,json\nfrom pypdf import PdfReader\nr=PdfReader(sys.argv[1])\nsys.stdout.write(json.dumps([p.extract_text(extraction_mode='layout') or '' for p in r.pages[:int(sys.argv[2])]]))";

/** Text of each page, from poppler's pdftotext when present, else pypdf in its own environment. */
export async function pdfPages(bytes, { maxPages = 200, tool = null } = {}) {
  const pdftotext = tool === "pypdf" ? null : onPath("pdftotext");
  if (!pdftotext && !existsSync(venvPython())) throw Object.assign(new Error(`Không có công cụ đọc PDF: cài poppler (pdftotext) hoặc chạy setupPdf() để cài ${PYPDF}.`), { code: "PDF_UNAVAILABLE" });
  const dir = mkdtempSync(join(os.tmpdir(), "ntl-pdf-"));
  try {
    const file = join(dir, "in.pdf");
    writeFileSync(file, bytes);
    if (pdftotext) return { tool: "pdftotext", pages: (await exec(pdftotext, ["-layout", "-enc", "UTF-8", "-l", String(maxPages), file, "-"])).split("\f").slice(0, -1) };
    return { tool: "pypdf", pages: JSON.parse(await exec(venvPython(), ["-I", "-X", "utf8", "-c", PYPDF_SCRIPT, file, String(maxPages)])) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Columns separated by runs of spaces, three lines or more: a candidate table. The layout is a
// guess, so numbers taken from it must be checked against the page.
function pageTables(text, page) {
  const tables = [];
  let run = [];
  const flush = () => {
    if (run.length >= 3) tables.push({ id: `p${page}t${tables.length + 1}`, caption: "", columns: run[0], rows: run.slice(1), locator: `trang ${page}, bảng ${tables.length + 1} (dò theo bố cục)` });
    run = [];
  };
  for (const line of text.split("\n")) {
    const cells = line.trim().split(/\s{2,}/);
    if (cells.length >= 2 && (!run.length || cells.length === run[0].length)) run.push(cells);
    else flush();
  }
  flush();
  return tables;
}

function decode(bytes, charset) {
  const declared = charset || /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 2048).toString("latin1"))?.[1] || "utf-8";
  try { return new TextDecoder(declared).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}

/**
 * The Document of the contract, plus `blocks` (passages with locators), `lang`, `updatedAt` and
 * `raw` (everything, hidden text included, for the injection scan).
 */
export async function extractDocument({ url, finalUrl = url, mime, bytes, charset = "", pdfTool = null }) {
  const host = new URL(finalUrl).hostname.replace(/^www\./, "");
  const base = { url, canonicalUrl: finalUrl, title: "", publisher: host, author: "", publishedAt: "", updatedAt: "", lang: "", mime, sizeBytes: bytes.length, tables: [], blocks: [], raw: "" };
  if (mime === "application/pdf") {
    const { pages, tool } = await pdfPages(bytes, { tool: pdfTool });
    base.blocks = pages.flatMap((text, i) => text.split(/\n\s*\n/).map(clean).filter((t) => t.length >= 30).map((t, j) => ({ text: t.replace(/\s+/g, " "), locator: `trang ${i + 1} ¶${j + 1}` })));
    base.tables = pages.flatMap((text, i) => pageTables(text, i + 1));
    base.raw = pages.join("\n");
    base.title = clean(pages[0]?.split("\n").find((l) => l.trim().length > 5) ?? "").slice(0, 200);
    Object.assign(base, { pages: pages.length, pdfTool: tool });
  } else if (mime === "text/html" || mime === "application/xhtml+xml") {
    const raw = decode(bytes, charset), doc = extractHtml(raw);
    let canonical = finalUrl;
    // A page may name its own canonical address only within its own site.
    try { const c = new URL(doc.canonical, finalUrl); if (doc.canonical && c.hostname.replace(/^www\./, "") === host) canonical = c.href; } catch { /* unreadable link */ }
    Object.assign(base, { title: doc.title, publisher: doc.publisher || host, author: doc.author, publishedAt: doc.publishedAt, updatedAt: doc.updatedAt, lang: doc.lang, tables: doc.tables, blocks: doc.blocks, canonicalUrl: canonical, raw: decodeEntities(raw) });
  } else if (mime === "text/csv" || (mime === "text/plain" && /\.csv(\?|$)/i.test(finalUrl))) {
    const raw = decode(bytes, charset), rows = parseCsv(raw);
    base.raw = raw;
    if (rows.length > 1) base.tables = [{ id: "t1", caption: "", columns: rows[0], rows: rows.slice(1), locator: `CSV, dòng 2–${rows.length}` }];
  } else if (/json$/.test(mime)) {
    const raw = decode(bytes, charset);
    base.raw = raw;
    base.tables = jsonTables(JSON.parse(raw));
  } else if (mime.startsWith("text/")) {
    const raw = decode(bytes, charset);
    base.raw = raw;
    base.blocks = raw.split(/\n\s*\n/).map(clean).filter((t) => t.length >= 30).map((t, i) => ({ text: t.replace(/\s+/g, " "), locator: `đoạn ${i + 1}` }));
  } else throw Object.assign(new Error(`Không đọc được kiểu ${mime}`), { code: "UNSUPPORTED_TYPE" });
  base.text = base.blocks.map((b) => b.text).join("\n\n") || base.tables.map((t) => [t.columns, ...t.rows].map((r) => r.join(" | ")).join("\n")).join("\n\n");
  base.title ||= decodeURIComponent(new URL(finalUrl).pathname.split("/").pop() || host);
  base.contentHash = sha256(base.text.replace(/\s+/g, " ").trim() || bytes);
  return base;
}
