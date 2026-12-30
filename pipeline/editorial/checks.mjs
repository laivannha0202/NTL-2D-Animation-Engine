// What code can tell about a script without a model: repetition, copying, speakability, shape,
// length, and whether what is shown and what is said carry the same numbers.
import { agrees, extractNumbers, extractSpoken, nfc } from "../factcheck/numbers.mjs";
import { content, words } from "../factcheck/text.mjs";

export const PARTS = ["HOOK", "CONTEXT", "MAIN QUESTION", "BACKGROUND", "EXPLANATION", "EVIDENCE", "COUNTERPOINT", "CONSEQUENCES", "CONCLUSION"];
export const LIMITS = { sentenceSyllables: 35, repeatSimilarity: 0.5, copiedWords: 12, jargonShare: 0.2, syllablesPerSecond: 4 };
const TERMS = /(?<![\p{L}])(gdp|gnp|cpi|fdi|cagr|thanh khoản|đòn bẩy|phái sinh|thâm hụt|thặng dư|chính sách tiền tệ|tài khóa|lợi suất|vĩ mô|vi mô|hạ tầng số|chuỗi giá trị)(?![\p{L}])/giu;
const ACRONYMS = /(?<![\p{L}])[A-ZĐ]{3,}(?![\p{L}])/gu;

const problem = (code, severity, message, ref) => ({ code, severity, message, ref });

/** Vietnamese is read a syllable per word; a figure takes about as many syllables as it has digits, doubled. */
export const syllables = (text) => (nfc(text).match(/[\p{L}]+|\d/gu) ?? []).reduce((n, t) => n + (/\d/.test(t) ? 1.7 : 1), 0) + (text.match(/%/g)?.length ?? 0) * 2;

export function estimateSeconds(lines, syllablesPerSecond = LIMITS.syllablesPerSecond) {
  return lines.reduce((s, l) => s + syllables(l.spokenText || l.displayText) / syllablesPerSecond + (l.pauseBefore ?? 0) + (l.pauseAfter ?? 0), 0);
}

const grams = (text) => {
  const w = content(text);
  return new Set(w.length < 3 ? w : w.slice(2).map((_, i) => w.slice(i, i + 3).join(" ")));
};

/** Longest run of words both texts share. */
export function commonRun(a, b) {
  const x = words(a), y = words(b);
  let best = 0, row = new Array(y.length + 1).fill(0);
  for (const word of x) {
    for (let j = y.length; j > 0; j--) {
      row[j] = word === y[j - 1] ? row[j - 1] + 1 : 0;
      if (row[j] > best) best = row[j];
    }
  }
  return best;
}

/** Spoken text must carry the numbers the screen shows, and add none. */
export function spokenMismatch(line) {
  if (!line.spokenText) return null;
  const shown = [...extractNumbers(line.displayText), ...extractSpoken(line.displayText)];
  const heard = [...extractSpoken(line.spokenText, { loose: true }), ...extractNumbers(line.spokenText)];
  const match = (a, b) => Math.abs(a.value - b.value) < 1e-9 || agrees({ ...a, approx: null }, b.value);
  const missing = shown.find((n) => !heard.some((m) => match(n, m)));
  if (missing) return `lời đọc thiếu hoặc khác số "${missing.raw}"`;
  const added = [...extractSpoken(line.spokenText), ...extractNumbers(line.spokenText)].find((n) => !shown.some((m) => match(n, m)) && !words(line.displayText).join(" ").includes(n.raw));
  return added ? `lời đọc có số "${added.raw}" không hiện trên chữ` : null;
}

// Words a finished phrase does not end on. Deliberately its own list, not the director's rules.
const DANGLING = /(?<![\p{L}])(và|hoặc|hay là|của|tức|tức là|là|với|để|do|vì|nên|nhưng|mà|thì|rằng|ở|tại|từ|đến|tới|cho|trong|khoảng|gần|theo|bằng|sẽ|đã|đang|bị|các|những|gồm|đạt|chiếm|dùng|nhằm|(?:là|sẽ|đã|tiếp tục|tương đối|mức|chỉ) (?:tăng|giảm)|nghìn|triệu|tỷ|tỷ lệ|điểm|điểm phần)$/iu;
// After a cut, the sentence has to go on with one of these.
const CLAUSE_GOES_ON = /^\s*(?:$|[.,;:!?…—–→)]|(?:và|hoặc|nhưng|mà|vì|nên|khi|còn|rồi|để|trong khi|tức|sau đó|đồng thời|tiếp theo|cuối cùng|dẫn đến|dẫn tới|khiến|làm cho|gây ra|đã dẫn)(?![\p{L}]))/iu;

function screenTexts(layer) {
  const p = layer.props ?? {};
  return [p.text, p.kicker, p.title, p.subtitle, layer.component === "statistic" ? p.label : null,
    // Chart series and bars are named by the data; only a line chart's legend is a phrase of ours.
    ...[p.items, p.nodes, p.edges, p.layers, p.events, layer.component === "lineChart" ? p.series : null].flatMap((list) => (list ?? []).map((i) => i.text ?? i.label))]
    .filter((t) => typeof t === "string" && t.trim());
}

