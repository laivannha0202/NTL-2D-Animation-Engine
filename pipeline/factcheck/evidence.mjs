// What a source says, and checking a verbatim quote from a source in another language. Numbers,
// units, scale, period, direction and places are compared by code; whether the quote is about the
// same thing is left to a separate judge, whose "yes" can never outweigh one of these checks.
import { agrees, extractNumbers, extractSpoken, isUnit, nfc, parseUnit, tolerance } from "./numbers.mjs";
import { countriesIn } from "./countries.mjs";
import { evaluate } from "./calc.mjs";
import { DOWN, UP, includesPhrase, sentences } from "./text.mjs";

export const years = (text) => [...String(text ?? "").matchAll(/(?<!\d)(1[5-9]\d\d|20\d\d|2100)(?!\d)/g)].map((m) => Number(m[1]));
export const numbersIn = (text) => [...extractNumbers(text), ...extractSpoken(text).map((n) => ({ ...n, mantissa: n.value, scale: 1, kind: "number", approx: null }))];

/** The claim's figure as a comparable number: value with the scale of its unit, and the bare unit. */
export function figure(claim) {
  const { scale, unit } = parseUnit(claim.unit ?? "");
  const shown = extractNumbers(claim.statement).find((n) => Math.abs(n.mantissa - claim.value) < 1e-9 || Math.abs(n.value - claim.value * scale) < 1e-9);
  const decimals = String(claim.value).split(".")[1]?.length ?? 0;
  return { value: claim.value * scale, unit, step: shown?.step ?? 10 ** -decimals * scale, shown };
}
/** A rounded figure is fine when the claim says it is rounded ("khoảng", "hơn", "gần"). */
export const isFigure = (want, value, step = want.step) => Math.abs(value - want.value) <= tolerance(Math.min(want.step, step || want.step)) || (Boolean(want.shown?.approx) && agrees(want.shown, value));

const VIETNAMESE = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/iu;
const isForeign = (text) => {
  const list = nfc(text).match(/\p{L}{2,}/gu) ?? [];
  return list.length > 0 && list.filter((w) => VIETNAMESE.test(w)).length / list.length < 0.15;
};
/** English writes 1,250.5 where Vietnamese writes 1.250,5: rewritten so the same parser reads both. */
const viNumbers = (text) => text.replace(/\d{1,3}(,\d{3})+(\.\d+)?|\d+\.\d+/g, (n) => n.replace(/[.,]/g, (c) => (c === "," ? "." : ",")));
const canon = (text) => nfc(text).replaceAll("＠", "@").replace(/\s+/g, " ").trim();

export function corpus(source, evidence, datasets) {
  const raw = evidence.filter((e) => e.sourceId === source.sourceId).map((e) => e.text);
  if (source.shortEvidence) raw.push(source.shortEvidence);
  const own = datasets.filter((d) => d.sourceId === source.sourceId);
  const foreign = isForeign([source.title, ...raw, ...own.map((d) => d.title)].join("\n"));
  const passages = foreign ? raw.map(viNumbers) : raw;
  const context = [source.title, source.publisher, source.referencePeriod, ...passages,
    ...own.flatMap((d) => [d.title, d.period, ...d.rows.flatMap((r) => [r.label, r.period])])].filter(Boolean).join("\n");
  return { source, foreign, raw, passages, lines: passages.flatMap(sentences), datasets: own, context };
}

/** The evidence block holding the quote word for word (spacing and Unicode form aside), or null. */
export function findQuote(quote, text) {
  const want = canon(quote ?? "");
  // A word or a lone figure is not a passage.
  if (want.split(" ").length < 3) return null;
  return text.raw.find((block) => canon(block).includes(want)) ?? null;
}

const reversed = (claim, quote) => (UP.test(claim) && !DOWN.test(claim) && DOWN.test(quote) && !UP.test(quote))
  || (DOWN.test(claim) && !UP.test(claim) && UP.test(quote) && !DOWN.test(quote));

/** Countries the claim names have to be the ones the passage is about. */
function wrongPlace(claim, quoted, titles, block) {
  const need = countriesIn(`${claim.statement}\n${claim.location ?? ""}`);
  // The quote's own countries decide; a bare table row takes the table's heading.
  let have = countriesIn(quoted);
  if (!have.size) have = countriesIn(titles);
  if (!have.size) have = countriesIn(block);
  if ([...need].some((c) => !have.has(c))) return true;
  return Boolean(claim.location) && !countriesIn(claim.location).size && !includesPhrase(`${quoted}\n${titles}\n${block}`, claim.location);
}

