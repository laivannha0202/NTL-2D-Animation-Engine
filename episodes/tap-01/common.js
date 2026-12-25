// Props, poses and the shared layout of TAP-01. Everything is a pure function of t.
import { clamp, kf, lerp, rand, TAU } from "../../src/engine/math.js";
import { box, disc, line, shape, EDGE, WOOD_DARK } from "../../src/assets/environments/kit.js";
import { broom, bucket, flowerPot } from "../../src/assets/props/outdoor.js";
import { wings } from "../../src/assets/characters/koko.js";
import { drawRig } from "../../src/engine/rig.js";
import { SCENES, timeline } from "./storyboard.js";

export { broom, clamp, kf, lerp, wings };
// The pail is drawn large enough for KOKO to get stuck in it, the same size in every scene.
export const PAIL_SCALE = 1.4;
export function pail(c, x, y, { full = 0 } = {}) {
  c.save(); c.translate(x, y); c.scale(PAIL_SCALE, PAIL_SCALE); bucket(c, 0, 0);
  disc(c, 0, -88, 50, 13, "#3b7f78"); // an empty inside, not water
  if (full > 0) {
    c.save(); c.beginPath(); c.rect(-60, -140, 120, 52); c.ellipse(0, -88, 48, 12, 0, 0, Math.PI); c.clip(); c.translate(0, 26 * (1 - full));
    disc(c, 0, -86, 42, 17, "#8a5a3c", { line: 3 });
    for (let i = 0; i < 6; i++) leaf(c, -30 + i * 12, -98 - (i % 3) * 7, i * 1.9, 0.55);
    c.restore();
  }
  c.restore();
}
export const FLOOR = 900;
export const SPOT = 1000; // middle of the stone path
export const BUCKET = 700;
export const POT = 1270;

export function shotsOf(id) {
  return timeline().filter((s) => s.scene === id).map((s) => ({
    t: s.local, x: s.cam[0], y: s.cam[1], zoom: s.cam[2], see: s.see,
    ...(s.to && { to: { x: s.to[0], y: s.to[1], zoom: s.to[2] } }),
    v: { ...s.v, ...(s.vsee && { see: s.vsee }) },
  }));
}
export const durationOf = (id) => SCENES.find((s) => s.id === id).shots.reduce((sum, s) => sum + s.dur, 0);

// The one new prop: a drop-shaped leaf, centred on (x, y).
export function leaf(c, x, y, rot = 0, s = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  shape(c, (g) => { g.moveTo(34, 0); g.quadraticCurveTo(4, -26, -20, -16); g.quadraticCurveTo(-36, 0, -20, 16); g.quadraticCurveTo(4, 26, 34, 0); g.closePath(); }, "#e8913a", { size: 40 });
  line(c, [[-40, 3], [-22, 0], [22, 0]], WOOD_DARK, 4);
  c.restore();
}

// A leaf from [t, x, y, rot, easing] keys.
export function leafAt(t, keys) {
  const track = (i) => kf(t, keys.map((k) => [k[0], k[i], k[4] ?? "inOutSine"]));
  return { x: track(1), y: track(2), rot: track(3) };
}

// Flower pot on the step, tipped by `tip` (0 upright, 1 lying on its side).
export function pot(c, tip = 0, t = 0) {
  c.save(); c.translate(POT - 30, FLOOR); c.rotate(-1.45 * tip);
  for (const [dx, dy, color] of [[8, -112, "#f59ab0"], [42, -124, "#fff0a8"], [60, -100, "#c9a8ec"]]) {
    line(c, [[30, -60], [dx, dy + 6 * Math.sin(t * 1.7 + dx)]], "#6f9a56", 6);
    disc(c, dx, dy + 6 * Math.sin(t * 1.7 + dx), 17, 17, color);
    disc(c, dx, dy + 6 * Math.sin(t * 1.7 + dx), 6, 6, "#f3c969", { line: 0 });
  }
  flowerPot(c, 30, 0, 1.15);
  c.restore();
}

