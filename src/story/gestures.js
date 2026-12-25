// The `motion: 3` body language of the acts in acts.js: hands on body marks and a posture of
// its own for each, so the act still reads as a black silhouette.
import { clamp, ease } from "../engine/math.js";
import { window01 } from "../engine/anim.js";
import { LEGS } from "./locomotion.js";

const unitHeight = (ch) => ch.height;
const within = (ch, key, v) => clamp(v, ...ch.limits[key]);
const lean = (ch, v) => within(ch, "lean", v);
const tilt = (ch, v) => within(ch, "tilt", v);
const squash = (ch, sy, sx = 1 / Math.sqrt(sy)) => ({ sy: within(ch, "squash", sy), sx: within(ch, "squash", sx) });
const both = (make) => [make(0, -1), make(1, 1)];
const touch = (mark, off = [0, 0, 0], extra = {}) => ({ mark, off, ...extra });
const reach = (out, up, forward, extra = {}) => ({ reach: [out, up, forward], ...extra });
// Elbow direction added to the default: positive `out` sticks the elbows away from the body.
const elbows = (out, down = 0, forward = 0) => both((_, side) => [side * out, down, forward]);
// Feather settings so a wing can do what a hand does.
const feathers = (ch, spread, bend) => (ch.id === "koko" ? { spread: [spread, spread], bend: [bend, bend] } : {});
// Loose parts that carry the mood.
const loose = (ch, { bibi, mimi }) => ({ ...(ch.id === "bibi" && bibi), ...(ch.id === "mimi" && mimi) });
const nod = (ch, down, back = 0) => [0, down * unitHeight(ch), -back * unitHeight(ch)];
const rest = (ch) => ch.pose.feet;

export const rub = (ch, t) => ({
  contacts: both((i) => touch("eye", [Math.sin(t * 11 + i * 2) * 5, Math.cos(t * 11 + i * 2) * 4, 7])),
  elbow: elbows(1.7, -0.5, 0.75), nod: nod(ch, 0.22), blink: 1, mouth: "flat",
  ...squash(ch, 0.9), lean: lean(ch, 0.08), tilt: tilt(ch, 0.05 * Math.sin(t * 6)),
  feet: rest(ch).map(([x, y, z]) => [x * 0.5, y, z]),
  ...feathers(ch, 0.25, 40), ...loose(ch, { bibi: { ears: 0.9, tail: 1, tailCurl: -0.4 }, mimi: { ears: 1 } }),
});

export const nibble = (ch, t) => {
  const bite = Math.sin(t * 14);
  return {
    contacts: both(() => touch("mouth", [9, 6, 3])),
    elbow: elbows(0.5, 0.9), nod: nod(ch, 0.05 + 0.02 * bite, -0.06), mouth: bite > 0 ? "O" : "chew",
    ...squash(ch, 1.04 + 0.035 * bite), lean: lean(ch, 0.14), tilt: tilt(ch, 0.07 * Math.sin(t * 3.5)),
    puff: true, ...feathers(ch, 0.15, 30), ...loose(ch, { bibi: { tail: -0.3, tailCurl: 0.3, ears: -0.2 }, mimi: { ears: -0.1 } }),
  };
};

export const hug = (ch, t) => ({
  // Arms cross the chest; ZIPP's are too short and straight to, so they stay on their own side.
  contacts: both((i, side) => touch("chest", [0, ch.id === "zipp" ? (i ? 8 : 4) : i ? 6 : -6, 7], { side: ch.id === "zipp" ? side : -side })),
  elbow: elbows(1.5, 0.4, 0.4), nod: nod(ch, 0.08), tilt: tilt(ch, 0.34 + 0.03 * Math.sin(t * 3)),
  ...squash(ch, 0.9, 0.93), lean: lean(ch, -0.05), blink: 0.9, mouth: "smile",
  // Knees and toes turn in: the whole body curls round what it holds.
  feet: rest(ch).map(([x, y, z]) => [x * 0.55, y, z]),
  ...feathers(ch, 0.55, 50), ...loose(ch, { bibi: { tail: -0.1, tailCurl: 0.9, ears: 0.6 }, mimi: { ears: 0.75 } }),
});

