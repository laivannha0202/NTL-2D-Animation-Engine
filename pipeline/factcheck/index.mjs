// Checks claims against what their sources actually say, the narration against the claims, and
// the graphics against the datasets. Passing means "linked to fitting evidence", never "true":
// no check here can promise that a source is right.
import { agrees, changeWording, extractNumbers, nfc, parseUnit, percentChange, percentagePoints, priceBasis, tolerance, difference, ratio } from "./numbers.mjs";
import { evaluate } from "./calc.mjs";
import { cellRefs, checkCells, checkQuote, corpus, figure, findQuote, isFigure, numbersIn, sameQuote, years } from "./evidence.mjs";
import { countriesIn } from "./countries.mjs";
import { CAUSAL, CORRELATION, DOWN, FORECAST, HEDGE, NEGATION, UP, hasName, includesPhrase, overlap, sentences, words } from "./text.mjs";

export { evaluate };

/** Years after the data period before a claim no longer describes the present. */
export const STALE_YEARS = { statistic: 3, calculation: 3, fact: 5, volatile: 1 };
const VOLATILE = /(?<![\p{L}])(tỷ giá|lãi suất|giá (vàng|xăng|dầu|cổ phiếu)|hiện nay|hiện tại)(?![\p{L}])/iu;
const SOCIAL = /facebook\.com|youtube\.com|youtu\.be|tiktok\.com|twitter\.com|\/\/(www\.)?x\.com|reddit\.com|forum|diendan/i;
const AGENCY = /thống kê|ngân hàng trung ương|ngân hàng nhà nước|(^|\s)bộ |tổng cục|cục |chính phủ|world bank|ngân hàng thế giới|\bimf\b|\boecd\b|\bwho\b|unesco|united nations|liên hợp quốc|\bnasa\b|statistics|census|central bank|bureau|ministry/i;

export const isOfficial = (s) => s.official === true || s.type === "official" || (s.official !== false && (AGENCY.test(s.publisher ?? "") || /\.gov(\.|\/|$)/i.test(s.canonicalUrl ?? "")));
const isLead = (s) => s.leadOnly === true || s.status === "LEAD_ONLY" || SOCIAL.test(s.canonicalUrl ?? "");

const problem = (code, severity, message, ref) => ({ code, severity, message, ref });
const sameUnit = (a, b) => !a || !b || a === b;

// ---------------------------------------------------------------- claims

// Reposts of one release are one origin, however many addresses carry them.
function originGroups(sources, texts) {
  const parent = new Map(sources.map((s) => [s.sourceId, s.sourceId]));
  const find = (id) => (parent.get(id) === id ? id : find(parent.get(id)));
  const shingles = (s) => {
    const w = words(texts.get(s.sourceId).passages.join(" "));
    return new Set(w.slice(4).map((_, i) => w.slice(i, i + 5).join(" ")));
  };
  const sets = new Map(sources.map((s) => [s.sourceId, shingles(s)]));
  for (const [i, a] of sources.entries()) {
    for (const b of sources.slice(i + 1)) {
      const x = sets.get(a.sourceId), y = sets.get(b.sourceId);
      const shared = x.size && y.size ? [...x].filter((s) => y.has(s)).length / Math.min(x.size, y.size) : 0;
      // Two pages of one publisher confirm nothing to each other either.
      if ((a.originFamily && a.originFamily === b.originFamily) || (a.contentHash && a.contentHash === b.contentHash) || (a.publisher && a.publisher === b.publisher)
        || (a.canonicalUrl && a.canonicalUrl === b.canonicalUrl) || shared >= 0.8) parent.set(find(a.sourceId), find(b.sourceId));
    }
  }
  return new Map(sources.map((s) => [s.sourceId, find(s.sourceId)]));
}

