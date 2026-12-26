// The end card every episode closes with, in two layouts of their own: landscape (the
// platform's buttons are under the video) and Shorts (they cover the right and the bottom).
//   endcard({ gag, guest, variant, duration })          landscape, 5 s
//   endcardVertical({ gag, guest, variant, duration })  portrait, 3 s
// `gag` is a key of GAGS, or an object of the same shape ({ id, guests, variants, play }) for a
// joke only this episode has. Gag, guest and variant make the card's signature; the same one
// may come back only after COOLDOWN other episodes, the same gag only after NEARBY. `npm run
// new` hands out the next card, `npm test` checks. World coordinates are screen pixels.
import { clamp, ease, kf, lerp } from "../engine/math.js";
import { cloud, chestnutTree, grass, hills, fill } from "../assets/environments/kit.js";
import { channelLogo, channelName, icon, iconLabel, pointer } from "../assets/brand/channel.js";
import { scene } from "./director.js";
import { A } from "./acts.js";
import { C } from "./comedy.js";

// Share of a Short that the platform's own buttons cover.
export const SHORTS_COVERED = { bottom: 0.2, right: 0.15 };

export const LAYOUTS = {
  landscape: {
    width: 1920, height: 1080, floor: 925, horizon: 780, r: 78, label: 50, labelDy: 132,
    title: { x: 960, y: 140, size: 168 },
    logo: { x: 190, y: 885, r: 150 },
    icons: [["like", 600, 350], ["subscribe", 960, 350], ["share", 1320, 350]],
    pops: [0.7, 1.1, 1.5],
    bruno: { x: 780, scale: 1, yaw: -0.25, side: -1 }, bibi: { x: 1140, scale: 1.15, yaw: -0.5 }, guest: { x: 1530, scale: 1 },
    arrows: [[625, 1000, Math.PI / 2], [1045, 1000, Math.PI / 2]],
  },
  portrait: {
    width: 1080, height: 1920, floor: 1390, horizon: 1190, r: 80, label: 50, labelDy: 134,
    title: { x: 459, y: 330, size: 138, stacked: true },
    icons: [["subscribe", 160, 640], ["like", 459, 640], ["share", 758, 640]],
    pops: [0.4, 0.65, 0.9],
    bruno: { x: 235, scale: 1.3, yaw: 0.25, side: 1 }, bibi: { x: 670, scale: 1.5, yaw: 0.55 }, guest: { x: 462, scale: 1.1 },
    arrows: [[430, 1465, Math.PI / 2], [860, 1040, 0]],
  },
};

// One straight arm (`side` -1 screen-left, 1 right) jabs at something under the picture, the
// other hand on the hip; body, head and eyes all go down with it.
const pointDown = (side) => (ch, t) => {
  const jab = 0.5 + 0.5 * Math.sin(t * 8), arm = { dir: [side * 0.8, 0.85, 0.2], thrust: 0.2 + 0.25 * jab }, rest = { mark: "hip", off: [4, -8, 10] };
  return {
    contacts: side < 0 ? [arm, rest] : [rest, arm], elbow: [[-2.2, -0.2, 0.6], [2.2, -0.2, 0.6]],
    look: [side * 0.4, 0.9], nod: [side * 0.06 * ch.height, (0.05 + 0.04 * jab) * ch.height, 0], roll: side * (0.09 + 0.03 * jab), tilt: side * 0.12,
    sy: 0.97 - 0.03 * jab, mouth: "grin",
  };
};
// Scratching the head, with a slow bear's arm.
const puzzle = () => Object.assign(A.think(), { timing: { rise: 0.55, overshoot: 0 } });
const pointUp = (ch, t) => {
  const contacts = [null, { dir: [0.65, -1, 0.15], thrust: 0.2 + 0.1 * Math.sin(t * 9) }];
  return { contacts, look: [0, -1], tilt: -0.1, ...(ch.id === "koko" && { spread: [0.35, 0.35], bend: [0, 0] }) };
};