export const scheme = (ch, t) => ({
  contacts: both((i) => touch("belly", [Math.sin(t * 14) * 4 * (i ? -1 : 1), ch.id === "pipo" ? -7 : 8, 8])),
  shoulder: both(() => [0, -0.09 * unitHeight(ch), 0]), elbow: elbows(1.9, 0.1, 0.7),
  nod: nod(ch, 0.15, -0.14), tilt: tilt(ch, 0.24), lean: lean(ch, 0.26), mouth: "smirk", headYaw: 0.35,
  ...squash(ch, 0.82, 1.17), crouch: 1, roll: 0.07,
  feet: rest(ch).map(([x, y, z]) => [x * 1.7, y, z]),
  ...feathers(ch, 0.45, 66), ...loose(ch, { bibi: { tail: 0.55, tailCurl: -0.9, ears: -0.3 }, mimi: { ears: -0.2 } }),
});

// `open` is 1 with the hands wide apart and 0 where they meet. Seen from the front they part
// sideways; in profile one goes high and one low, so the gap still shows.
export const clap = (ch, t, open, yaw = 0) => ({
  contacts: both((i) => {
    const profile = Math.abs(Math.sin(yaw)), near = i === (Math.sin(yaw) > 0 ? 0 : 1);
    return touch("chest", [0, 4, 9], { reach: [Math.abs(Math.cos(yaw)), -0.12 + (near ? (["toro", "pipo"].includes(ch.id) ? -0.1 : -0.55) : 0.9) * profile, 0.3 + 0.6 * profile], open });
  }),
  elbow: elbows(0.4 + open, 0.5), ...squash(ch, 1 + 0.05 * open), tilt: tilt(ch, 0.06 * Math.sin(t * 6)),
  nod: nod(ch, -0.02), mouth: "grin", ...feathers(ch, 0.5 + 0.5 * open, 8 + 40 * (1 - open)),
});

export const fear = (ch, t) => {
  // Shivers come in beats, and now and then the breath is held: everything stops but the eyes.
  const held = window01(t % 2.1, 1.3, 1.62, 0.07, 0.09), beat = 0.45 + 0.55 * Math.abs(Math.sin(t * 7));
  const shake = Math.sin(t * 48) * beat * (1 - held);
  const glance = clamp(Math.sin(t * 4.2) * 4, -1, 1);
  return {
    contacts: both((i) => touch("mouth", [6 + 1.5 * shake * (i ? 1 : -1), 6 + 1.5 * shake, 2])),
    elbow: elbows(-0.2, 1.2, 0.3), nod: nod(ch, 0.05 - 0.03 * held, 0.16), mouth: held > 0.5 ? "flat" : "wobble",
    look: [0.9 * glance, -0.15 * held],
    ...squash(ch, 0.87 + 0.025 * shake + 0.035 * held), lean: lean(ch, -0.15), tilt: tilt(ch, -0.1 + 0.05 * shake),
    lift: -0.09 * unitHeight(ch), crouch: 1,
    // Recoiling: the whole body tips away and one foot comes off the ground.
    roll: -0.17 + 0.055 * shake,
    feet: rest(ch).map(([x, y, z], i) => (i ? [x * 2.1, y - (0.34 + 0.04 * shake) * unitHeight(ch), z + 0.2 * unitHeight(ch)] : [x * 0.4, y, z])),
    ...feathers(ch, 0.2, 45 + 8 * shake),
    ...loose(ch, { bibi: { ears: 0.95 + 0.08 * shake, tail: -0.45 + 0.08 * shake, tailCurl: -1 }, mimi: { ears: 0.92 + 0.08 * shake } }),
    ...(ch.id === "toro" && { retract: 0.3 + 0.05 * held }),
    ...(ch.id === "zipp" && { antenna: 0.5 * shake }),
  };
};

export const yawn = (ch, t, k) => ({
  contacts: [reach(0.55, -0.85, -0.45, { shrug: 0.25 }), touch("mouth", [3, 9, 7])],
  elbow: elbows(0.8, 0.2), mouth: "yawn", blink: k > 0.45 ? 1 : 0,
  ...squash(ch, 1.09, 0.95), lean: lean(ch, -0.12), tilt: tilt(ch, -0.16), nod: nod(ch, 0.02, 0.1),
  ...feathers(ch, 0.6, 20), ...loose(ch, { bibi: { ears: 0.5 }, mimi: { ears: 0.6 } }),
});