// Soil crumbs on the path. `spread` 0..1 throws them out; everything right of `clearedFrom`
// has already been swept away.
export function soil(c, spread = 1, clearedFrom = Infinity) {
  if (spread <= 0) return;
  for (let i = 0; i < 34; i++) {
    const x = lerp(POT - 60, 820 + rand(i + 3) * 380, spread), y = lerp(FLOOR - 40, FLOOR + 4 + rand(i + 17) * 44, spread);
    if (x > clearedFrom) continue;
    disc(c, x, y, 7 + rand(i) * 10, 5 + rand(i + 5) * 5, i % 3 ? "#8a5a3c" : "#a06c47", { line: 3 });
  }
}

// Little wind arcs turning around (x, y).
export function swirl(c, x, y, t, strength, radius = 150) {
  if (strength <= 0.01) return;
  c.save(); c.globalAlpha = 0.85 * clamp(strength); c.strokeStyle = "#ffffff"; c.lineWidth = 9; c.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const a = t * 9 + (i * TAU) / 4, r = radius * (0.55 + i * 0.16) * (0.5 + 0.5 * strength);
    c.beginPath(); c.ellipse(x, y - i * 34, r, r * 0.3, 0, a, a + 2.1); c.stroke();
  }
  c.restore();
}

// Leaves and soil blown over the house front: where each bit comes to rest.
const BITS = Array.from({ length: 34 }, (_, i) => ({
  i, x: 760 + rand(i + 40) * 420, y: i % 2 ? 300 + rand(i + 9) * 420 : FLOOR + 4 + rand(i + 9) * 36, rot: rand(i) * TAU, leaf: i % 3 === 0, s: 0.55,
}));
const drawBit = (c, b, x, y, rot, k = 1) => (b.leaf ? leaf(c, x, y, rot, b.s * k) : disc(c, x, y, 11 * k, 8 * k, "#8a5a3c", { line: 3 }));

// `behind` draws what already sticks to the wall, for the layer behind the cast.
export function scatter(c, t, t0, behind = false) {
  const p = clamp((t - t0) / 1.3);
  if (p <= 0) return;
  for (const b of BITS) if (behind === (p >= 1 && b.y < FLOOR)) drawBit(c, b, lerp(900, b.x, p), lerp(FLOOR - 40, b.y, p) - Math.sin(p * Math.PI) * (120 + rand(b.i) * 160), b.rot + (1 - p) * 9);
}

// The same bits swept up. Everything the tail's `edge` reaches is pushed along in one heap;
// what sticks to the wall drops as the tail comes near. `tip` 0..1 tosses the heap into the
// pail at `into`. The episode's own leaf goes along as the largest bit.
const LEAF_BIT = { i: 60, x: 1150, y: 372, rot: 23, leaf: true, s: 1 };
export function heap(c, edge, tip, into, hop = 0, behind = false) {
  for (const b of [...BITS, LEAF_BIT]) {
    const slot = edge - 12 - rand(b.i + 70) * 84, pushed = clamp((b.x - slot) / 70);
    const ground = FLOOR + 6 + rand(b.i + 9) * 30, near = clamp((b.x + 210 - edge) / 170);
    if (behind !== (b.y < FLOOR && near < 1)) continue;
    let x = Math.min(b.x, slot), y = b.y < FLOOR ? lerp(b.y, ground, near * near) : b.y;
    y -= pushed * (rand(b.i + 21) * 34 + hop * rand(b.i + 5) * 26);
    let rot = b.rot + (b.x - x) / 60, k = 1;
    if (tip > 0) {
      const p = clamp(tip * 1.6 - rand(b.i + 33) * 0.6);
      if (p >= 1) continue;
      x = lerp(x, into + (rand(b.i + 2) - 0.5) * 60, p); y = lerp(y, FLOOR - 118, p) - Math.sin(p * Math.PI) * (110 + rand(b.i) * 60); rot += p * 5; k = 1 - 0.3 * p;
    }
    drawBit(c, b, x, y, rot, k);
  }
}

