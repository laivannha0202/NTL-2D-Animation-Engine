// In what order to try the corrections there are for a fault, from how they did before.
// Success is the Bayesian estimate (successes + 1) / (attempts + 2), taken from the most similar
// circumstances with enough attempts to say something; it is worth more when it removed more of
// the fault, less when it was slow, broke something else, or was rolled back after rendering.

export const MIN_ATTEMPTS = 4;
// From the closest circumstances to the most general.
const CONTEXTS = [["category", "format", "setting", "camera"], ["category", "format"], ["category"]];
const same = (keys, a, b) => keys.every((key) => a[key] === b[key]);
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
export const succeeded = (t) => t.accepted && !t.outcome?.startsWith("rolled back");
// A trial that never got measured says nothing about the correction.
export const valid = (t) => Number.isFinite(t.before) && Number.isFinite(t.after);

/** What is known of `action` for a fault with `features`: { value, success, attempts, context } or null. */
export function estimate(action, features, trials, { min = MIN_ATTEMPTS } = {}) {
  const own = trials.filter((t) => t.action === action && valid(t));
  for (const keys of CONTEXTS) {
    const like = own.filter((t) => same(keys, t.features, features)), attempts = like.length;
    if (attempts < min) continue;
    const wins = like.filter(succeeded), success = (wins.length + 1) / (attempts + 2);
    const gain = mean(wins.map((t) => (t.before > 0 ? Math.max(0, (t.before - t.after) / t.before) : 0)));
    const broke = mean(like.map((t) => Number(Boolean(t.broke?.length)))), undone = mean(like.map((t) => Number(Boolean(t.outcome?.startsWith("rolled back"))))), slow = Math.min(1, mean(like.map((t) => t.ms ?? 0)) / 60000);
    return { value: success * (0.7 + 0.3 * gain) - 0.15 * broke - 0.2 * undone - 0.05 * slow, success, attempts, wins: wins.length, gain, broke, undone, context: keys.join("+") };
  }
  return null;
}

/**
 * The candidates of every fault, best first; faults keep their own order. The rules' order stays
 * where fewer than two of the corrections are known well enough to compare.
 */
export function rank(candidates, trials, options) {
  const faults = [...new Set(candidates.map((c) => c.issue))];
  return faults.flatMap((issue) => {
    const own = candidates.filter((c) => c.issue === issue).map((c, i) => ({ c, i, known: estimate(c.action, c.features, trials, options) }));
    if (own.filter((o) => o.known).length < 2) return own.map(({ c }) => ({ ...c, learned: false }));
    // One never tried here stands between the good and the bad.
    const value = (o) => o.known?.value ?? 0.35;
    return own.sort((a, b) => value(b) - value(a) || a.i - b.i).map(({ c, known }) => ({ ...c, learned: true, estimate: known }));
  });
}
