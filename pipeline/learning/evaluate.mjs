// Does the record really choose better? Known faults are put into the scenes of the films, in
// memory only, and settled twice with the same budget: in the order of the rules, and in the
// order learned from the other films alone. Nothing of the film being judged, in either format,
// is in what the judge has learned from.
import { rand } from "../../src/engine/math.js";
import { config } from "../env.mjs";
import { loadEpisode } from "../episode.mjs";
import { inspect } from "../check.mjs";
import { weight } from "../issues.mjs";
import { cueSheet } from "../audio.mjs";
import { candidates, converge, trialsOf } from "../improve.mjs";
import { MIN_ATTEMPTS, rank, succeeded, valid } from "./ranker.mjs";

export const FILMS = ["tap-01", "tap-02", "tap-03"];
export const BUDGET = { trials: 6, rounds: 2 };

// Each makes one fault in shot [from, to) of a scene: { camera(view, t) } or { cues(entry) }.
const FAULTS = {
  // The camera looks past its subject.
  aside: (r) => ({ camera: (v) => ({ ...v, x: v.x + (r(1) < 0.5 ? -1 : 1) * (90 + 330 * r(2)) }) }),
  high: (r) => ({ camera: (v) => ({ ...v, y: v.y + (r(1) < 0.6 ? 1 : -1) * (60 + 220 * r(2)) }) }),
  tight: (r) => ({ camera: (v) => (v.w ? { ...v, w: v.w / (1.25 + 0.6 * r(1)) } : { ...v, zoom: v.zoom * (1.25 + 0.6 * r(1)) }) }),
  // It trembles.
  shaky: (r) => ({ camera: (v, t) => ({ ...v, x: v.x + (2 + 5 * r(1)) * Math.sin(t * (28 + 40 * r(2))) }) }),
  // It jumps a little way and back again.
  hop: (r, { from, to }) => { const at = from + (to - from) * (0.35 + 0.3 * r(1)); return { camera: (v, t) => (t >= at ? { ...v, x: v.x + 210 + 120 * r(2) } : v) }; },
  // A contact is heard late or early.
  late: (r, span, entry, fps) => {
    const cue = cueSheet({ fps, size: config.profiles.full, scenes: [{ ...entry, start: 0 }] }, fps).filter((c) => c.contacts && c.time >= span.from && c.time < span.to)[0];
    return cue && { cues: { [cue.id.slice(entry.name.length + 1)]: { shift: ((r(1) < 0.5 ? -1 : 1) * (1.6 + 2 * r(2))) / fps, fault: true } } };
  },
};
export const FAULT_KINDS = Object.keys(FAULTS);

/** One film scene with one fault: { episode, scene, entry(profile), kind }, the same for the same seed. */
export async function makeCases(id, { perShot = 2, seed = 1 } = {}) {
  const films = Object.fromEntries(await Promise.all(["full", "vertical"].map(async (profile) => [profile, await loadEpisode(id, config.fps, { profile, endcard: false, tuning: {} })])));
  const cases = [];
  films.full.scenes.forEach((entry, s) => (entry.scene.shots ?? []).forEach((shot, i, all) => {
    const span = { from: shot.t, to: all[i + 1]?.t ?? entry.scene.duration };
    for (let n = 0; n < perShot; n++) {
      const key = seed * 7919 + s * 101 + i * 13 + n * 3 + id.length + Number(id.replace(/\D/g, "")) * 541, r = (k) => rand(key * 5 + k), kind = FAULT_KINDS[Math.floor(rand(key) * FAULT_KINDS.length)], tall = rand(key + 0.5) < 0.5, fault = FAULTS[kind](r, span, entry, films.full.fps);
      if (fault) cases.push({ episode: id, scene: entry.name, kind, tall, span, fault, films, index: s });
    }
  }));
  return cases;
}

// The film of one case, cut down to its scene, with the fault and a tuning on top.
function build({ films, index, tall, span, fault }, profile, tuning) {
  const film = films[profile], entry = film.scenes[index], own = tuning.scenes?.[entry.name] ?? {}, portrait = profile === "vertical";
  const reads = portrait ? "vertical" : "camera", broken = fault.camera && portrait === tall ? { [reads]: (t) => { const v = entry.scene[reads](t); return t >= span.from && t < span.to ? fault.camera(v, t) : v; } } : {};
  const cues = {};
  // A correction of a late cue replaces what made it late.
  for (const [key, value] of Object.entries({ ...fault.cues, ...own.cues })) cues[key] = value;
  const extra = { ...entry.extra, ...(own.camera && { tuning: own.camera }) };
  return { ...film, frames: entry.frames, scenes: [{ ...entry, start: 0, scene: { ...entry.scene, ...broken }, extra, ...(Object.keys(cues).length && { cueShift: cues }) }] };
}