// One stomp: the foot goes up, hangs, and comes down hard; the body rings after the hit.
export const STOMP = { period: 0.6, hit: 0.7 };
export const angry = (ch, d) => {
  const p = (d / STOMP.period) % 1, up = p < STOMP.hit - 0.12 ? ease.outQuad(p / (STOMP.hit - 0.12)) : p < STOMP.hit ? 1 - ease.inQuad((p - STOMP.hit + 0.12) / 0.12) : 0;
  // Seconds since the last hit (none before the first).
  const since = (((p - STOMP.hit + 1) % 1) * STOMP.period), ring = d < STOMP.hit * STOMP.period ? 0 : Math.exp(-9 * since) * Math.cos(24 * since);
  const height = unitHeight(ch);
  // The foot kicks out sideways as it rises, or the belly would hide it.
  const feet = rest(ch).map(([x, y, z], i) => (i ? [x * (1.25 + 1.1 * up), y - 0.55 * height * up, z + 0.12 * height * up] : [x * 1.25, y, z]));
  // Fists held short of full reach, so the elbows stick out past the body. KOKO has wings.
  const contacts = both(() => (ch.id === "koko" ? touch("hip", [0, 0, 8]) : reach(0.62, 0.78, 0.15, { shrug: 0.05, extent: ch.id === "pipo" ? 1 : 0.7 })));
  return {
    contacts, elbow: ch.id === "koko" ? elbows(2, -0.3, 0.75) : elbows(3, -0.45, 0.75), fist: ch.id !== "koko" && ch.id !== "pipo",
    ...squash(ch, 0.93 + 0.05 * up - 0.13 * ring), lift: Math.max(0, -ring) * 0.16 * height, roll: -0.07 * up,
    lean: lean(ch, 0.2 + 0.08 * ring), nod: nod(ch, 0.1 + 0.06 * ring, -0.14), tilt: tilt(ch, 0.05 * Math.sin(d * 22) + 0.08 * ring),
    feet, mouth: "grit",
    ...feathers(ch, 0.1 + 0.25 * Math.abs(ring), 66),
    ...(ch.id === "bruno" && { puff: true, flap: 30 * ring }),
    ...loose(ch, { bibi: { ears: -0.25 + 0.5 * ring, tail: -0.35 + 0.3 * ring }, mimi: { ears: -0.1 + 0.5 * ring } }),
    ...(ch.id === "koko" && { hairs: 1 - ring }), ...(ch.id === "pipo" && { crest: ring }), ...(ch.id === "zipp" && { antenna: ring }),
  };
};

export const laugh = (ch, t) => {
  // Fold over the belly, then throw the head back.
  const p = Math.sin(t * 5), fold = Math.max(p, 0), back = Math.max(-p, 0), shake = Math.abs(Math.sin(t * 13));
  return {
    contacts: both(() => touch("belly", ch.id === "zipp" ? [3, 10, 4] : [5, 0, 7])),
    elbow: elbows(1.9, -0.2, 0.75), mouth: "grin", blink: 1,
    ...squash(ch, 1 - 0.1 * fold + 0.07 * back), lean: lean(ch, 0.24 * p), lift: 5 * shake,
    nod: nod(ch, 0.18 * fold, 0.14 * back - 0.1 * fold), tilt: tilt(ch, -0.26 * back + 0.14 * fold + 0.04 * Math.sin(t * 13)),
    roll: 0.2 * p,
    feet: rest(ch).map(([x, y, z], i) => (i === (p > 0 ? 0 : 1) ? [x * 2.4, y - 0.3 * unitHeight(ch) * Math.abs(p), z] : [x, y, z])),
    ...feathers(ch, 0.3, 50), ...loose(ch, { bibi: { tail: 0.2 * Math.sin(t * 13) }, mimi: { ears: 0.3 * fold } }),
    ...(ch.id === "pipo" && { beak: 0.25 + 0.55 * shake }),
  };
};