function support(claim, text) {
  const missing = new Set();
  const stated = numbersIn(claim.statement).filter((n) => n.kind === "number");
  if (claim.value !== null && claim.value !== undefined) {
    const want = figure(claim);
    const inText = text.passages.flatMap(numbersIn).filter((n) => n.kind === "number" && isFigure(want, n.value, n.step));
    const inData = text.datasets.flatMap((d) => {
      const u = parseUnit(d.unit);
      return d.rows.filter((r) => Number.isFinite(r.value) && isFigure(want, r.value * u.scale)).map(() => ({ unit: u.unit }));
    });
    const hits = [...inText, ...inData];
    if (!hits.length) missing.add("value");
    // A counted noun the parser does not know ("trường học") leaves the number bare; the noun must be there.
    else if (want.unit && !hits.some((n) => n.unit === want.unit || (!n.unit && includesPhrase(text.context, want.unit)))) missing.add("unit");
  } else {
    const best = text.lines.map((line) => ({ line, score: overlap(claim.statement, `${line}\n${claim.location ?? ""}`) })).sort((a, b) => b.score - a.score)[0];
    if (!best || best.score < 0.6) missing.add("topic");
    else if (NEGATION.test(best.line) !== NEGATION.test(claim.statement) || (UP.test(claim.statement) && DOWN.test(best.line) && !UP.test(best.line))
      || (DOWN.test(claim.statement) && UP.test(best.line) && !DOWN.test(best.line))) missing.add("opposite");
  }
  // Any further figure in the statement has to be in the source too.
  const known = [...text.passages.flatMap(numbersIn).map((n) => n.value), ...text.datasets.flatMap((d) => d.rows.map((r) => r.value * parseUnit(d.unit).scale))];
  const derived = known.flatMap((a) => known.map((b) => b - a));
  for (const n of stated) if (![...known, ...derived].some((v) => agrees(n, v))) missing.add("statement");
  const have = new Set(years(text.context));
  if (years(claim.period).some((y) => !have.has(y))) missing.add("period");
  if (claim.location && !includesPhrase(text.context, claim.location)) missing.add("location");
  const places = countriesIn(text.context);
  if ([...countriesIn(claim.statement)].some((c) => !places.has(c))) missing.add("location");
  if (claim.value !== null && claim.value !== undefined && overlap(claim.statement, `${text.context}\n${claim.location ?? ""}`) < 0.5) missing.add("topic");
  return [...missing];
}

/** Another figure for the same thing, place and period. */
function contradictions(claim, sources, texts) {
  if (claim.value === null || claim.value === undefined) return [];
  const want = figure(claim), period = years(claim.period);
  if (!period.length) return [];
  const last = String(Math.max(...period)), found = [];
  const differs = (value, step) => Math.abs(value - want.value) > tolerance(Math.max(want.step, step));
  for (const source of sources) {
    const text = texts.get(source.sourceId);
    const rows = text.datasets.flatMap((d) => {
      const u = parseUnit(d.unit);
      if (u.unit !== want.unit || (claim.location && !includesPhrase(`${d.title} ${source.title}`, claim.location))) return [];
      return d.rows.filter((r) => Number.isFinite(r.value) && years(r.period ?? d.period).join() === last
        && overlap(claim.statement.replace(claim.location || "\0", ""), `${d.title} ${r.label ?? ""}`) >= 0.75).map((r) => ({ value: r.value * u.scale, step: 0 }));
    });
    const stated = text.lines.flatMap((line) => {
      const numbers = numbersIn(line);
      if (!numbers.some((n) => n.kind === "year" && String(n.value) === last) || overlap(claim.statement, `${line}\n${claim.location ?? ""}`) < 0.75) return [];
      const same = numbers.filter((n) => n.kind === "number" && n.unit === want.unit);
      return same.length && same.every((n) => differs(n.value, n.step)) && numbers.filter((n) => n.kind === "year").length === 1 ? same : [];
    });
    const other = [...rows.filter((r) => differs(r.value, r.step)), ...stated][0];
    if (other) found.push({ source, value: other.value });
  }
  return found;
}

const forecastOnly = (claim, texts) => {
  if (claim.value === null || claim.value === undefined) return false;
  const want = figure(claim);
  const carrying = texts.flatMap((t) => t.lines).filter((line) => numbersIn(line).some((n) => Math.abs(n.value - want.value) <= tolerance(want.step)));
  // An estimate of a past period told as a round figure is hedged enough; a forecast never is.
  const rounded = /khoảng|xấp xỉ|gần|hơn/iu.test(claim.statement);
  return carrying.length > 0 && carrying.every((line) => HEDGE.test(line) && !(rounded && !FORECAST.test(line)));
};

/**
 * Sets status, reason, lastVerifiedAt, attribution and policy on each claim.
 * `central: true` marks a claim the video's argument stands on. `judgements` come from the
 * separate judge ([{ claimId, sourceId, quote, supports, reason }]): a "no" or "partly" takes a
 * source away, a "yes" stands in for the topic match of a foreign-language quote and nothing else.
 */
