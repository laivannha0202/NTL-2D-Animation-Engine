// Does the record really choose better? Known faults are put into the scenes of the films, in
// memory only, and settled twice with the same budget: in the order of the rules, and in the
// order learned from the other films alone. Nothing of the film being judged, in either format,
// is in what the judge has learned from.
import { rand } from "../../src/engine/math.js";
import { config } from "../env.mjs";
import { loadEpisode } from "../episode.mjs";
import { inspect, pictureIssues } from "../check.mjs";
import { weight } from "../issues.mjs";
import { cueSheet } from "../audio.mjs";
import { candidates, converge, trialsOf } from "../improve.mjs";
import { MIN_ATTEMPTS, rank, succeeded, valid } from "./ranker.mjs";

export const FILMS = ["tap-01", "tap-02", "tap-03"];
/** Demo films: faults made in them are technical fixtures, and no rule threshold was set on them. */
export const FIXTURES = ["demo-25d-bep", "demo-25d-phong", "demo-25d-vuon"];
export const BUDGET = { trials: 6, rounds: 2 };

// Sizes of the layout faults, [least, spread]: `standard` is the old set and stays as it was,
// `independent` is new, with smaller and larger faults.
export const SIZES = { standard: { aside: [90, 330], high: [60, 220], tight: [1.25, 0.6] }, independent: { aside: [55, 420], high: [35, 260], tight: [1.12, 0.85] } };
export const LAYOUT = ["aside", "high", "tight"];
// Findings that are about where the camera looks: what a correct shot must not have.
const PICTURE = new Set(["framing", "face-cut", "face-hidden", "face-partial", "cut-character", "subject-cut", "headroom", "off-centre", "looking-room", "too-large", "too-small", "hands-cut", "prop-cut", "plan-deviation", "jump-cut", "background-gap", "camera-jump", "camera-jitter", "zoom-speed", "contact-offscreen"]);