// Arms thrown out in a V, clear of head and ears, waving out of step while the body bounces.
export const cheer = (ch, t, hop, k) => ({
  contacts: both((i) => {
    // The long-eared ones open their V lower and wider, under the ears and past the cheeks.
    const [rise, shrug, sway] = ch.id === "koko" ? [0.95, 0.35, 0.2] : ch.id === "bibi" || ch.id === "mimi" ? [0.5, 0.2, 0.15] : [0.74, 0.35, 0.2];
    const angle = rise + sway * Math.sin(t * (i ? 13 : 10.5) + i * 2.1);
    return reach(Math.cos(angle), -Math.sin(angle), 0.02, { shrug });
  }),
  elbow: elbows(0.9), mouth: "grin", lift: 34 * hop * k,
  // Never squashed below standing height: the head stays up.
  ...squash(ch, 1.035 + 0.075 * hop), feet: rest(ch).map(([x, y, z]) => [x * (1.15 + 0.2 * hop), y, z]),
  ...feathers(ch, 1, 10), ...loose(ch, { bibi: { tail: -0.3 + 0.15 * Math.sin(t * 9), ears: -0.2 + 0.2 * hop }, mimi: { ears: -0.2 + 0.25 * (1 - hop) } }),
});

// The arm on the side pointed at; in full profile, the near arm.
export const point = (ch, dx, yaw) => {
  const way = Math.sign(dx) || 1, sin = Math.sin(yaw);
  const i = Math.abs(sin) > 0.85 ? (sin > 0 ? 0 : 1) : way > 0 ? 1 : 0;
  const contacts = [null, null];
  // ZIPP's arm goes out below its screen, level rather than rising.
  contacts[i] = { dir: [Math.cos(yaw) * way, ch.id === "zipp" ? 0.02 : -0.14, sin * way], thrust: 0.32, under: true };
  return {
    contacts, elbow: elbows(0), look: [way, -0.1], headYaw: 0.45 * way * Math.cos(yaw), mouth: "O",
    lean: lean(ch, 0.14 * way * sin), roll: 0.07 * way * Math.cos(yaw), tilt: tilt(ch, 0.1 * way),
    ...feathers(ch, 0.35, 0),
  };
};

export const rumble = (ch, t, k) => ({
  contacts: [null, touch("belly", [Math.cos(t * 9) * 7, Math.sin(t * 9) * 7, 6])],
  elbow: elbows(1.2, 0, 0.5), roll: 0.05 * Math.sin(t * 25) * k, tilt: tilt(ch, 0.16 * k), look: [0.2, k],
  nod: nod(ch, 0.08 * k, -0.04 * k), mouth: "wavy",
});

export const think = (ch, t) => ({
  contacts: [null, touch("temple", [Math.sin(t * 12) * 5, Math.cos(t * 12) * 3, 6])],
  elbow: elbows(1.4, 0, 0.6), tilt: tilt(ch, -0.16), look: [-0.4, -0.7], mouth: "wavy", ...feathers(ch, 0.1, 40),
});

export const puff = (ch) => ({
  puff: true, contacts: both(() => touch("cheek", [7, 7, 4])), elbow: elbows(1.6, 0.1, 0.7), nod: nod(ch, 0.04),
  ...feathers(ch, 0.2, 45),
});

// `p` 0..1: breath in, long breath out, rest.
export const relief = (ch, p) => {
  const full = Math.sin(Math.PI * clamp(p / 0.4)) * 0.5, out = clamp((p - 0.3) / 0.5), down = out * out * (3 - 2 * out);
  return {
    ...squash(ch, 1 + 0.12 * full - 0.07 * down), tilt: tilt(ch, 0.1 * down - 0.08 * full), nod: nod(ch, 0.07 * down - 0.05 * full), lean: lean(ch, 0.05 * down),
    blink: p > 0.25 && p < 0.8 ? 1 : 0.35 * down, mouth: p < 0.25 ? "O" : "smile",
    ...feathers(ch, 0.25, 12), ...loose(ch, { bibi: { ears: 0.4 * down, tail: 0.3 * down }, mimi: { ears: 0.5 * down } }), ...(ch.id === "zipp" && { antenna: 0.5 * down }),
  };
};