/**
 * Closing gags. `guests` are the characters that can play one (the first is the default,
 * none: only BRUNO and BIBI). `play(stage)` gets the layout, the guest and the beat `at`
 * seconds with `k` = its share of the landscape length, and returns what to add: `bruno`,
 * `bibi` ({ watch, face, yaw, acts }), `cast`, `sfx`, `things` and `icon(i, t)` (offset, turn,
 * scale). `variants` (1 when absent): how many ways to play it, `variant` which one.
 */
export const GAGS = {
  // The guest swoops in, bites the last icon, tugs it loose and is gone; BRUNO cannot work it out.
  steal: {
    guests: ["pipo"],
    variants: 2,
    play({ parts, guest, at, k, duration, variant }) {
      const taken = 2 - variant, { floor, r } = parts, [, ix, iy] = parts.icons[taken];
      const enter = at - 0.55, grab = at + 0.2 * k, tug = grab + 0.2 * k, lift = tug + 0.2 * k, gone = grab + 1.05 * k;
      // Beside the icon, beak on its rim: clear of the name above and the word below.
      const bite = ix + r + 62, hold = floor - iy - 82, off = parts.width + 250;
      const x = [[enter, off], [grab, bite, "outQuad"], [tug, bite + 34, "inOutSine"], [lift, bite + 6, "inOutSine"], [gone, off, "inQuad"]];
      const air = [[enter, hold + 190], [grab, hold, "inOutSine"], [lift, hold - 10, "inOutSine"], [gone, hold + 90, "inQuad"]];
      return {
        cast: [{ who: guest, scale: 1.8, x, y: floor, air, from: enter, to: gone, z: floor + 100, yaw: -0.8, face: [[0, "happy"], [grab, "smug"]] }],
        icon: (i, t) => (i === taken && t >= grab ? { dx: kf(t, x) - bite, dy: hold - kf(t, air), rot: 0.14 * Math.sin((t - grab) * 16) * clamp((t - grab) / 0.2), gone: t >= gone } : null),
        things: { gap: () => [ix, iy, r * 2, r * 2] },
        bruno: { watch: [[at - 0.2, guest], [gone, "gap"]], face: [[grab + 0.1, "surprised"], [gone, "confused"]], yaw: [[at, parts.bruno.yaw], [grab + 0.2, 0.55]], acts: [[grab + 0.1, Math.min(grab + 1.2, gone + 0.15), C.take(16)], [gone, duration + 1, puzzle()]] },
        bibi: { watch: [[enter + 0.2, guest]], yaw: [[at, parts.bibi.yaw], [grab + 0.2, 0.55]], acts: [[gone - 0.1 * k, duration + 1, A.laugh()]] },
        sfx: [[enter + 0.1, "pipo_tweet", { gain: 0.7 }], [grab, "n_squeak"], [lift, "n_whoosh", { gain: 0.6 }], [gone, "bruno_hmm", { gain: 0.6 }], [gone + 0.1, "bibi_giggle", { gain: 0.6 }]],
      };
    },
  },
  // An icon drops, bounces off BRUNO's belly and hangs crooked ever after.
  belly: {
    guests: [],
    variants: 3,
    play({ parts, at, k, duration, variant }) {
      const { floor, r } = parts, [, ix, iy] = parts.icons[variant], { x, scale } = parts.bruno;
      const drop = at + 0.3 * k, hit = drop + 0.4 * k, back = hit + 0.5 * k;
      const dx = x - 104 * scale - r * 0.7 - ix, dy = floor - 122 * scale - iy;
      return {
        icon: (i, t) => i === variant && {
          dx: kf(t, [[drop, 0], [hit, dx, "inQuad"], [back, 0, "outQuad"]]),
          dy: kf(t, [[drop, 0], [hit, dy, "inQuad"], [back, 0, "outQuad"]]),
          rot: t < drop ? 0.12 * Math.sin((t - at) * 30) * clamp((t - at) / 0.1) : t < back ? kf(t, [[drop, 0], [back, 0.4 - Math.PI * 2]]) : 0.4 + 0.3 * Math.exp(-4 * (t - back)) * Math.sin((t - back) * 14),
        },
        things: { stray: (t) => [kf(t, [[drop, ix], [hit, ix + dx], [back, ix]]), kf(t, [[drop, iy], [hit, iy + dy, "inQuad"], [back, iy, "outQuad"]]), r * 2, r * 2] },
        bruno: { watch: [[at, "stray"]], face: [[at + 0.1, "surprised"], [back, "happy"]], yaw: [[at, parts.bruno.yaw], [drop, -0.5]], acts: [[hit, hit + 0.8, C.squash(0.2, null)], [back + 0.2, duration + 1, A.pose({ tilt: 0.24 })]] },
        bibi: { watch: [[at, "stray"]], face: [[drop, "surprised"], [back, "happy"]], acts: [[back, duration + 1, A.laugh()]] },
        sfx: [[drop, "whistle_down", { gain: 0.5 }], [hit, "n_spring", { gain: 1.2 }], [back, "n_tick"], [back + 0.1, "bibi_giggle", { gain: 0.6 }]],
      };
    },
  },
  // The guest hurries in to help and proudly points the wrong way: up.
  wrongway: {
    guests: ["mimi", "koko", "zipp"], // TORO is too slow to hurry in
    play({ parts, guest, at, k, duration }) {
      const spot = parts.guest.x, enter = at - 0.8, there = at + 0.3 * k, seen = there + 0.4 * k;
      return {
        cast: [{ who: guest, scale: parts.guest.scale, x: [[enter, parts.width + 170], [there, spot, "outQuad"]], y: parts.floor + 55, from: enter, z: parts.floor + 60, yaw: [[there - 0.1, -1.1], [there + 0.15, 0]], face: "happy", acts: [[there, duration + 1, pointUp]] }],
        things: { sky: () => [spot, -500, 200, 200] },
        bruno: { watch: [[enter + 0.3, guest], [seen, "sky"]], face: [[seen + 0.1, "confused"]], acts: [[seen + 0.2, duration + 1, puzzle()]] },
        bibi: { watch: [[enter + 0.2, guest], [seen + 0.1, "sky"]], face: [[seen, "surprised"]], acts: [[seen + 0.1, seen + 1, C.eyePop()]] },
        sfx: [[there + 0.1, "n_chime", { gain: 0.8 }], [seen + 0.2, "bruno_hmm", { gain: 0.7 }]],
      };
    },
  },
  // One icon after another spins like a coin; BRUNO follows them all and goes giddy himself.
  dizzy: {
    guests: [],
    variants: 3,
    play({ parts, at, k, duration, variant }) {
      // Left to right, right to left, or from the middle out. `order[i]`: when icon i starts.
      const order = [[0, 1, 2], [2, 1, 0], [1, 0, 2]][variant];
      const starts = order.map((n) => at + n * 0.3 * k), giddy = at + 1.1 * k, turn = parts.icons.map(([, x], i) => [starts[i], x]).sort((a, b) => a[0] - b[0]);
      return {
        icon: (i, t) => ({ rot: Math.PI * 2 * kf(t, [[starts[i], 0], [starts[i] + 0.9 * k, 2, "inOutSine"]]) }),
        things: { wheel: (t) => [kf(t, turn), parts.icons[0][2], 160, 160] },
        bruno: { watch: [[at, "wheel"]], face: [[at + 0.1, "surprised"], [giddy, "confused"]], acts: [[giddy, duration + 1, A.dizzy()]] },
        bibi: { watch: [[at, "wheel"], [giddy, "bruno"]], acts: [[giddy + 0.1, duration + 1, A.laugh()]] },
        sfx: [...turn.map(([t], i) => [t, "n_whoosh", { gain: 0.6, rate: 1 + i * 0.12 }]), [giddy, "stars", { gain: 0.6 }], [giddy + 0.2, "bibi_giggle", { gain: 0.6 }]],
      };
    },
  },
  // An icon shrinks shyly; BRUNO bends down to see where it went, and it pops back huge.
  boo: {
    guests: [],
    variants: 3,
    play({ parts, at, k, duration, variant }) {
      const [, ix, iy] = parts.icons[variant], { r } = parts, tiny = at + 0.55 * k, pop = at + 1.15 * k, side = Math.sign(ix - parts.bruno.x) || 1;
      return {
        icon: (i, t) => i === variant && { scale: kf(t, [[at, 1], [tiny, 0.3], [pop - 0.08, 0.24], [pop, 1.4, "outBack"], [pop + 0.35, 1.12]]), rot: t < pop ? 0.1 * Math.sin((t - at) * 26) * clamp((t - at) / 0.1) : 0.16 * Math.exp(-5 * (t - pop)) * Math.sin((t - pop) * 26) },
        things: { shy: () => [ix, iy, r * 2, r * 2] },
        bruno: { watch: [[at, "shy"]], face: [[at + 0.1, "confused"], [pop, "surprised"]], yaw: [[at, parts.bruno.yaw], [tiny, 0.4 * side]], acts: [[at + 0.2, pop - 0.05, A.lean(0.16)], [pop, Math.min(pop + 1.2, duration + 1), C.take(22)]] },
        bibi: { watch: [[at, "shy"], [pop + 0.2, "bruno"]], face: [[at, "smug"], [pop, "happy"]], acts: [[pop + 0.15, duration + 1, A.laugh()]] },
        sfx: [[at, "n_squeak", { gain: 0.7 }], [tiny, "n_tick", { gain: 0.7 }], [pop, "n_spring", { gain: 1.2 }], [pop + 0.25, "bibi_giggle", { gain: 0.6 }]],
      };
    },
  },
  // Two icons leapfrog into each other's place and look innocent; BRUNO is sure he saw something.
  swap: {
    guests: [],
    variants: 3,
    play({ parts, at, k, duration, variant }) {
      const [a, b] = [[0, 2], [0, 1], [1, 2]][variant], go = at + 0.2 * k, there = at + 0.95 * k, span = parts.icons[b][1] - parts.icons[a][1];
      const leap = (t) => clamp((t - go) / (there - go));
      return {
        icon: (i, t) => (i === a || i === b) && { dx: (i === a ? 1 : -1) * span * ease.inOutSine(leap(t)), dy: (i === a ? -1 : 0.45) * 190 * Math.sin(Math.PI * leap(t)), rot: (i === a ? 1 : -1) * Math.PI * 2 * ease.inOutSine(leap(t)) + 0.12 * Math.sin((t - at) * 30) * clamp((t - at) / 0.1) * (t < go ? 1 : 0) },
        things: { leaper: (t) => [parts.icons[a][1] + span * ease.inOutSine(leap(t)), parts.icons[a][2] - 190 * Math.sin(Math.PI * leap(t)), 160, 160] },
        bruno: { watch: [[at, "leaper"], [there + 0.5 * k, "bibi"]], face: [[go, "surprised"], [there + 0.2, "confused"]], yaw: [[at, parts.bruno.yaw], [there, 0.35]], acts: [[there + 0.15 * k, duration + 1, puzzle()]] },
        bibi: { watch: [[at, "leaper"], [there + 0.2, "bruno"]], face: [[go, "happy"]], acts: [[there + 0.2 * k, duration + 1, A.laugh()]] },
        sfx: [[go, "n_whoosh", { gain: 0.7 }], [there, "n_pop"], [there + 0.05, "n_pop", { gain: 0.7, rate: 1.2 }], [there + 0.3 * k, "bruno_hmm", { gain: 0.7 }], [there + 0.35 * k, "bibi_giggle", { gain: 0.6 }]],
      };
    },
  },
};

