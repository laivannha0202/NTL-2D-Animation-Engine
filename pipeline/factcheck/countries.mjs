// Country names in Vietnamese and English (countries.json: 193 UN members, a few economies the
// statistics agencies report on, and "the world"), so a place can be matched across languages.
import { readFileSync } from "node:fs";
import { nfc } from "./numbers.mjs";

export const COUNTRIES = JSON.parse(readFileSync(new URL("./countries.json", import.meta.url)));

// Names that are also ordinary words or parts of other names, and where they then appear.
const NOT_WHEN = {
  "Mỹ": { before: "(?:châu|Nam|Bắc|Trung) ", after: " Latinh" }, "Anh": { before: "tiếng " }, "Nhật": { before: "Chủ ", after: " ký" },
  "Ý": { after: " (?:kiến|nghĩa|tưởng|thức|định)" }, "Áo": { after: " (?:dài|quần|mưa)" },
  "thế giới": { before: "(?:Ngân hàng|Y tế|Thương mại) " }, "the world": { after: " (?:Bank|Health|Trade)" },
};
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Longest first, so "Nam Sudan" or "Hong Kong SAR, China" is consumed before a name inside it.
const NAMES = COUNTRIES.flatMap((c) => [c.vi, c.en, ...c.aliases].map((name) => [nfc(name), c.iso3]))
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name, iso3]) => {
    const not = NOT_WHEN[name] ?? {};
    const pattern = `${not.before ? `(?<!${not.before})` : ""}(?<![\\p{L}])${escape(name)}(?![\\p{L}\\d$])${not.after ? `(?!${not.after})` : ""}`;
    // Proper names keep their capitals; the words for "the world" may be written either way.
    return [new RegExp(pattern, iso3 === "WLD" ? "giu" : "gu"), iso3];
  });

/** iso3 codes of every country the text names. */
export function countriesIn(text) {
  let rest = nfc(text);
  const found = new Set();
  for (const [re, iso3] of NAMES) {
    rest = rest.replace(re, () => {
      found.add(iso3);
      return "\u0000";
    });
  }
  return found;
}
