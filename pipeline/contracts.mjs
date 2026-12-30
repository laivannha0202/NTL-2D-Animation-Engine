// Which formats a job promises, settled when the job is made. A job is only finished with a passed
// report for each of them, of the same candidate, about the very file that was rendered.
export const CONTRACTS = Object.freeze({
  dual: Object.freeze(["full", "vertical"]), // the cartoon series
  landscape: Object.freeze(["full"]), // knowledge videos, unless a tall version is asked for
  preview: Object.freeze(["preview"]),
});

/** What is wrong with `reports` as proof for `contract`, and which formats have none. */
export function evidence(contract, reports, candidate) {
  if (!Array.isArray(contract) || !contract.length || new Set(contract).size !== contract.length) throw new Error("a job needs a list of different formats");
  const wrong = [], seen = new Set();
  for (const r of reports) {
    const say = (why) => wrong.push(`báo cáo khổ ${r.profile ?? "?"}: ${why}`);
    if (!contract.includes(r.profile)) say("không thuộc hợp đồng của tác vụ");
    else if (seen.has(r.profile)) say("bị trùng");
    seen.add(r.profile);
    if (!candidate || r.candidate !== candidate) say("thuộc phiên bản khác");
    if (!Array.isArray(r.checks) || !r.checks.length) say("không có phép kiểm nào");
    else if (r.passed !== r.checks.every((c) => c.pass === true)) say("kết luận không khớp các phép kiểm");
    if (!r.film || r.film !== r.rendered) say("không phải của file vừa dựng");
  }
  return { wrong, missing: contract.filter((profile) => !seen.has(profile)) };
}