export function checkClaims({ claims, sources = [], evidence = [], datasets = [], judgements = [], now = new Date() }) {
  const today = new Date(now), year = today.getUTCFullYear(), problems = [];
  const texts = new Map(sources.map((s) => [s.sourceId, corpus(s, evidence, datasets)]));
  const origin = originGroups(sources, texts);
  const byId = new Map(sources.map((s) => [s.sourceId, s]));

  const out = claims.map(({ method: previous, ...claim }) => {
    const report = (code, severity, message) => problems.push(problem(code, severity, `${claim.claimId}: ${message}`, claim.claimId));
    const done = (status, reason, extra = {}) => {
      const policy = status === "UNVERIFIED" || status === "OUTDATED"
        ? claim.central ? "NEEDS_RESEARCH" : extra.narrow ? "narrow" : "drop"
        : "keep";
      if (policy === "NEEDS_RESEARCH") report("NEEDS_RESEARCH", "CRITICAL", `luận điểm chính chưa đủ bằng chứng (${reason})`);
      const by = extra.supporters ?? [];
      const attribution = [...new Set(by.map((s) => [s.publisher, years(s.publishedAt)[0]].filter(Boolean).join(", ")).filter(Boolean))].join("; ");
      return { ...claim, status, reason, lastVerifiedAt: today.toISOString(), attribution, policy, ...(extra.method ? { method: extra.method } : {}) };
    };

    const ids = new Set(claim.sourceIds);
    let computed = null;
    if (claim.calculation) {
      try {
        computed = evaluate(claim.calculation, datasets);
        for (const ref of computed.refs) ids.add(datasets.find((d) => d.datasetId === ref.datasetId).sourceId);
      } catch (error) {
        report("BAD_CALCULATION", "HIGH", error.message);
        return done("UNVERIFIED", "phép tính không kiểm được");
      }
      const step = 10 ** -(String(claim.value).split(".")[1]?.length ?? 0);
      if (claim.value === null || claim.value === undefined || Math.abs(computed.value - claim.value) > tolerance(step)) {
        report("WRONG_CALCULATION", "HIGH", `ghi ${claim.value}, tính lại được ${Math.round(computed.value * 1000) / 1000}`);
        return done("UNVERIFIED", "kết quả tính không khớp");
      }
    }
    for (const id of ids) if (!byId.has(id)) report("UNKNOWN_SOURCE", "HIGH", `nguồn ${id} không có trong hồ sơ`);
    const cited = [...ids].map((id) => byId.get(id)).filter(Boolean);
    if (!cited.length) { report("NO_EVIDENCE", "HIGH", "không có nguồn"); return done("UNVERIFIED", "không có nguồn"); }

    for (const { sourceId, quote } of claim.support ?? []) {
      const text = texts.get(sourceId);
      if (!text || !findQuote(quote, text)) report("QUOTE_NOT_FOUND", "HIGH", `trích dẫn không có trong nguồn ${sourceId}: "${String(quote).slice(0, 80)}"`);
    }
    const refs = cellRefs(claim, datasets);
    const verdict = (sourceId, quote) => judgements.find((j) => j.claimId === claim.claimId && j.sourceId === sourceId && sameQuote(j.quote, quote))?.supports;
    const judged = (sourceId, quote) => ({ yes: [], no: ["judged"], partly: ["judged"] })[verdict(sourceId, quote)] ?? ["judgement"];
    const check = (source) => {
      const text = texts.get(source.sourceId);
      const refused = judgements.some((j) => j.claimId === claim.claimId && j.sourceId === source.sourceId && j.supports !== "yes");
      if (computed) {
        // A computed figure was just rebuilt from cells, so those cells are its evidence.
        const cells = text.foreign ? checkCells(claim, text, refs) : null;
        const missing = cells ? (cells.missing.length ? cells.missing : judged(source.sourceId, cells.quote)) : refused ? ["judged"] : [];
        return { source, missing, method: cells ? "code+ai" : "code", lines: [] };
      }
      if (!text.foreign) return { source, missing: refused ? ["judged"] : support(claim, text), method: "code", lines: text.lines };
      // Another language: word overlap says nothing, so only a verified quote and the judge count.
      const tries = (claim.support ?? []).filter((q) => q.sourceId === source.sourceId).flatMap(({ quote }) => {
        const block = findQuote(quote, text);
        if (!block) return [];
        const code = checkQuote(claim, text, quote, block);
        return [{ source, missing: code.length ? code : judged(source.sourceId, quote), method: "code+ai", lines: [quote] }];
      });
      return tries.sort((a, b) => a.missing.length - b.missing.length || (a.missing[0] === "judgement") - (b.missing[0] === "judgement"))[0]
        ?? { source, missing: ["quote"], method: "code+ai", lines: [] };
    };
    const checked = cited.map(check);
    const fits = checked.filter((c) => !c.missing.length);
    const accepted = fits.filter((c) => !isLead(c.source));
    const supporters = accepted.map((c) => c.source);
    const method = accepted.some((c) => c.method === "code+ai") ? "code+ai" : "code";
    if (!supporters.length) {
      if (fits.length) { report("SOCIAL_ONLY", "HIGH", "chỉ có nguồn mạng xã hội/diễn đàn"); return done("UNVERIFIED", "chỉ có nguồn đầu mối"); }
      const missing = [...new Set(checked.flatMap((c) => c.missing))];
      const codes = { value: "WRONG_NUMBER", unit: "WRONG_UNIT", period: "WRONG_PERIOD", location: "WRONG_LOCATION", opposite: "OPPOSITE_OF_SOURCE", judged: "JUDGE_REJECTED", judgement: "NO_JUDGEMENT", quote: "NO_QUOTE" };
      const names = { value: "con số", unit: "đơn vị", period: "kỳ dữ liệu", location: "địa điểm", topic: "nội dung", statement: "số liệu trong phát biểu", opposite: "chiều của kết luận" };
      const notes = { judged: "judgeSupport không xác nhận trích dẫn đỡ được claim", judgement: "nguồn khác ngôn ngữ, chưa có phán quyết judgeSupport", quote: "nguồn khác ngôn ngữ mà claim không có trích dẫn nguyên văn hợp lệ" };
      const mismatched = missing.filter((m) => names[m]).map((m) => names[m]);
      const reason = [mismatched.length ? `nguồn không nêu/không khớp ${mismatched.join(", ")}` : "", ...missing.map((m) => notes[m])].filter(Boolean).join("; ");
      // The first entry of `codes` that applies names the problem.
      report(Object.entries(codes).find(([m]) => missing.includes(m))?.[1] ?? "NOT_SUPPORTED", "HIGH", reason);
      const conflict = contradictions(claim, sources, texts);
      if (conflict.length) report("CONTRADICTION", "HIGH", `nguồn ${conflict[0].source.sourceId} ghi ${conflict[0].value}`);
      return done("UNVERIFIED", reason, { narrow: mismatched.length > 0 && !missing.some((m) => ["value", "topic", "opposite", "judged"].includes(m)) });
    }

    const passages = accepted.map((c) => ({ lines: c.lines }));
    const causal = claim.type === "causal" || (claim.type !== "correlation" && CAUSAL.test(claim.statement));
    if (claim.type === "correlation" && CAUSAL.test(claim.statement)) {
      report("CORRELATION_AS_CAUSE", "HIGH", "tương quan được viết thành nhân quả");
      return done("UNVERIFIED", "tương quan không chứng minh nhân quả", { supporters, method, narrow: true });
    }
    // For a foreign quote the judge has already matched the subject; code still wants the causal words.
    const proves = (c) => c.lines.some((l) => CAUSAL.test(l) && !CORRELATION.test(l) && (c.method === "code+ai" || overlap(claim.statement, `${l}\n${claim.location ?? ""}`) >= 0.5));
    if (causal && !accepted.some(proves)) {
      report("CAUSATION_UNSUPPORTED", "HIGH", "không nguồn nào nêu quan hệ nguyên nhân này");
      return done("UNVERIFIED", "thiếu bằng chứng nhân quả", { supporters, method, narrow: true });
    }
    if ((claim.type === "forecast" || forecastOnly(claim, passages)) && !HEDGE.test(claim.statement)) {
      report("FORECAST_AS_FACT", "HIGH", "dự báo/ước tính được viết như sự thật");
      return done("UNVERIFIED", "dự báo viết như sự thật", { supporters, method, narrow: true });
    }

    const conflicts = contradictions(claim, sources.filter((s) => !isLead(s)), texts);
    if (conflicts.length) {
      const date = (s) => Date.parse(s.publishedAt) || 0;
      const newest = Math.max(...supporters.map(date));
      const newer = conflicts.filter((c) => date(c.source) > newest);
      if (newer.length) {
        report("REVISED_BY_NEWER", "HIGH", `nguồn mới hơn ${newer[0].source.sourceId} ghi ${newer[0].value}`);
        return done("OUTDATED", "đã có số liệu mới hơn khác giá trị này", { supporters, method });
      }
      report("CONTRADICTION", "MEDIUM", `nguồn ${conflicts[0].source.sourceId} ghi ${conflicts[0].value}; phải nêu cả hai`);
      return done("DISPUTED", "các nguồn đưa số khác nhau", { supporters, method });
    }

    const volatile = VOLATILE.test(claim.statement);
    const limit = volatile ? STALE_YEARS.volatile : STALE_YEARS[claim.type];
    const period = years(claim.period);
    if (claim.type === "statistic" && !period.length) {
      report("MISSING_PERIOD", "HIGH", "số liệu thiếu kỳ dữ liệu");
      return done("UNVERIFIED", "thiếu kỳ dữ liệu", { supporters, method });
    }
    const overdue = claim.type === "forecast" ? period.length && Math.max(...period) < year : limit && period.length && year - Math.max(...period) > limit;
    if (overdue && !claim.historical) {
      report("STALE", "HIGH", `dữ liệu kỳ ${claim.period} đã cũ so với ${year}`);
      return done("OUTDATED", `kỳ dữ liệu ${claim.period} đã cũ`, { supporters, method, narrow: true });
    }

    const families = new Set(supporters.map((s) => origin.get(s.sourceId)));
    if (families.size >= 2) return done("SUPPORTED", `${families.size} nguồn gốc độc lập`, { supporters, method });
    const official = supporters.find(isOfficial);
    if (official) return done("ATTRIBUTED", `một nguồn chính thức: ${official.publisher}`, { supporters, method });
    if (claim.central || ["statistic", "calculation", "causal"].includes(claim.type)) {
      report("SINGLE_SOURCE", "HIGH", "chỉ một nguồn gốc không chính thức, cần đối chiếu");
      return done("UNVERIFIED", "chỉ một nguồn gốc", { supporters, method });
    }
    return done("ATTRIBUTED", `một nguồn: ${supporters[0].publisher}`, { supporters, method });
  });
  return { claims: out, problems };
}