// Each makes one fault in shot [from, to) of a scene: { camera(view, t) } or { cues(entry) }.
const FAULTS = {
  // The camera looks past its subject.
  aside: (r, _, __, ___, [a, b]) => ({ camera: (v) => ({ ...v, x: v.x + (r(1) < 0.5 ? -1 : 1) * (a + b * r(2)) }) }),
  high: (r, _, __, ___, [a, b]) => ({ camera: (v) => ({ ...v, y: v.y + (r(1) < 0.6 ? 1 : -1) * (a + b * r(2)) }) }),
  tight: (r, _, __, ___, [a, b]) => ({ camera: (v) => (v.w ? { ...v, w: v.w / (a + b * r(1)) } : { ...v, zoom: v.zoom * (a + b * r(1)) }) }),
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
export async function makeCases(id, { perShot = 2, seed = 1, sizes = "standard" } = {}) {
  const films = Object.fromEntries(await Promise.all(["full", "vertical"].map(async (profile) => [profile, await loadEpisode(id, config.fps, { profile, endcard: false, tuning: {} })])));
  const cases = [];
  films.full.scenes.forEach((entry, s) => (entry.scene.shots ?? []).forEach((shot, i, all) => {
    const span = { from: shot.t, to: all[i + 1]?.t ?? entry.scene.duration };
    for (let n = 0; n < perShot; n++) {
      const key = seed * 7919 + s * 101 + i * 13 + n * 3 + id.length + Number(id.replace(/\D/g, "")) * 541, r = (k) => rand(key * 5 + k), kind = FAULT_KINDS[Math.floor(rand(key) * FAULT_KINDS.length)], tall = rand(key + 0.5) < 0.5, fault = FAULTS[kind](r, span, entry, films.full.fps, SIZES[sizes][kind]);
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
  // Screened on the picture as it is: with the fault, and with what has been kept so far.
  const entryOf = (name, portrait) => build(one, portrait ? "vertical" : "full", {}).scenes[0];
  const r = await converge({}, { measure, order, propose: (issues, tuning) => candidates(film, issues, { tuning, entryOf }), ...BUDGET });
  const made = weight(r.before) - clean, left = Math.max(0, weight(r.after) - clean), seen = fresh(r.before, await cleanOf(one)).length > 0;
  // `first`: the first attempt was accepted; `firstSolved`: it also left nothing of the fault.
  const first = Boolean(r.tried[0]?.accepted), solved = seen && left === 0;
  return { ...r, kind: one.kind, seen, first, solved, firstSolved: solved && first && r.tried[0].after <= clean, removed: seen && made > 0 ? (made - left) / made : 0, broke: r.tried.filter((t) => t.broke || t.harmed).length, seconds: (performance.now() - t0) / 1000 };
}
const RANK = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, INFO: 0 };
/** Findings (not mere notes) that are not there, or not as severe, without the fault. */
export function fresh(issues, clean) {
  const had = new Map(clean.map((i) => [i.id, RANK[i.severity]]));
  return issues.filter((i) => i.severity !== "INFO" && !(had.get(i.id) >= RANK[i.severity]));
}
const cleans = new Map();
async function cleanOf(one) {
  const key = `${one.episode}/${one.scene}`;
  if (!cleans.has(key)) cleans.set(key, (async () => { const each = await Promise.all(["full", "vertical"].map((profile) => inspect(one.episode, { profile, episode: build({ ...one, fault: {} }, profile, {}) }))); return each.flat().filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i); })());
  return cleans.get(key);
}

const ratio = (a, b) => (b ? Math.round((1000 * a) / b) / 1000 : 0);
const share = (list, test) => ratio(list.filter(test).length, list.length);
const average = (list, read) => ratio(list.reduce((n, x) => n + read(x), 0), list.length);
export function summary(runs) {
  const seen = runs.filter((r) => r.seen), tried = seen.flatMap((r) => r.tried), accepted = tried.filter((t) => t.accepted).length;
  return {
    made: runs.length, cases: seen.length, unseen: runs.length - seen.length,
    firstAccepted: share(seen, (r) => r.first), firstSolved: share(seen, (r) => r.firstSolved),
    solved: share(seen, (r) => r.solved), solvedOfMade: share(runs, (r) => r.solved), removed: average(seen, (r) => r.removed),
    trials: average(seen, (r) => r.tried.length), newFaults: seen.reduce((n, r) => n + r.broke, 0),
    regressionRate: share(tried, (t) => t.broke || t.harmed), rollbackRate: share(tried, (t) => !t.accepted),
    seconds: average(seen, (r) => r.seconds), secondsPerCorrection: ratio(seen.reduce((n, r) => n + r.seconds, 0), accepted),
  };
}

// One small, legitimate change of a shot's own declaration: somebody else's taste, not a fault.
function nudged(shot, r) {
  const by = (v, most, k) => v + (r(k) - 0.5) * 2 * most, size = (v, k) => v * (1 + (r(k) - 0.5) * 0.08);
  const place = (s) => s && { ...s, ...(s.x !== undefined && { x: by(s.x, 30, 1) }), ...(s.y !== undefined && { y: by(s.y, 18, 2) }), ...(s.zoom !== undefined && { zoom: size(s.zoom, 3) }), ...(s.w !== undefined && { w: size(s.w, 4) }) };
  return { ...place(shot), ...(shot.to && { to: place(shot.to) }), ...(shot.v && { v: { ...place(shot.v), ...(shot.v.to && { to: place(shot.v.to) }) } }) };
}

/**
 * Correct samples, one per shot and format: the shot as it is (false positive: any finding about
 * the picture) and, where the shot declares numbers, the same shot slightly changed (false
 * positive: a finding the unchanged shot does not have).
 */
export async function negatives(ids, { seed = 1 } = {}) {
  const untouched = [], varied = [];
  for (const id of ids) for (const profile of ["full", "vertical"]) {
    const film = await loadEpisode(id, config.fps, { profile, endcard: false, tuning: {} }), size = config.profiles[profile];
    for (const [s, entry] of film.scenes.entries()) {
      const base = { episode: id, scene: entry.name, start: 0, fps: film.fps }, look = (scene) => pictureIssues({ ...entry, start: 0, scene }, base, size).filter((i) => PICTURE.has(i.category));
      const shots = entry.scene.shots ?? [], clean = look(entry.scene);
      for (const [k, shot] of shots.entries()) {
        const inside = (i) => i.shot === k + 1 || (i.shot === null && i.sceneTime >= shot.t && i.sceneTime < (shots[k + 1]?.t ?? Infinity));
        const own = clean.filter((i) => inside(i) && i.severity !== "INFO"), where = `${id} ${entry.name}#${k + 1} ${profile}`;
        untouched.push({ where, found: own.map((i) => i.category) });
        if (shot.at || !entry.scene.vary) continue;
        const key = seed * 6007 + s * 89 + k * 17 + id.length + (profile === "vertical" ? 3 : 0);
        const changed = entry.scene.vary((spec) => ({ shots: spec.shots.map((x, i) => (i === k ? nudged(x, (n) => rand(key * 7 + n)) : x)) }));
        varied.push({ where, found: fresh(look(changed).filter(inside), own).map((i) => i.category) });
      }
    }
  }
  return { untouched, varied };
}

/**
 * How well faults are seen: recall on the layout faults, with and without `plan-deviation` (which
 * only finds what leaves the declared plan, never a bad plan), and false positives on correct shots.
 */
export async function detection(ids = FILMS, { perShot = 2, seed = 1, sizes = "standard", log = () => {} } = {}) {
  const kinds = Object.fromEntries(FAULT_KINDS.map((kind) => [kind, { made: 0, detected: 0, withoutPlan: 0 }]));
  for (const id of ids) {
    for (const one of await makeCases(id, { perShot, seed, sizes })) {
      const measure = async () => (await Promise.all(["full", "vertical"].map((profile) => inspect(one.episode, { profile, episode: build(one, profile, {}) })))).flat();
      const found = fresh(await measure(), await cleanOf(one)), own = kinds[one.kind];
      own.made++;
      if (found.length) own.detected++;
      if (found.some((i) => i.category !== "plan-deviation")) own.withoutPlan++;
    }
    log(`${id}: faults measured`);
  }
  const { untouched, varied } = await negatives(ids, { seed });
  const rates = (skip) => {
    const hit = (x) => x.found.some((c) => c !== skip), faults = LAYOUT.reduce((n, k) => n + kinds[k].made, 0), tp = LAYOUT.reduce((n, k) => n + kinds[k][skip ? "withoutPlan" : "detected"], 0);
    const correct = [...untouched, ...varied], fp = correct.filter(hit).length, precision = ratio(tp, tp + fp), recall = ratio(tp, faults);
    return { faults, tp, fn: faults - tp, correct: correct.length, fp, precision, recall, f1: precision + recall ? Math.round((2000 * precision * recall) / (precision + recall)) / 1000 : 0, fpr: ratio(fp, correct.length), fnr: ratio(faults - tp, faults), fprUntouched: share(untouched, hit), fprVaried: share(varied, hit) };
  };
  return { ids, seed, perShot, sizes, kinds, layout: rates(), layoutWithoutPlan: rates("plan-deviation"), falsePositives: [...untouched, ...varied].filter((x) => x.found.length) };
}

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
      if (r.seen) trials.push(...trialsOf(id, r.tried, { origin: FIXTURES.includes(id) ? "technical_fixture" : "simulated", engine, fault: one.kind }));
    }
    log(`${id}: ${cases.length} faults, ${trials.filter((t) => t.episode === id).length} trials`);
  }
  return trials;
}

