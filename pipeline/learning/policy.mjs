// What may be changed without asking, how far, and whether learning has a say in the order.
// Everything here writes `episodes/<id>/tuning.json` only: never a scene, a character, the
// engine, a threshold or a test.
import { join } from "node:path";
import { FOLDER, readJson, readTrials, writeJson } from "./history.mjs";

/**
 * off: nothing is recorded and the rules decide. observe: trials are recorded, the rules decide.
 * suggest: as observe, and `learn-status` shows the order the record would choose. auto: the
 * record orders the candidates, once an evaluation has shown that to be better and there are
 * `minReal` real trials (production or a person's feedback). `frozen`: what is known is used,
 * nothing is added.
 */
export const MODES = ["off", "observe", "suggest", "auto"];
export const MIN_REAL = 20;
const FILE = join(FOLDER, "policy.json");
export const EVALUATION = join(FOLDER, "evaluation.json");
export const readPolicy = (file = FILE) => ({ mode: "observe", frozen: false, disabled: [], minReal: MIN_REAL, ...readJson(file, {}) });
export function setPolicy(change, file = FILE) {
  const next = { ...readPolicy(file), ...change };
  if (!MODES.includes(next.mode)) throw new Error(`unknown learning mode "${next.mode}" (${MODES.join(", ")})`);
  if (!Number.isInteger(next.minReal) || next.minReal < 1) throw new Error("minReal must be a positive whole number");
  // The one before stays at hand for `npm run learn:rollback`.
  writeJson(file, { ...next, previous: (({ previous, ...now }) => now)(readPolicy(file)) });
  return next;
}
export function undoPolicy(file = FILE) {
  const { previous } = readPolicy(file);
  if (!previous) return null;
  writeJson(file, previous);
  return previous;
}
/** How much of the record comes from real use: measured production runs and people's verdicts. */
export const realTrials = (folder) => readTrials("production", { folder }).filter((t) => Number.isFinite(t.before) && Number.isFinite(t.after)).length + readTrials("human_feedback", { folder }).length;

/** Whether the record may order candidates now, and why not. */
export function decides(policy = readPolicy(), evaluation = readJson(EVALUATION, null), real) {
  if (policy.mode !== "auto") return { learned: false, why: `mode is ${policy.mode}` };
  if (!evaluation?.better) return { learned: false, why: evaluation ? "the last evaluation was not better than the rules" : "never evaluated" };
  const need = policy.minReal ?? 0;
  if (need && (real ??= realTrials()) < need) return { learned: false, why: `${real} of the ${need} real trials needed (production or human feedback)` };
  return { learned: true, why: "evaluated better than the rules" };
}

/**
 * Settings of V4 that a record may one day tune, with the bounds they would have to stay in.
 * Observe-only: nothing proposes a value until there is real data, and none of them is a voice,
 * a fact, a number, a source, a chart scale or a QA threshold.
 */