// A quiet lawn of our own, so the lettering and the icons stay the loudest thing on screen.
const backdrop = ({ width, height, horizon }) => ({
  id: "endcard",
  back({ c }, t) {
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#bfe6f3"); sky.addColorStop(1, "#fff0cf");
    fill(c, -40, -40, width + 80, height + 80, sky);
    cloud(c, width * 0.1 + t * 7, height * 0.33, 1); cloud(c, width * 0.9 - t * 6, height * 0.27, 1.2);
    hills(c, horizon - 60, "#cfe3a9", 5, 170);
    hills(c, horizon + 10, "#bbd891", 19, 90);
    chestnutTree(c, width - 90, horizon + 40, 0.85, t);
    grass(c, horizon);
  },
  front() {},
});

/** What an audience would call "the same ending". */
export const signatureOf = ({ gag, guest, variant = 0 }) => {
  const joke = typeof gag === "object" ? gag : GAGS[gag];
  return [typeof gag === "object" ? `own:${gag.id}` : gag, guest ?? joke?.guests?.[0] ?? "-", variant].join("/");
};

function build(parts, { gag, guest, variant = 0, duration, portrait }) {
  const joke = typeof gag === "object" ? { guests: [], ...gag } : GAGS[gag];
  if (typeof gag === "object" && !gag.id) throw new Error("end card: a gag of your own needs an id");
  if (joke && !(variant >= 0 && variant < (joke.variants ?? 1))) throw new Error(`end card: "${gag.id ?? gag}" has ${joke.variants ?? 1} variant(s), not number ${variant}`);
  if (!joke) throw new Error(`end card: unknown gag "${gag}" (${Object.keys(GAGS).join(", ")})`);
  guest ??= joke.guests[0];
  if (guest && !joke.guests.includes(guest)) throw new Error(`end card: "${gag}" is played by ${joke.guests.join(", ") || "BRUNO and BIBI alone"}, not ${guest}`);
  const at = duration * 0.56, k = (duration - at) / 2.2;
  const play = joke.play({ parts, guest, at, k, duration, variant });
  const { floor } = parts, down = [parts.width / 2, parts.height + 600, 100, 100];
  // The host points until the gag starts, then belongs to it.
  const host = (who, point) => {
    const own = play[who] ?? {};
    return {
      // BIBI's tail tucks behind BRUNO.
      who, x: parts[who].x, y: floor, scale: parts[who].scale, z: floor - (who === "bibi" ? 1 : 0), yaw: own.yaw ?? parts[who].yaw,
      watch: [[0, "below"], ...(own.watch ?? [])], face: [[0, "normal"], [at, "happy"], ...(own.face ?? [])].sort((a, b) => a[0] - b[0]),
      acts: [[0.35, at, point], ...(own.acts ?? [])],
    };
  };
  const built = scene({
    id: portrait ? "end-vertical" : "end",
    duration,
    set: backdrop(parts),
    deep: { look: "summerMorning" },
    motion: 3,
    surface: "grass",
    transitionIn: "iris",
    music: [[0.1, "party", 118, { fadeOut: 0.6 }]],
    cast: [host("bruno", pointDown(parts.bruno.side)), host("bibi", portrait ? A.point(1) : pointDown(-1)), ...(play.cast ?? [])],
    things: { below: () => down, ...play.things },
    under: ({ c, t }) => {
      const { x, y, size, stacked } = parts.title;
      channelName(c, x, y, size, { stacked, scale: ease.outBack(clamp((t - 0.1) / 0.45)) * (1 + 0.008 * Math.sin(t * 3)) });
      if (parts.logo) channelLogo(c, parts.logo.x, parts.logo.y, parts.logo.r * ease.outBack(clamp((t - 0.25) / 0.45)) + 0.01);
    },
    over: ({ c, t }) => {
      for (const [x, y, angle] of parts.arrows) {
        const bob = 9 * Math.sin(t * 8), size = ease.outBack(clamp((t - 0.5) / 0.3));
        if (t > 0.5) pointer(c, x + Math.cos(angle) * bob, y + Math.sin(angle) * bob, angle, size);
      }
      parts.icons.forEach(([id, x, y], i) => {
        if (t <= parts.pops[i]) return;
        const pop = ease.outBack(clamp((t - parts.pops[i]) / 0.28));
        const { dx = 0, dy = 0, rot = 0, scale = 1, gone = false } = play.icon?.(i, t) || {};
        iconLabel(c, id, x, y + parts.labelDy, parts.label * lerp(0.6, 1, Math.min(pop, 1)));
        if (!gone) icon(c, id, x + dx, y + dy, parts.r, { rot, scale: pop * scale });
      });
    },
    sfx: [...parts.pops.map((t, i) => [t, "n_pop", { gain: 1, rate: 1 + i * 0.12 }]), ...(play.sfx ?? [])].filter(([t]) => t < duration),
    shots: [{ t: 0, x: parts.width / 2, y: parts.height / 2, zoom: 1920 / parts.width, see: ["bruno", "bibi"], v: { x: parts.width / 2, w: parts.width, anchor: 880 / 1920 } }],
  });
  return { ...built, endcard: { gag: gag.id ?? gag, guest, variant, signature: signatureOf({ gag, guest, variant }) } };
}