// ---------------------------------------------------------------- narration

/** Figures a sentence may state, taken from the claims it links. */
function candidates(claims, datasets) {
  const list = [], periods = new Set();
  for (const claim of claims) {
    const { unit } = parseUnit(claim.unit ?? "");
    if (claim.value !== null && claim.value !== undefined) list.push({ ...figure(claim), claim });
    for (const n of numbersIn(`${claim.statement}\n${claim.quote ?? ""}`)) {
      if (n.kind === "number") list.push({ value: n.value, unit: n.unit || unit, claim });
      if (n.kind === "year") periods.add(n.value);
    }
    for (const y of years(claim.period)) periods.add(y);
    if (!claim.calculation) continue;
    try {
      for (const ref of evaluate(claim.calculation, datasets).refs) {
        const data = datasets.find((d) => d.datasetId === ref.datasetId);
        const row = data.rows.find((r) => r.id === ref.rowId), u = parseUnit(data.unit);
        list.push({ value: row.value * u.scale, unit: u.unit, claim });
        for (const y of years(row.period ?? data.period)) periods.add(y);
      }
    } catch { /* checkClaims reports the faulty calculation */ }
  }
  return { list, periods };
}

const CHANGE_LEAD = /(?<![\p{L}])(tăng|giảm|gấp|thêm|bớt|chênh|cao hơn|thấp hơn|nhiều hơn|ít hơn)(\s+(thêm|bớt|tương đối|được|khoảng|gần|hơn|tới))*\s*$/iu;