/** Leave one film out, learn from the others, judge on it. Returns { folds, rules, learned, better }. */
export async function evaluate(trials, { ids = FILMS, perShot = 1, seed = 1, sizes = "standard", log = () => {} } = {}) {
  const folds = [], all = { rules: [], learned: [] };
  for (const id of ids) {
    const others = trials.filter((t) => t.episode !== id && valid(t));
    if (others.some((t) => t.episode === id)) throw new Error(`the record for ${id} has ${id} in it`);
    const cases = await makeCases(id, { perShot, seed, sizes }), runs = { rules: [], learned: [] };
    for (const one of cases) {
      runs.rules.push(await settle(one, (list) => list));
      runs.learned.push(await settle(one, (list) => rank(list, others)));
    }
    const fold = { held: id, learnedFrom: [...new Set(others.map((t) => t.episode))], trials: others.length, wins: others.filter(succeeded).length, rules: summary(runs.rules), learned: summary(runs.learned) };
    folds.push(fold); all.rules.push(...runs.rules); all.learned.push(...runs.learned);
    log(`${id} held out: first accepted ${fold.rules.firstAccepted} -> ${fold.learned.firstAccepted}, trials ${fold.rules.trials} -> ${fold.learned.trials}, solved ${fold.rules.solved} -> ${fold.learned.solved}`);
  }
  const rules = summary(all.rules), learned = summary(all.learned), kinds = Object.fromEntries(FAULT_KINDS.map((kind) => { const own = all.rules.filter((r) => r.kind === kind); return [kind, { made: own.length, noticed: own.filter((r) => r.seen).length }]; }));
  // Case by case: where only one of the two was right at once.
  const gained = all.learned.filter((r, i) => r.seen && r.first && !all.rules[i].first).length, lost = all.learned.filter((r, i) => r.seen && !r.first && all.rules[i].first).length, chance = Math.round(signTest(gained, lost) * 10000) / 10000;
  // Better means: more often right at once by more than luck, no more work, nothing lost on any film.
  const better = gained > lost && chance < 0.05 && learned.trials <= rules.trials && learned.solved >= rules.solved && learned.firstSolved >= rules.firstSolved && learned.removed >= rules.removed - 0.005 && learned.newFaults <= rules.newFaults && folds.every((f) => f.learned.solved >= f.rules.solved - 0.001);
  const brief = (runs) => runs.map(({ kind, seen, first, firstSolved, solved, removed, broke, seconds, tried }) => ({ kind, seen, first, firstSolved, solved, removed, broke, seconds, tried: tried.map((t) => ({ accepted: t.accepted, ...((t.broke || t.harmed) && { broke: true }) })) }));
  return { at: new Date().toISOString(), data: "simulated faults in real scenes", budget: BUDGET, minimum: MIN_ATTEMPTS, folds, kinds, rules, learned, paired: { gained, lost, chance }, better, runs: { rules: brief(all.rules), learned: brief(all.learned) } };
}