/** Settle one case; `order` as in converge(). */
export async function settle(one, order) {
  const measure = async (tuning) => {
    const each = await Promise.all(["full", "vertical"].map((profile) => inspect(one.episode, { profile, episode: build(one, profile, tuning) })));
    return Object.assign(each.flat().filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i), { formats: each.map(weight) });
  };
  const clean = weight(await cleanOf(one)), film = one.films.full, t0 = performance.now();
  const r = await converge({}, { measure, order, propose: (issues) => candidates(film, issues), ...BUDGET });
  const made = weight(r.before) - clean, left = Math.max(0, weight(r.after) - clean);
  return { ...r, kind: one.kind, seen: made > 0, first: Boolean(r.tried[0]?.accepted), solved: made > 0 && left <= made * 0.05, removed: made > 0 ? (made - left) / made : 0, broke: r.tried.filter((t) => t.broke || t.harmed).length, seconds: (performance.now() - t0) / 1000 };
}
const cleans = new Map();
async function cleanOf(one) {
  const key = `${one.episode}/${one.scene}`;
  if (!cleans.has(key)) cleans.set(key, (async () => { const each = await Promise.all(["full", "vertical"].map((profile) => inspect(one.episode, { profile, episode: build({ ...one, fault: {} }, profile, {}) }))); return each.flat().filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i); })());
  return cleans.get(key);
}

const share = (list, test) => (list.length ? Math.round((1000 * list.filter(test).length) / list.length) / 1000 : 0);
const average = (list, read) => (list.length ? Math.round((1000 * list.reduce((n, x) => n + read(x), 0)) / list.length) / 1000 : 0);
const summary = (runs) => { const seen = runs.filter((r) => r.seen); return { cases: seen.length, unseen: runs.length - seen.length, firstTry: share(seen, (r) => r.first), solved: share(seen, (r) => r.solved), trials: average(seen, (r) => r.tried.length), removed: average(seen, (r) => r.removed), newFaults: seen.reduce((n, r) => n + r.broke, 0), putBack: share(seen.flatMap((r) => r.tried), (t) => !t.accepted), seconds: average(seen, (r) => r.seconds) }; };

/** Chance of a split at least this uneven between two equals: the exact two-sided sign test. */
export function signTest(better, worse) {
  const n = better + worse;
  if (!n) return 1;
  let tail = 0, term = 0.5 ** n;
  for (let k = 0; k <= Math.min(better, worse); k++) { tail += term; term *= (n - k) / (k + 1); }
  return Math.min(1, 2 * tail);
}

/**
 * Practise on every film: each case is settled with every order of its corrections tried once,
 * so that the record has all of them, not only the one the rules try first.
 */
export async function practise(ids = FILMS, { perShot = 1, seed = 2, engine = "", log = () => {} } = {}) {
  const trials = [];
  for (const id of ids) {
    const cases = await makeCases(id, { perShot, seed });
    for (const [n, one] of cases.entries()) {
      // Another correction goes first each time.
      const turn = (list) => { const faults = [...new Set(list.map((c) => c.issue))]; return faults.flatMap((issue) => { const own = list.filter((c) => c.issue === issue), k = n % own.length; return [...own.slice(k), ...own.slice(0, k)]; }); };
      const r = await settle(one, turn);
      if (r.seen) trials.push(...trialsOf(id, r.tried, { origin: "simulated", engine }).map((t) => ({ ...t, fault: one.kind })));
    }
    log(`${id}: ${cases.length} faults, ${trials.filter((t) => t.episode === id).length} trials`);
  }
  return trials;
}

/** Leave one film out, learn from the others, judge on it. Returns { folds, rules, learned, better }. */
export async function evaluate(trials, { ids = FILMS, perShot = 1, seed = 1, log = () => {} } = {}) {
  const folds = [], all = { rules: [], learned: [] };
  for (const id of ids) {
    const others = trials.filter((t) => t.episode !== id && valid(t));
    if (others.some((t) => t.episode === id)) throw new Error(`the record for ${id} has ${id} in it`);
    const cases = await makeCases(id, { perShot, seed }), runs = { rules: [], learned: [] };
    for (const one of cases) {
      runs.rules.push(await settle(one, (list) => list));
      runs.learned.push(await settle(one, (list) => rank(list, others)));
    }
    const fold = { held: id, learnedFrom: [...new Set(others.map((t) => t.episode))], trials: others.length, wins: others.filter(succeeded).length, rules: summary(runs.rules), learned: summary(runs.learned) };
    folds.push(fold); all.rules.push(...runs.rules); all.learned.push(...runs.learned);
    log(`${id} held out: first try ${fold.rules.firstTry} -> ${fold.learned.firstTry}, trials ${fold.rules.trials} -> ${fold.learned.trials}, solved ${fold.rules.solved} -> ${fold.learned.solved}`);
  }
  const rules = summary(all.rules), learned = summary(all.learned), kinds = Object.fromEntries(FAULT_KINDS.map((kind) => { const own = all.rules.filter((r) => r.kind === kind); return [kind, { made: own.length, noticed: own.filter((r) => r.seen).length }]; }));
  // Case by case: where only one of the two was right at once.
  const gained = all.learned.filter((r, i) => r.seen && r.first && !all.rules[i].first).length, lost = all.learned.filter((r, i) => r.seen && !r.first && all.rules[i].first).length, chance = Math.round(signTest(gained, lost) * 10000) / 10000;
  // Better means: more often right at once by more than luck, no more work, nothing lost on any film.
  const better = gained > lost && chance < 0.05 && learned.trials <= rules.trials && learned.solved >= rules.solved && learned.removed >= rules.removed - 0.005 && learned.newFaults <= rules.newFaults && folds.every((f) => f.learned.solved >= f.rules.solved - 0.001);
  return { at: new Date().toISOString(), data: "simulated faults in real scenes", budget: BUDGET, minimum: MIN_ATTEMPTS, folds, kinds, rules, learned, paired: { gained, lost, chance }, better };
}