export const shy = (ch, d) => {
  const draw = Math.sin(d * 5);
  return {
    contacts: both(() => touch("belly", [2, 6, 10])), elbow: elbows(0.9, 0.5), headYaw: -0.4, look: [-0.8, 0.5], nod: nod(ch, 0.1), tilt: tilt(ch, 0.2),
    ...squash(ch, 0.95), roll: 0.03 * draw, mouth: "wavy", blink: Math.max(0, Math.sin(d * 2.3) - 0.75) * 3,
    feet: rest(ch).map(([x, y, z], i) => (i ? [x * 0.9 + 0.09 * unitHeight(ch) * draw, y, z + 0.12 * unitHeight(ch)] : [x * 0.8, y, z])),
    ...feathers(ch, 0.15, 40), ...loose(ch, { bibi: { ears: 0.6, tail: 0.5, tailCurl: 0.7 }, mimi: { ears: 0.7 } }),
  };
};

export const droop = (ch, depth) => ({
  ...squash(ch, 1 - 0.1 * depth), nod: nod(ch, 0.16 * depth, -0.05 * depth), tilt: tilt(ch, 0.12 * depth), lean: lean(ch, 0.12 * depth), mouth: "frown", look: [0, 0.8 * depth],
  hands: ch.pose.hands.map(([x, y, z]) => [x * (1 - 0.25 * depth), y + 0.12 * unitHeight(ch) * depth, z + 14 * depth]),
  ...feathers(ch, 0.35, 8), ...loose(ch, { bibi: { ears: 0.9 * depth, tail: 0.6 * depth, tailCurl: 0.9 * depth }, mimi: { ears: 0.95 * depth } }),
  ...(ch.id === "koko" && { hairs: -0.6 * depth }), ...(ch.id === "pipo" && { crest: -0.6 * depth }), ...(ch.id === "zipp" && { antenna: 0.9 * depth }),
});

// `calm` 0..1: breaths get slower and smaller.
export const pant = (ch, t, calm) => {
  const breath = Math.sin(t * 11 - calm * 4), size = 1 - 0.65 * calm;
  return {
    ...squash(ch, 0.93 + 0.05 * breath * size), lean: lean(ch, 0.2 * size + 0.04), nod: nod(ch, 0.1 * size + 0.03 * breath * size), mouth: breath > 0 ? "O" : "wobble",
    contacts: both(() => touch("hip", [0, 6, 14])), elbow: elbows(1.4, 0.2), crouch: 0.6 * size, tilt: tilt(ch, 0.05 * breath * size),
    ...feathers(ch, 0.2, 40), ...loose(ch, { bibi: { ears: 0.5, tail: 0.3 }, mimi: { ears: 0.5 } }),
  };
};

export const push = (ch, d, side, pull, rate, yaw) => {
  // Gather, then heave: slow to load, quick to spend.
  const p = (d * rate) % 1, heave = p < 0.55 ? -0.35 * ease.inOutSine(p / 0.55) : -0.35 + 1.35 * ease.outQuad((p - 0.55) / 0.45), into = side * (pull ? -1 : 1);
  const facing = Math.sin(yaw) * side;
  return {
    contacts: both(() => ({ dir: [side * Math.cos(yaw), 0.05, side * Math.sin(yaw)], extent: pull ? 0.98 : 0.8 + 0.18 * clamp(heave), under: true })), elbow: elbows(0.6, 0.6),
    lean: lean(ch, Math.sign(facing || 1) * (pull ? -1 : 1) * (0.14 + 0.08 * heave)), roll: Math.abs(facing) < 0.25 ? into * 0.1 : 0, crouch: 0.8, ...squash(ch, 0.92 + 0.05 * heave), nod: nod(ch, 0.06),
    puff: heave > 0.2, mouth: "grit", tilt: tilt(ch, 0.05 * Math.sin(d * 23) * clamp(heave)),
    ...feathers(ch, 0.4, 20), ...loose(ch, { bibi: { ears: 0.3, tail: 0.2 }, mimi: { ears: 0.4 } }),
  };
};

export const sit = (ch, t) => ({
  feet: rest(ch).map(([x, , z]) => [x * 1.1, -0.2 * unitHeight(ch), z + 0.8 * unitHeight(ch)]), lift: -(LEGS[ch.id] ? Math.abs(LEGS[ch.id].hip[1]) * 0.78 : 0.1 * unitHeight(ch)), lean: lean(ch, -0.08),
  sy: 1 + 0.015 * Math.sin(t * 2.2), ...feathers(ch, 0.3, 14),
});