export const endcard = ({ duration = 5, ...options }) => build(LAYOUTS.landscape, { duration, ...options });
export const endcardVertical = ({ duration = 3, ...options }) => build(LAYOUTS.portrait, { duration, ...options, portrait: true });

// Other episodes that must come between two uses of one card, and of one gag.
export const COOLDOWN = 12, NEARBY = 2;

/** Every card the gags can make. */
export const cards = () => Object.entries(GAGS).flatMap(([gag, { guests, variants = 1 }]) => (guests.length ? guests : [undefined]).flatMap((guest) => Array.from({ length: variants }, (_, variant) => ({ gag, ...(guest && { guest }), ...(variant && { variant }) }))));

/** Why the card of episode `id` repeats another, or null. `used`: [{ id, gag, signature }] in episode order. */
export function repeats(used, id) {
  const at = used.findIndex((c) => c.id === id);
  if (at < 0) return null;
  for (const [i, other] of used.entries()) {
    const apart = Math.abs(i - at) - 1;
    if (i === at) continue;
    if (other.signature === used[at].signature && apart < COOLDOWN) return `"${other.signature}" is also in ${other.id}`;
    if (other.gag === used[at].gag && apart < NEARBY) return `gag "${other.gag}" is also in ${other.id}, ${apart} episode(s) away`;
  }
  return null;
}

/** The card for the next episode: a gag not seen lately, in the way it was played longest ago. */
export function nextCard(used) {
  const recent = new Set(used.slice(-COOLDOWN).map((c) => c.signature)), near = new Set(used.slice(-NEARBY).map((c) => c.gag));
  const age = (test) => { const i = used.findLastIndex(test); return i < 0 ? Infinity : used.length - i; };
  const free = cards().filter((c) => !recent.has(signatureOf(c)) && !near.has(c.gag));
  if (!free.length) throw new Error("no end card is free: add a gag or a variant to GAGS in src/story/endcard.js");
  const rank = (c) => [age((u) => u.gag === c.gag), age((u) => u.signature === signatureOf(c))];
  return free.map((c) => ({ c, r: rank(c) })).sort((a, b) => (b.r[0] === a.r[0] ? (b.r[1] === a.r[1] ? 0 : b.r[1] - a.r[1]) : b.r[0] - a.r[0]))[0].c;
}