function checkNumber(n, sentence, list, claims) {
  const lead = sentence.slice(Math.max(0, n.from - 40), n.from);
  const change = lead.match(CHANGE_LEAD);
  const direct = list.filter((c) => agrees(n, c.value));
  if (!change) {
    if (direct.some((c) => sameUnit(n.unit, c.unit))) return null;
    if (direct.length) {
      const points = [n.unit, direct[0].unit].every((u) => u === "%" || u === "điểm phần trăm");
      return points ? ["PERCENT_VS_POINT", `"${n.raw}" nhầm giữa phần trăm và điểm phần trăm`] : ["WRONG_UNIT", `"${n.raw}" sai đơn vị (nguồn: ${direct[0].unit})`];
    }
    return ["WRONG_NUMBER", `"${n.raw}" không có trong claim đã liên kết`];
  }
  // A change: either a claim words this very change, or it follows from two of its figures.
  const falling = /giảm|bớt|thấp|ít/iu.test(change[1]);
  const said = claims.some((c) => numbersIn(c.statement).some((m) => m.unit === n.unit && agrees(n, m.value)
    && CHANGE_LEAD.test(c.statement.slice(0, m.from)) && DOWN.test(c.statement) === falling));
  if (said || direct.some((c) => c.claim.calculation && c.unit === n.unit && sameUnit(n.unit, c.unit) && /^(pct|pp|diff|cagr)\(/.test(c.claim.calculation))) return null;
  const pairs = list.flatMap((a, i) => list.slice(i + 1).filter((b) => b.unit === a.unit && b.value !== a.value).map((b) => [a, b]));
  const signed = { ...n, value: falling && change[1].toLowerCase() !== "thêm" ? -Math.abs(n.value) : n.value };
  for (const [a, b] of pairs) {
    const percent = a.unit === "%";
    const results = [[percent ? "điểm phần trăm" : a.unit, percent ? percentagePoints(a.value, b.value) : difference(a.value, b.value)], ["%", percentChange(a.value, b.value)]];
    if (change[1].toLowerCase() === "gấp") results.push(["lần", ratio(b.value, a.value)]);
    if (results.some(([unit, value]) => value !== null && (!n.unit || n.unit === unit) && agrees(n.unit === "lần" ? n : signed, value))) return null;
    if (percent && results.some(([, value]) => value !== null && agrees(signed, value))) {
      return ["PERCENT_VS_POINT", `"${change[1]} ${n.raw}" nhầm phần trăm với điểm phần trăm (${percentagePoints(a.value, b.value)} điểm = ${Math.round(percentChange(a.value, b.value) * 10) / 10}%)`];
    }
  }
  if (!pairs.length && direct.some((c) => sameUnit(n.unit, c.unit))) return null;
  return ["WRONG_NUMBER", `"${change[1]} ${n.raw}" không tính ra được từ claim đã liên kết`];
}

/** Numbers, units, years, places and wording of each line against the claims it links. */
export function checkLines({ lines, claims, datasets = [] }) {
  const byId = new Map(claims.map((c) => [c.claimId, c])), problems = [];
  const places = [...new Set(claims.map((c) => c.location).filter(Boolean))];
  const attributed = new Set();
  for (const line of lines) {
    if (/theo |công bố|cho biết|dự báo của|số liệu của/iu.test(nfc(line.displayText))) for (const id of line.claimIds ?? []) attributed.add(id);
  }
  for (const line of lines) {
    const text = nfc(line.displayText);
    const report = (code, severity, message) => problems.push(problem(code, severity, `${line.lineId}: ${message}`, line.lineId));
    const numbers = numbersIn(text).filter((n) => n.kind !== "ordinal");
    const question = /\?\s*$/.test(text);
    const linked = [];
    for (const id of line.claimIds ?? []) {
      const claim = byId.get(id);
      if (claim) linked.push(claim);
      else report("UNKNOWN_CLAIM", "HIGH", `claim ${id} không tồn tại`);
    }
    if (!linked.length) {
      if (numbers.length || (!question && (hasName(text) || CAUSAL.test(text)))) report("UNSUPPORTED_SENTENCE", "HIGH", "câu có số/tên/nhân quả nhưng không gắn claim");
      continue;
    }
    for (const claim of linked) {
      if (!claim.status) report("UNCHECKED_CLAIM", "HIGH", `${claim.claimId} chưa được kiểm chứng`);
      else if (claim.status === "UNVERIFIED") report("UNVERIFIED_CLAIM", "HIGH", `${claim.claimId} chưa đủ bằng chứng`);
      else if (claim.status === "OUTDATED" && !years(text).some((y) => years(claim.period).includes(y))) report("OUTDATED_WITHOUT_PERIOD", "HIGH", `${claim.claimId} là số liệu cũ, câu phải nêu rõ thời điểm`);
      else if (claim.status === "DISPUTED" && !/tranh cãi|khác nhau|ý kiến khác|nguồn khác|chưa thống nhất|trong khi|theo /iu.test(text)) report("DISPUTE_HIDDEN", "HIGH", `${claim.claimId} đang có số liệu trái ngược, câu phải nói rõ`);
      else if (claim.status === "ATTRIBUTED" && ["statistic", "forecast", "quote"].includes(claim.type) && !attributed.has(claim.claimId)) report("ATTRIBUTION_MISSING", "MEDIUM", `${claim.claimId} chỉ có một nguồn, lời kể nên nêu "theo ..."`);
    }
    if (question && !numbers.length) continue;

    const { list, periods } = candidates(linked, datasets);
    for (const n of numbers) {
      if (n.kind === "year") {
        if (!periods.has(n.value)) report("WRONG_YEAR", "HIGH", `năm ${n.value} không có trong claim`);
        continue;
      }
      const fault = checkNumber(n, text, list, linked);
      if (fault) report(fault[0], "HIGH", fault[1]);
    }
    const statements = linked.map((c) => c.statement).join("\n");
    if (UP.test(text) && !DOWN.test(text) && DOWN.test(statements) && !UP.test(statements)) report("WRONG_DIRECTION", "HIGH", "lời nói tăng, claim nói giảm");
    if (DOWN.test(text) && !UP.test(text) && UP.test(statements) && !DOWN.test(statements)) report("WRONG_DIRECTION", "HIGH", "lời nói giảm, claim nói tăng");
    const own = linked.map((c) => c.location).filter(Boolean);
    const foreign = places.find((p) => includesPhrase(text, p) && !own.includes(p) && !includesPhrase(statements, p));
    if (foreign && own.length && !own.some((p) => includesPhrase(text, p))) report("WRONG_LOCATION", "HIGH", `"${foreign}" không phải địa điểm của claim`);
    if (linked.some((c) => c.type === "forecast") && !HEDGE.test(text) && !(FORECAST.test(text) && !/sẽ/iu.test(text))) report("FORECAST_AS_FACT", "HIGH", "dự báo phải nói là dự báo");
    if (!question && CAUSAL.test(text) && !linked.some((c) => c.type === "causal" || (c.type !== "correlation" && CAUSAL.test(c.statement)))) report("CAUSAL_UNSUPPORTED", "HIGH", "lời nêu nguyên nhân mà claim không chứng minh");
    const basis = priceBasis(text), claimBasis = linked.map((c) => priceBasis(c.statement)).find(Boolean);
    if (basis && claimBasis && basis !== claimBasis) report("PRICE_BASIS", "HIGH", "lẫn giá danh nghĩa với giá đã điều chỉnh lạm phát");
    if (/hiện nay|hiện tại|bây giờ/iu.test(text) && !years(text).length) {
      const latest = Math.max(...periods);
      if (linked.some((c) => c.status === "OUTDATED") || !Number.isFinite(latest)) report("PRESENT_WITHOUT_PERIOD", "HIGH", "nói về hiện tại mà dữ liệu không rõ thời điểm");
    }
    // A change of a percentage worded from the dataset rather than from the claim.
    const shares = list.filter((c) => c.unit === "%" && c.claim.value !== null);
    if (shares.length === 2) for (const fault of changeWording(text, shares[0].value, shares[1].value)) if (!problems.some((p) => p.ref === line.lineId && p.code === fault.code)) report(fault.code, "HIGH", `"${fault.raw}" diễn đạt sai mức thay đổi`);
  }
  return problems;
}

// ---------------------------------------------------------------- graphics

const CHARTS = { barChart: "series", hbarChart: "series", rankingChart: "series", pieChart: "slices", donutChart: "slices" };

/** The figures one layer draws, each with the names it goes by. */
function drawn(layer) {
  const p = layer.props ?? {};
  const item = (i, key = "value") => ({ names: [i.id, i.label], value: i[key], unit: i.unit ?? p.unit });
  if (CHARTS[layer.component]) return p[CHARTS[layer.component]].map((i) => item(i));
  if (["lineChart", "areaChart", "stackedChart"].includes(layer.component)) {
    return p.series.flatMap((s) => s.values.map((value, i) => ({ names: [p.x[i]], series: [s.id, s.label], value, unit: p.unit })));
  }
  if (["comparison", "beforeAfter"].includes(layer.component)) return [item(p.left), item(p.right)];
  if (layer.component === "dataCard") return p.rows.filter((r) => typeof r.value === "number").map((r) => item(r));
  if (layer.component === "statistic") return [{ names: [], value: p.value, unit: p.unit }, ...(p.from === undefined ? [] : [{ names: [], value: p.from, unit: p.unit, from: true }])];
  if (layer.component === "progress") return [{ names: [], value: p.value, unit: p.unit }];
  return [];
}

const TEXT_PROPS = ["text", "kicker", "label", "title", "subtitle", "axisTitle"];

/** Every number a shot shows must come from a dataset cell, a claim or a calculation over cells. */
export function checkShots({ shots, claims = [], datasets = [] }) {
  const problems = [];
  const cells = datasets.flatMap((d) => d.rows.map((r) => ({ data: d, row: r, unit: parseUnit(d.unit).unit, value: r.value })));
  const extra = claims.filter((c) => c.value !== null && c.value !== undefined && !["UNVERIFIED"].includes(c.status)).map((c) => ({ unit: parseUnit(c.unit ?? "").unit, value: c.value }));
  const said = candidates(claims, datasets);
  for (const d of datasets) for (const r of d.rows) { said.list.push({ value: r.value * parseUnit(d.unit).scale, unit: parseUnit(d.unit).unit }); for (const y of years(r.period ?? d.period)) said.periods.add(y); }

  for (const shot of shots) {
    const ref = shot.shotId ?? shot.id;
    const report = (code, message) => problems.push(problem(code, "HIGH", `${ref}: ${message}`, ref));
    for (const layer of [...(shot.layers ?? []), ...(shot.fallback?.layers ?? [])]) {
      for (const mark of drawn(layer)) {
        const unit = parseUnit(mark.unit ?? "").unit;
        const names = mark.names.filter(Boolean).map((n) => String(n).toLowerCase());
        const series = mark.series?.filter(Boolean).map((n) => String(n).toLowerCase());
        const named = cells.filter(({ data, row }) => [row.id, row.label, row.period].some((n) => n && names.includes(String(n).toLowerCase()))
          && (!series || layer.props.series.length === 1 || series.some((s) => s === data.datasetId.toLowerCase() || includesPhrase(data.title, s))));
        const inUnit = named.filter((c) => c.unit === unit);
        if (mark.value === null) {
          if (inUnit.length && inUnit.every((c) => Number.isFinite(c.value))) report("HIDDEN_DATA", `${layer.id}: bỏ trống "${names[0]}" dù dữ liệu có ${inUnit[0].value}`);
          continue;
        }
        if (inUnit.length) {
          if (!inUnit.some((c) => Number.isFinite(c.value))) report("NOT_IN_DATA", `${layer.id}: "${names[0]}" không có số trong dữ liệu mà vẫn vẽ ${mark.value}`);
          else if (!inUnit.some((c) => Math.abs(c.value - mark.value) < 1e-9)) report("WRONG_NUMBER", `${layer.id}: "${names[0]}" vẽ ${mark.value}, dữ liệu ghi ${inUnit[0].value}`);
          continue;
        }
        if (named.length) { report("WRONG_UNIT", `${layer.id}: đơn vị "${mark.unit}" khác dữ liệu "${named[0].data.unit}"`); continue; }
        const same = [...cells, ...extra].filter((c) => Number.isFinite(c.value) && Math.abs(c.value - mark.value) < 1e-9);
        if (!same.length) report("NOT_IN_DATA", `${layer.id}: ${mark.value} không có trong dữ liệu`);
        else if (!same.some((c) => c.unit === unit)) report("WRONG_UNIT", `${layer.id}: ${mark.value} có đơn vị "${same[0].unit}", đồ họa ghi "${mark.unit}"`);
      }
      if (["pieChart", "donutChart"].includes(layer.component) && layer.props.unit === "%") {
        const total = layer.props.slices.reduce((a, s) => a + s.value, 0);
        if (Math.abs(total - 100) > 0.5 * layer.props.slices.length) report("COMPONENT_TOTAL", `${layer.id}: tổng các phần là ${total}%, không phải 100%`);
      }
      const texts = [...TEXT_PROPS.map((k) => layer.props?.[k]), ...(layer.props?.items ?? []).map((i) => i.text), ...(layer.props?.nodes ?? []).map((n) => n.label),
        ...(layer.props?.events ?? []).flatMap((e) => [e.date, e.label])].filter((t) => typeof t === "string");
      for (const text of texts) {
        for (const n of extractNumbers(text)) {
          const ok = n.kind === "ordinal" || (n.kind === "year" ? said.periods.has(n.value) : said.list.some((c) => agrees(n, c.value) && sameUnit(n.unit, c.unit)));
          if (!ok) report("NOT_IN_DATA", `${layer.id}: "${n.raw}" trong chữ không có trong dữ liệu`);
        }
      }
    }
  }
  return problems;
}
