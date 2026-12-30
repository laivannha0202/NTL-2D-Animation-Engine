// Editorial steps. The model proposes through the injected `ai`; code holds it to the schema, to the
// facts and to the checks. Instructions come from versioned files in ./prompts; everything gathered
// from outside travels under EXTERNAL_DATA.
//   ai.ask({ task, input: { instructions, EXTERNAL_DATA }, schema }) → data
import { readFileSync } from "node:fs";
import { checkLines } from "../factcheck/index.mjs";
import { judgementPairs } from "../factcheck/evidence.mjs";
import { nfc } from "../factcheck/numbers.mjs";
import { overlap } from "../factcheck/text.mjs";
import { validate } from "../schemas/validate.mjs";
import { checkScript } from "./checks.mjs";

export { direct } from "./direct.mjs";
export { compileShots } from "./compile.mjs";
export { checkScreenText, checkScript, estimateSeconds } from "./checks.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const schemaOf = (name) => JSON.parse(read(`../schemas/${name}.json`));
export const prompt = (name) => read(`./prompts/${name}.md`);

const CRITIQUE = {
  type: "object", additionalProperties: false, required: ["problems"],
  properties: { problems: { type: "array", items: { type: "object", additionalProperties: false, required: ["lineId", "code", "severity", "message"], properties: { lineId: { type: "string" }, code: { type: "string" }, severity: { enum: ["HIGH", "MEDIUM", "LOW"] }, message: { type: "string" } } } } },
};

async function ask(ai, task, file, data, schema) {
  const answer = await ai.ask({ task, input: { instructions: prompt(file), EXTERNAL_DATA: data }, schema });
  const errors = validate(schema, answer);
  if (errors.length) throw Object.assign(new Error(`${task}: dữ liệu AI sai schema: ${errors.slice(0, 5).map((e) => `${e.path} ${e.message}`).join("; ")}`), { code: "BAD_SCHEMA", problems: errors });
  return answer;
}

/** Only claims that passed checking may be written from. */
const usable = (facts) => ({
  claims: facts.claims.filter((c) => ["SUPPORTED", "ATTRIBUTED", "DISPUTED", "OUTDATED"].includes(c.status)),
  datasets: facts.datasets ?? [],
});

/** The premise inside "vì sao X?" is a question to verify, not a fact to start from. */
export const premiseOf = (topic) => nfc(topic).trim().match(/^(?:tại sao|vì sao|do đâu|làm (?:thế nào|sao) mà)\s+(.+?)[?.!\s]*$/iu)?.[1] ?? null;

export async function analyzeTopic(topic, { ai }) {
  const brief = await ask(ai, "analyzeTopic", "analyze-topic", { topic }, schemaOf("brief"));
  brief.topic = topic;
  const premise = premiseOf(topic);
  if (premise && !brief.assumptions.some((a) => overlap(premise, a.text) >= 0.6)) brief.assumptions.push({ text: premise, status: "UNVERIFIED" });
  return brief;
}

/** Splits what was read into claims. Their status is never taken from the model. */
export async function extractClaims(brief, { sources, evidence = [], datasets = [] }, { ai }) {
  const claim = schemaOf("claim");
  const schema = { type: "object", additionalProperties: false, required: ["claims"], properties: { claims: { type: "array", items: claim } } };
  const { claims } = await ask(ai, "extractClaims", "extract-claims", { brief, sources, evidence, datasets }, schema);
  return claims.map(({ attribution, policy, method, ...c }) => ({ ...c, status: "", reason: "", lastVerifiedAt: "" }));
}

/**
 * A second model call per claim and quote, which never sees the writer's work: does this foreign
 * passage say what the claim says? Call before checkClaims and pass the result as `judgements`.
 */
export async function judgeSupport(claims, facts, { ai }) {
  const schema = schemaOf("judgement"), judgements = [];
  for (const { claimId, sourceId, quote, context } of judgementPairs(claims, facts)) {
    const { statement, location = "", period = "" } = claims.find((c) => c.claimId === claimId);
    const { supports, reason } = await ask(ai, "judgeSupport", "judge-support", { claim: { statement, location, period }, quote, context }, schema);
    judgements.push({ claimId, sourceId, quote, supports, reason });
  }
  return judgements;
}

export async function outline(brief, facts, { ai }) {
  const known = usable(facts);
  if (!known.claims.length) throw Object.assign(new Error("Chưa có dữ kiện nào được kiểm chứng: cần nghiên cứu thêm."), { code: "NEEDS_RESEARCH" });
  const plan = await ask(ai, "outline", "outline", { brief, ...known }, schemaOf("outline"));
  const ids = new Set(known.claims.map((c) => c.claimId));
  for (const chapter of plan.chapters) chapter.claimIds = chapter.claimIds.filter((id) => ids.has(id));
  return plan;
}

const BLOCKS = new Set(["CRITICAL", "HIGH"]);

/** Writes the narration, checks it, and lets the model repair what the checks found, once. */
export async function writeScript(plan, facts, { ai }) {
  const known = usable(facts), schema = schemaOf("narration");
  const faults = (narration) => [...checkLines({ lines: narration.lines, claims: facts.claims, datasets: known.datasets }), ...checkScript(narration, facts)].filter((p) => BLOCKS.has(p.severity));
  const write = async (extra) => {
    const narration = await ask(ai, "writeScript", "write-script", { outline: plan, ...known, ...extra }, schema);
    for (const line of narration.lines) line.narratorId = narration.narratorId;
    if (new Set(narration.lines.map((l) => l.lineId)).size !== narration.lines.length) throw Object.assign(new Error("writeScript: lineId bị trùng"), { code: "BAD_SCHEMA" });
    return narration;
  };
  const first = await write({});
  const found = faults(first);
  if (!found.length) return first;
  // Rewording can change the meaning, so the new text is checked from scratch and kept only if better.
  const second = await write({ previous: first, problems: found });
  return faults(second).length < found.length ? second : first;
}

/** Every check again on the final wording, plus an independent reading by the model. */
export async function critique(narration, facts, { ai, ...options }) {
  const known = usable(facts);
  const code = [...checkLines({ lines: narration.lines, claims: facts.claims, datasets: known.datasets }), ...checkScript(narration, facts, options)];
  const { problems } = await ask(ai, "critique", "critique", { narration, ...known }, CRITIQUE);
  return [...code, ...problems.map((p) => ({ code: p.code, severity: p.severity, message: p.message, ref: p.lineId }))];
}