/**
 * Text on screen that reads as cut off or leaves a figure without its unit. Takes storyboard or
 * compiled shots; with the narration `lines`, also text lifted from a sentence and cut mid-clause.
 */
export function checkScreenText(shots, { lines = [] } = {}) {
  const spoken = lines.map((l) => nfc(l.displayText));
  const bare = (t) => nfc(t).trim().replace(/[.!?…]+$/u, "");
  return shots.flatMap((shot) => [...(shot.layers ?? []), ...(shot.fallback?.layers ?? [])].flatMap((layer) => screenTexts(layer).flatMap((raw) => {
    const ref = shot.shotId ?? shot.id, text = bare(raw);
    const report = (code, why) => [problem(code, "HIGH", `${ref}: chữ trên hình ${why}: "${raw}"`, ref)];
    if (spoken.some((s) => bare(s) === text)) return [];
    if (/(…|\.\.\.)\s*$/u.test(raw) || (text.match(/\(/g)?.length ?? 0) !== (text.match(/\)/g)?.length ?? 0)) return report("CUT_TEXT", "bị cắt");
    if (DANGLING.test(text)) return report("DANGLING_TEXT", "bỏ lửng cuối câu");
    const last = extractNumbers(text).at(-1);
    if (last && last.to === text.length && last.kind === "number" && !last.unit && /\s(tăng|giảm|thêm|bớt|gấp)\s+\S+$/iu.test(text)) return report("DANGLING_TEXT", "có số thiếu đơn vị");
    // One word is a name or a date, not a phrase cut short.
    const cut = /\s/u.test(text) && spoken.some((s) => {
      const at = s.indexOf(text);
      return at >= 0 && !CLAUSE_GOES_ON.test(s.slice(at + text.length));
    });
    return cut ? report("CUT_TEXT", "cắt giữa mệnh đề") : [];
  })));
}

export function checkScript(narration, facts = {}, { outline, syllablesPerSecond = LIMITS.syllablesPerSecond, targetSeconds } = {}) {
  const problems = [], lines = narration.lines;
  const evidence = [...(facts.evidence ?? []).map((e) => e.text), ...(facts.sources ?? []).map((s) => s.shortEvidence).filter(Boolean)];
  const sets = lines.map((l) => grams(l.displayText));
  lines.forEach((line, i) => {
    const report = (code, severity, message) => problems.push(problem(code, severity, `${line.lineId}: ${message}`, line.lineId));
    const twin = sets.slice(0, i).findIndex((other) => {
      const shared = [...sets[i]].filter((g) => other.has(g)).length;
      return sets[i].size && shared / (sets[i].size + other.size - shared) >= LIMITS.repeatSimilarity;
    });
    if (twin >= 0) report("REPEATED_IDEA", "MEDIUM", `lặp ý của ${lines[twin].lineId}`);
    const copied = Math.max(0, ...evidence.map((text) => commonRun(line.displayText, text)));
    if (copied >= LIMITS.copiedWords) report("COPIED_PASSAGE", "HIGH", `chép ${copied} từ liền nhau từ nguồn`);
    for (const sentence of nfc(line.spokenText || line.displayText).split(/(?<=[.!?…])\s+/u)) {
      const n = Math.round(syllables(sentence));
      if (n > LIMITS.sentenceSyllables) report("SENTENCE_TOO_LONG", "MEDIUM", `câu ${n} âm tiết, đọc khó (tối đa ${LIMITS.sentenceSyllables})`);
    }
    const jargon = [...new Set([...(line.displayText.match(TERMS) ?? []), ...(line.displayText.match(ACRONYMS) ?? [])].map((t) => t.toUpperCase()))];
    if (jargon.length >= 2 && words(jargon.join(" ")).length / words(line.displayText).length > LIMITS.jargonShare) report("JARGON_DENSE", "LOW", `dày thuật ngữ: ${jargon.join(", ")}`);
    const mismatch = spokenMismatch(line);
    if (mismatch) report("SPOKEN_MISMATCH", "HIGH", mismatch);
  });
  if (outline) {
    // Parts may be left out; those kept stay in order.
    const order = outline.chapters.map((c) => PARTS.indexOf(c.part));
    if (order.some((v, i) => i && v < order[i - 1])) problems.push(problem("STRUCTURE_ORDER", "LOW", "các phần không theo trình tự dẫn dắt", "outline"));
    if (outline.chapters.length >= 3 && !outline.chapters.some((c) => c.part === "CONCLUSION")) problems.push(problem("NO_CONCLUSION", "MEDIUM", "thiếu phần trả lời câu hỏi mở đầu", "outline"));
    for (const chapter of outline.chapters) if (!lines.some((l) => l.chapterId === chapter.chapterId)) problems.push(problem("EMPTY_CHAPTER", "MEDIUM", `${chapter.chapterId} không có lời`, chapter.chapterId));
  }
  if (targetSeconds) {
    const estimate = estimateSeconds(lines, syllablesPerSecond);
    if (estimate < targetSeconds[0] || estimate > targetSeconds[1]) problems.push(problem("DURATION", "LOW", `ước tính ${Math.round(estimate)} giây, mục tiêu ${targetSeconds.join("–")}`, "narration"));
  }
  return problems;
}
