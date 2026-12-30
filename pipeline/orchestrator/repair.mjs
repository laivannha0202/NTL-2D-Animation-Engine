// Layout faults of a compiled shot, corrected by trying other ways to show the very same data and
// keeping one only when it measures better and breaks nothing. Never touches a value, a unit, a
// source or a threshold.
import { measure } from "../../src/graphics/shot.js";
import { weight } from "../issues.mjs";

const problemsOf = (shot, portrait) => measure(shot, { portrait }).problems;
const swap = (shot, id, change) => ({ ...shot, layers: shot.layers.map((l) => (l.id === id ? { ...l, ...change(l) } : l)) });

/** Other forms of the same content, most alike first. */
function forms(shot) {
  return shot.layers.flatMap((l) => {
    const same = { barChart: ["hbarChart"], hbarChart: ["barChart"], rankingChart: ["hbarChart"], areaChart: ["lineChart"], donutChart: ["pieChart", "hbarChart"], pieChart: ["donutChart", "hbarChart"], beforeAfter: ["comparison"], comparison: ["beforeAfter"] }[l.component] ?? [];
    const list = same.map((component) => ({ what: `${l.component} → ${component}`, shot: swap(shot, l.id, () => ({ component, ...(component === "hbarChart" && l.props.slices && { props: { series: l.props.slices, unit: l.props.unit } }) })) }));
    if (l.component === "flow" && l.props.layout !== "supply") list.push({ what: "đổi cách xếp sơ đồ", shot: swap(shot, l.id, () => ({ props: { ...l.props, layout: "supply" } })) });
    if (l.component === "title" && l.props.kicker) list.push({ what: "bỏ dòng phụ của tiêu đề", shot: swap(shot, l.id, () => ({ props: { ...l.props, kicker: undefined } })) });
    if (l.component === "lowerThird" || l.component === "callout") list.push({ what: `bỏ ${l.component}`, shot: { ...shot, layers: shot.layers.filter((x) => x.id !== l.id) } });
    return list;
  });
}

/** `{ shots, corrections, problems }`; at most `rounds` corrections a shot. */
export function repairShots(shots, { portrait = false, rounds = 2 } = {}) {
  const corrections = [], problems = [];
  const out = shots.map((shot) => {
    let best = shot, now = problemsOf(shot, portrait);
    for (let n = 0; n < rounds && now.some((p) => ["CRITICAL", "HIGH", "MEDIUM"].includes(p.severity)); n++) {
      const codes = new Set(now.map((p) => p.code)), tried = forms(best).map((f) => ({ ...f, found: problemsOf(f.shot, portrait) }));
      // Better means less of what was wrong and no new kind of serious fault.
      const good = tried.filter((f) => weight(f.found) < weight(now) && !f.found.some((p) => ["CRITICAL", "HIGH"].includes(p.severity) && !codes.has(p.code))).sort((a, b) => weight(a.found) - weight(b.found))[0];
      for (const f of tried) corrections.push({ shotId: shot.id, portrait, what: f.what, before: weight(now), after: weight(f.found), accepted: f === good, newFaults: f.found.filter((p) => !codes.has(p.code)).map((p) => p.code) });
      if (!good) break;
      best = good.shot; now = good.found;
    }
    problems.push(...now.map((p) => ({ ...p, ref: shot.id })));
    return best;
  });
  return { shots: out, corrections, problems };
}
