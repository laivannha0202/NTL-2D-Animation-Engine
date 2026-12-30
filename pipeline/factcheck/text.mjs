// Vietnamese word handling shared by the fact checker and the editorial checks.
import { nfc } from "./numbers.mjs";

export const words = (text) => nfc(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const STOP = new Set(("và của là có ở trong cho với được các những một đã đang sẽ này đó khi tại từ đến theo về ra vào thì mà như khoảng hơn gần năm " +
  "đạt mức lên xuống còn cũng rằng bị do vì nên lại rất đây ấy the of in a an and to for is was are were").split(" "));
/** Words that carry the subject; numbers are compared separately. */
export const content = (text) => words(text).filter((w) => !STOP.has(w) && !/^\d+$/.test(w));
/** Share of `of`'s subject words that `within` also has. */
export function overlap(of, within) {
  const a = new Set(content(of)), b = new Set(content(within));
  return a.size ? [...a].filter((w) => b.has(w)).length / a.size : 1;
}
export const sentences = (text) => nfc(text).split(/(?<=[.!?…])\s+|\n+/u).map((s) => s.trim()).filter(Boolean);

const word = (pattern) => new RegExp(`(?<![\\p{L}])(?:${pattern})(?![\\p{L}])`, "iu");
export const CAUSAL = word("vì|bởi|nhờ|khiến|gây ra|gây nên|dẫn đến|dẫn tới|làm cho|làm tăng|làm giảm|nguyên nhân|giúp|do đó|do vậy|là do|do (?!.* công bố)|because|causes?|caused|lead(?:s|ing)? to|led to|due to|driven by|result(?:s|ed)? (?:in|from)|thanks to|contribut\\w+ to");
export const CORRELATION = word("tương quan|đi kèm|đi cùng|liên quan|gắn với|correlat\\w*|associated");
export const HEDGE = word("dự báo|dự kiến|dự đoán|ước tính|ước đạt|kỳ vọng|có thể|khả năng|kế hoạch|mục tiêu|forecast\\w*|projected|projections?|projects that|expected|expects|estimated|estimates|will|may (?:be|reach|rise|fall|grow|have)|could");
export const FORECAST = word("dự báo|dự kiến|dự đoán|kỳ vọng|kế hoạch|mục tiêu|sẽ|forecast\\w*|projected|expected|will");
export const UP = word("tăng|cao hơn|nhiều hơn|increas\\w*|rose|ris(?:e|es|en|ing)|grew|grow(?:s|n|ing)?|climb\\w*|surg\\w*|higher|up (?:from|by|to)|went up");
export const DOWN = word("giảm|thấp hơn|ít hơn|sụt|decreas\\w*|fell|fall(?:s|en|ing)?|declin\\w*|drop(?:s|ped|ping)?|shr[au]nk|shrink\\w*|lower|down (?:from|by|to)|went down");
export const NEGATION = word("không|chưa|chẳng|not|no");

/** Capitalised words that do not merely start a sentence: the mark of a name. */
export const hasName = (text) => sentences(text.replace(/tiếng \p{Lu}\p{Ll}+/gu, "tiếng")).some((s) => (s.match(/[\p{L}]+/gu) ?? []).slice(1).some((w) => /^\p{Lu}/u.test(w)));
export const includesPhrase = (text, phrase) => nfc(text).toLowerCase().includes(nfc(phrase).toLowerCase());