// Redraw an actor's arms over whatever it is holding.
export function armsOver(c, s, names, t) {
  for (const only of names) drawRig(c, s.ch, { ...s, expression: undefined, t, only });
}

// The round front door swung open: the dark doorway Bibi comes out of.
export function openDoor(c, amount) {
  if (amount <= 0) return;
  box(c, 920, 540, 170, 280, "#6b4a38", { r: 74, shade: false });
  box(c, 920 + 170 * (1 - 0.3 * amount), 550, 170 - 170 * (1 - 0.3 * amount) + 6, 265, "#c99260", { r: 20 });
}

// A broom through KOKO's wing tips with the bristles on the ground, `reach` px ahead of them.
export function heldBroom(c, api, reach = 80) {
  const [ax, ay] = api.hand("koko", 0), [bx, by] = api.hand("koko", 1);
  const hx = (ax + bx) / 2, hy = (ay + by) / 2, x = hx + reach;
  broom(c, x, FLOOR, Math.atan2(hx - x, FLOOR - hy));
  return x;
}

// Acts. A constant or time-driven pose fragment; the director eases it in and out.
export const pose = (make) => (ch, t) => make(t);
// BIBI's tail fan: `amp` is the swing, `rate` the speed.
export const fan = (amp = 0.6, rate = 11) => pose((t) => ({ tail: amp * Math.sin(t * rate), tailCurl: 0.35 * Math.sin(t * rate - 1.1), lean: 0.08, hands: [[-58, -104, 40], [58, -104, 40]] }));
// Hold on to something straight ahead with both wings.
export const clutch = pose((t) => ({ hands: [[-6, -168, 150], [26, -206, 146]], spread: [0.3, 0.3], bend: [26, 26], lean: 0.12, tilt: 0.03 * Math.sin(t * 9) }));
export const droop = pose(() => ({ tail: 0.5, tailCurl: 0.9, ears: 0.8, tilt: 0.2, hands: [[-18, -96, 62], [18, -96, 62]] }));
export const sigh = pose(() => ({ ...wings("droop"), tilt: 0.2, sy: 0.95 }));
// Bottom in the pail, legs kicked up over the rim.
export const stuck = (t) => ({ ...wings("droop"), feet: [[-34, -150, 150], [34, -132, 165]], lean: -0.2, tilt: 0.05 * Math.sin(t * 7) });
export const holdOut = pose(() => ({ hands: [[-44, -170, 118], [44, -170, 118]], spread: [0.1, 0.1], bend: [22, 22], lean: 0.1 }));
export const embrace = pose((t) => ({ hands: [[-20, -150, 130], [52, -168, 122]], spread: [0.25, 0.25], bend: [30, 30], lean: 0.16, tilt: 0.04 * Math.sin(t * 6) }));

// --- Recorded sound -------------------------------------------------------------------
// Real recordings (CC0, see src/assets/audio/licenses.json) used by this episode only. They
// play as file cues, so the shared synthesised sounds of the other episodes stay untouched.
const TAKES = { broom: 6, step: 6, leaves: 3, brush: 4, cloth: 2, pail: 4, door: 2, pot: 1, soil: 3, pop: 1, wings: 1, swish: 3, whirl: 1, drop: 2, thud: 1, gust: 1, quack: 2, gasp: 2, cross: 1, mutter: 1 };
// Level trims that sit every recording at its place in the mix, from measured loudness.
const TRIM = { brush: 2.2, wings: 2.6, door: 1.8, pot: 1.9, drop: 1.7, soil: 1.6, thud: 1.4, leaves: 1.4, cloth: 1.4, gust: 0.7 };
// Synthesised sound → recording and its level.
const REAL = {
  n_step: ["step", 0.9], n_step_soft: ["step", 0.8], n_thud: ["thud", 0.9], n_cloth: ["cloth", 0.35], n_whoosh: ["swish", 0.7], n_leaves: ["leaves", 0.45],
  koko_quack: ["quack", 0.6], koko_gasp: ["gasp", 0.75], koko_angry: ["cross", 0.6], koko_grumble: ["mutter", 0.5],
};
// One continuous 60 s garden recording, cut at the scene boundaries; gains undo the file normalisation.
const GARDEN = { s01: ["garden1", 0.313], s02: ["garden2", 0.474], s03: ["garden3", 0.556], s04: ["garden4", 0.312], s05: ["garden5", 0.366] };