export const TUNABLES = {
  hold: { unit: "s", bounds: [0.2, 3] },
  subtitleSize: { unit: "share of the frame height", bounds: [0.032, 0.06] },
  labelPosition: { values: ["above", "below", "inside", "outside"] },
  musicGain: { unit: "factor", bounds: [0.5, 1.2] },
  sfxGain: { unit: "factor", bounds: [0.5, 1.4] },
  workers: { unit: "processes", bounds: [1, 12], whole: true },
  ttsBackend: { values: ["cpu", "cuda"] },
};
/** `value` if it is one `name` may take; throws otherwise. */
export function tunable(name, value) {
  const rule = TUNABLES[name];
  if (!rule) throw new Error(`unknown tunable "${name}" (${Object.keys(TUNABLES).join(", ")})`);
  const ok = rule.values ? rule.values.includes(value) : Number.isFinite(value) && value >= rule.bounds[0] && value <= rule.bounds[1] && (!rule.whole || Number.isInteger(value));
  if (!ok) throw new Error(`${name}: ${value} is outside ${JSON.stringify(rule.values ?? rule.bounds)}`);
  return value;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PAD = 14;
/** Bounds of every value a correction may end up with, however many are stacked. */
export const BOUNDS = { dx: [-90, 90], dy: [-90, 90], zoom: [0.86, 1.12], smooth: [0, 0.5], shift: [-4 / 30, 4 / 30], rate: [0.9, 1.1], gain: [0.5, 1.4] };

function shotSpan(scene, t) {
  const shots = scene.shots ?? [], i = shots.findLastIndex((s) => s.t <= t + 1e-6);
  return { from: shots[i]?.t ?? 0, to: shots[i + 1]?.t ?? scene.duration };
}
const toward = ({ left, right, up, down }) => ({
  dx: left > 0 && right > 0 ? 0 : Math.round(clamp(right ? right + PAD : left ? -(left + PAD) : 0, ...BOUNDS.dx)),
  dy: up > 0 && down > 0 ? 0 : Math.round(clamp(down ? down + PAD : up ? -(up + PAD) : 0, ...BOUNDS.dy)),
});
const camera = (make) => (scene, found) => {
  const patch = make(found);
  return patch && { kind: "camera", portrait: found.autoFix?.portrait ?? found.profile === "portrait", ...shotSpan(scene, found.sceneTime ?? 0), ...patch };
};
const cue = (make) => (scene, found) => { const patch = found.autoFix?.key && make(found); return patch && { kind: "cue", key: found.autoFix.key, ...patch }; };
const moved = (found) => { const need = found.autoFix?.need, by = need && toward(need); return by && (by.dx || by.dy) ? by : null; };

/** Every correction there is: which faults it is for and the patch it proposes. */
const LOST = ["framing", "face-cut", "contact-offscreen", "face-partial", "subject-cut"], BALANCE = ["off-centre", "headroom"];
export const ACTIONS = {
  // Back to what the shot declares, as far as one correction may go.
  "camera.to-plan": { for: ["plan-deviation"], propose: camera(({ autoFix }) => autoFix?.to && { dx: clamp(autoFix.to.dx, ...BOUNDS.dx), dy: clamp(autoFix.to.dy, ...BOUNDS.dy), zoom: clamp(autoFix.to.zoom, ...BOUNDS.zoom) }) },
  "camera.shift": { for: [...LOST, ...BALANCE], propose: camera(moved) },
  "camera.shift+widen": { for: LOST, propose: camera((f) => { const by = moved(f); return by && { ...by, zoom: 0.92 }; }) },
  "camera.widen": { for: [...LOST, "cut-character", "too-large", "hands-cut", "prop-cut"], propose: camera(() => ({ zoom: BOUNDS.zoom[0] })) },
  "camera.closer": { for: ["too-small"], propose: camera(() => ({ zoom: BOUNDS.zoom[1] })) },
  "camera.smooth": { for: ["camera-jitter", "camera-jump", "zoom-speed"], propose: camera(() => ({ smooth: 0.25 })) },
  "camera.smooth-long": { for: ["camera-jitter", "camera-jump", "zoom-speed"], propose: camera(() => ({ smooth: BOUNDS.smooth[1] })) },
  "camera.tighten": { for: ["jump-cut"], propose: camera(() => ({ zoom: 1.1 })) },
  "camera.loosen": { for: ["jump-cut"], propose: camera(() => ({ zoom: 0.9 })) },
  "cue.shift": { for: ["contact-sound"], propose: cue(({ autoFix }) => (Math.abs(autoFix.shift) <= BOUNDS.shift[1] + 1e-6 ? { shift: Math.round(autoFix.shift * 10000) / 10000 } : null)) },
  "cue.pitch-up": { for: ["repeated-take"], propose: cue(() => ({ rate: 1.07 })) },
  "cue.pitch-down": { for: ["repeated-take"], propose: cue(() => ({ rate: 0.93 })) },
};

/** Add a patch to a tuning, inside the bounds. */
export function applyPatch(tuning, scene, patch) {
  const own = ((tuning.scenes ??= {})[scene] ??= {});
  if (patch.kind === "cue") {
    const had = own.cues?.[patch.key], now = { shift: 0, gain: 1, rate: 1, ...(typeof had === "number" ? { shift: had } : had) };
    for (const key of ["shift", "gain", "rate"]) if (patch[key] !== undefined) now[key] = clamp(patch[key], ...BOUNDS[key]);
    (own.cues ??= {})[patch.key] = now;
    return tuning;
  }
  const list = (own.camera ??= []), at = list.findIndex((c) => c.from === patch.from && c.portrait === patch.portrait), had = list[at] ?? { dx: 0, dy: 0, zoom: 1 };
  const next = { from: patch.from, to: patch.to, portrait: patch.portrait, dx: clamp((had.dx ?? 0) + (patch.dx ?? 0), ...BOUNDS.dx), dy: clamp((had.dy ?? 0) + (patch.dy ?? 0), ...BOUNDS.dy), zoom: Math.round(clamp((had.zoom ?? 1) * (patch.zoom ?? 1), ...BOUNDS.zoom) * 1000) / 1000 };
  const smooth = clamp(Math.max(had.smooth ?? 0, patch.smooth ?? 0), ...BOUNDS.smooth);
  if (smooth) next.smooth = smooth;
  if (at < 0) list.push(next); else list[at] = next;
  return tuning;
}