/** Returns what the quoted passage does not carry: value, unit, period, location, statement, opposite. */
export function checkQuote(claim, text, quote, block) {
  const missing = new Set();
  const said = viNumbers(nfc(quote)), around = viNumbers(block);
  const titles = [text.source.title, ...text.datasets.map((d) => d.title)].join("\n");
  const quoted = numbersIn(said);
  // Table cells named by the quote (its value together with its row) carry the table's unit and scale.
  const rows = text.datasets.flatMap((d) => {
    const u = parseUnit(d.unit);
    // Agency population series carry no unit column.
    if (!u.unit && /population/iu.test(d.title)) u.unit = "người";
    return d.rows.filter((r) => Number.isFinite(r.value) && [r.label, r.period].some((k) => k && includesPhrase(said, k)) && quoted.some((n) => n.mantissa === r.value))
      .map((r) => ({ value: r.value * u.scale, unit: u.unit, mantissa: r.value, row: r, data: d, step: 0 }));
  });
  const hits = [...rows, ...quoted.filter((n) => n.kind === "number" && !rows.some((r) => r.mantissa === n.mantissa))];
  // English gives an age in "years".
  const unitFits = (unit, found) => !unit || found === unit || (!found && !isUnit(unit)) || (unit === "tuổi" && found === "năm");
  const claimYears = years(claim.period);
  let cited = rows;

  if (claim.value !== null && claim.value !== undefined) {
    const want = figure(claim);
    const same = hits.filter((h) => isFigure(want, h.value, h.step));
    if (!same.length) missing.add("value");
    else if (!same.some((h) => unitFits(want.unit, h.unit))) missing.add("unit");
    if (claimYears.length === 1 && same.some((h) => h.row)) cited = same.filter((h) => h.row);
    // "20 % in 2020 and 25 % in 2025": the year beside the figure is the figure's year.
    if (!cited.length) {
      const clauses = said.split(/[,;|]\s|\s(?:and|while|from|to|whereas|but|compared with)\s/iu);
      const beside = clauses.filter((c) => numbersIn(c).some((n) => n.kind === "number" && isFigure(want, n.value, n.step))).flatMap(years).filter((y) => y !== claim.value);
      if (beside.length && claimYears.length && !claimYears.some((y) => beside.includes(y))) missing.add("period");
    }
  }

  const have = new Set(cited.length ? cited.flatMap((h) => years(h.row.period || h.data.period)) : years(said).length ? years(said) : years(`${around}\n${titles}`));
  if (claimYears.some((y) => !have.has(y))) missing.add("period");

  for (const n of numbersIn(claim.statement).filter((n) => n.kind === "number")) {
    if (hits.some((h) => agrees(n, h.value) && unitFits(n.unit, h.unit))) continue;
    // A difference between two quoted figures; between two percentages it is in points.
    const derived = hits.some((a) => hits.some((b) => a.unit === b.unit && agrees(n, b.value - a.value) && unitFits(n.unit, a.unit === "%" ? "điểm phần trăm" : a.unit)));
    if (!derived) missing.add(hits.some((h) => agrees(n, h.value)) ? "unit" : "statement");
  }
  if (wrongPlace(claim, `${said}\n${rows.map((r) => r.row.label).join("\n")}`, titles, around)) missing.add("location");
  if (reversed(claim.statement, said)) missing.add("opposite");
  return [...missing];
}

/** The cells a calculation uses, written out for the judge, with the same place and period checks. */
export function checkCells(claim, text, refs) {
  const cells = refs.flatMap((ref) => text.datasets.filter((d) => d.datasetId === ref.datasetId).map((d) => ({ d, row: d.rows.find((r) => r.id === ref.rowId) })));
  if (!cells.length) return null;
  const quote = cells.map(({ d, row }) => `${d.title} | ${row.label ?? row.id} | ${row.period || d.period || ""} | ${row.value} ${d.unit}`).join("\n");
  const missing = [];
  const have = new Set(cells.flatMap(({ d, row }) => years(row.period || d.period)));
  if (years(claim.period).some((y) => !have.has(y))) missing.push("period");
  if (wrongPlace(claim, quote, text.source.title, "")) missing.push("location");
  return { quote, missing };
}

export function cellRefs(claim, datasets) {
  if (!claim.calculation) return [];
  try { return evaluate(claim.calculation, datasets).refs; } catch { return []; }
}

/** The claim/quote pairs a judge has to rule on: foreign passages that already pass every code check. */
export function judgementPairs(claims, { sources = [], evidence = [], datasets = [] }) {
  const texts = new Map(sources.map((s) => [s.sourceId, corpus(s, evidence, datasets)]));
  return claims.flatMap((claim) => {
    const refs = cellRefs(claim, datasets);
    const pairs = refs.length
      ? [...texts.values()].filter((t) => t.foreign).flatMap((t) => {
        const cells = checkCells(claim, t, refs);
        return cells && !cells.missing.length ? [{ text: t, quote: cells.quote }] : [];
      })
      : (claim.support ?? []).flatMap(({ sourceId, quote }) => {
        const text = texts.get(sourceId), block = text?.foreign ? findQuote(quote, text) : null;
        return block && !checkQuote(claim, text, quote, block).length ? [{ text, quote }] : [];
      });
    return pairs.map(({ text, quote }) => ({ claimId: claim.claimId, sourceId: text.source.sourceId, quote, context: { title: text.source.title, publisher: text.source.publisher } }));
  });
}

export const sameQuote = (a, b) => canon(a) === canon(b);