// Length of every clip in seconds.
const SECONDS = {broom1: 0.379, broom2: 0.41, broom3: 0.456, broom4: 0.537, broom5: 0.357, broom6: 0.434, brush1: 0.561, brush2: 0.575, brush3: 0.48, brush4: 0.463, cloth1: 0.558, cloth2: 0.448, cross1: 1.227, door1: 0.262, door2: 0.294, drop1: 0.526, drop2: 0.394, gasp1: 0.237, gasp2: 0.339, gust1: 3.2, leaves1: 0.587, leaves2: 0.68, leaves3: 0.487, mutter1: 0.652, pail1: 0.653, pail2: 0.353, pail3: 0.477, pail4: 0.751, pop1: 0.253, pot1: 0.191, quack1: 0.482, quack2: 0.61, soil1: 0.671, soil2: 0.784, soil3: 0.699, step1: 0.503, step2: 0.467, step3: 0.515, step4: 0.468, step5: 0.454, step6: 0.469, swish1: 0.47, swish2: 0.44, swish3: 0.44, thud1: 0.397, whirl1: 1.7, wings1: 1.553};

// Times in [t0, t1) when a swing of sin(t * rate) is fastest: one stroke each way.
export function strokes(t0, t1, rate, sound, gain, pan = 0) {
  const out = [];
  for (let k = Math.ceil((t0 * rate) / Math.PI); (k * Math.PI) / rate < t1; k++) out.push([Math.max(t0, (k * Math.PI) / rate - 0.12), sound, gain, pan]);
  return out;
}

// Swap the synthesised cues of a built scene for recordings and add `extra` [t, sound, gain, pan]
// (pan picks the left, centre or right print of a clip).
// `quiet` lists spans in which the feet are off the ground, so nobody is heard walking.
export function recorded(built, extra, { quiet = [] } = {}) {
  const kept = [], real = [...extra];
  for (const cue of built.sfx) {
    const [t, sound, { gain = 1 } = {}] = cue, swap = REAL[sound];
    if (sound === "n_flap" || (/^n_step/.test(sound) && quiet.some(([a, b]) => t >= a && t < b))) continue;
    if (swap) real.push([t, swap[0], gain * swap[1], cue[2]?.pan ?? 0]);
    else kept.push(cue);
  }
  // The act, the effect and the scene may all name one impact: the loudest speaks.
  real.sort((a, b) => a[0] - b[0]);
  const single = real.filter(([t, sound, gain], i) => sound === "step" || !real.some(([u, other, g], j) => j !== i && other === sound && Math.abs(u - t) < 0.12 && (g > gain || (g === gain && j < i))));
  const used = {}, [bed, level] = GARDEN[built.id.slice(0, 3)], end = built.duration;
  const file = (name, t, gain, opts) => [t, `tap-01/${name}.flac`, 0, { to: end, gain, duck: false, fadeIn: 0, fadeOut: 0.01, ...opts }];
  return {
    ...built,
    sfx: kept,
    music: [
      ...(built.music ?? []).map(([t, mood, bpm, o = {}], i, all) => [t, mood, bpm, { ...o, to: o.to ?? all[i + 1]?.[0] ?? end, gain: 0.6 }]),
      file(bed, 0, level),
      ...single.map(([t, sound, gain, pan = 0]) => {
        const n = (used[sound] = (used[sound] ?? 0) + 1);
        // File cues loop until `to`, so each one stops with its own recording.
        const name = `${sound}${((n - 1) % TAKES[sound]) + 1}`;
        return file(`${name}${pan < -0.08 ? "-l" : pan > 0.08 ? "-r" : ""}`, t, gain * (TRIM[sound] ?? 1), { to: Math.min(end, t + SECONDS[name]) });
      }),
    ],
  };
}
