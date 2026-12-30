// Recorded answers for the fake project (DỮ LIỆU MÔ PHỎNG – CHỈ KIỂM THỬ): no model is called.
import { readFileSync } from "node:fs";

const load = (name) => JSON.parse(readFileSync(new URL(`../../tests/v4/fixtures/editorial/${name}.json`, import.meta.url), "utf8"));

/** Claims name the recorded sources; research numbers them its own way, so match them by address. */
function claimsFor(data) {
  const claims = load("claims");
  if (!data?.sources) return { claims };
  const recorded = new Map(load("sources").map((s) => [s.sourceId, s.canonicalUrl]));
  const actual = (id) => data.sources.find((s) => s.canonicalUrl === recorded.get(id))?.sourceId ?? id;
  const table = data.datasets?.find((d) => d.sourceId === actual("src-002"))?.datasetId ?? "ds-001";
  return { claims: claims.map((c) => ({ ...c, sourceIds: c.sourceIds.map(actual), calculation: c.calculation.replaceAll("[ds-001:", `[${table}:`) })) };
}

const ANSWERS = {
  analyzeTopic: () => load("brief"),
  extractClaims: claimsFor,
  judgeSupport: () => ({ supports: "yes", reason: "phán quyết ghi sẵn (fixture), không phải mô hình" }),
  outline: () => load("outline"),
  writeScript: () => load("narration"),
  critique: () => ({ problems: [] }),
};

export function fixtureAi() {
  return {
    name: "fixture",
    async ask({ task, input }) {
      if (!Object.hasOwn(ANSWERS, task)) throw new Error(`fixture không có câu trả lời cho tác vụ "${task}"`);
      return ANSWERS[task](input?.EXTERNAL_DATA);
    },
  };
}
