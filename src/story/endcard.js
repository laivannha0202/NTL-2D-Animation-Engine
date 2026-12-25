// The end card every episode closes with, in two layouts of their own: landscape (the
// platform's buttons are under the video) and Shorts (they cover the right and the bottom).
//   endcard({ gag, guest, duration })          landscape, 5 s
//   endcardVertical({ gag, guest, duration })  portrait, 3 s
// `gag` is a key of GAGS. No two episodes share one: `npm run new` hands out the next unused,
// `npm test` checks. World coordinates are screen pixels in both layouts.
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
 * `bibi` ({ watch, face, yaw, acts }), `cast`, `sfx`, `things` and `icon(i, t)` (offset, turn).
 */
export const GAGS = {
  // The guest swoops in, bites the last icon, tugs it loose and is gone; BRUNO cannot work it out.
  steal: {
    guests: ["pipo"],
    play({ parts, guest, at, k, duration }) {
      const { floor, r } = parts, [, ix, iy] = parts.icons[2];
      const enter = at - 0.55, grab = at + 0.2 * k, tug = grab + 0.2 * k, lift = tug + 0.2 * k, gone = grab + 1.05 * k;
      // Beside the icon, beak on its rim: clear of the name above and the word below.
      const bite = ix + r + 62, hold = floor - iy - 82, off = parts.width + 250;
      const x = [[enter, off], [grab, bite, "outQuad"], [tug, bite + 34, "inOutSine"], [lift, bite + 6, "inOutSine"], [gone, off, "inQuad"]];
      const air = [[enter, hold + 190], [grab, hold, "inOutSine"], [lift, hold - 10, "inOutSine"], [gone, hold + 90, "inQuad"]];
      return {
        cast: [{ who: guest, scale: 1.8, x, y: floor, air, from: enter, to: gone, z: floor + 100, yaw: -0.8, face: [[0, "happy"], [grab, "smug"]] }],
        icon: (i, t) => (i === 2 && t >= grab ? { dx: kf(t, x) - bite, dy: hold - kf(t, air), rot: 0.14 * Math.sin((t - grab) * 16) * clamp((t - grab) / 0.2), gone: t >= gone } : null),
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
    play({ parts, at, k, duration }) {
      const { floor, r } = parts, [, ix, iy] = parts.icons[0], { x, scale } = parts.bruno;
      const drop = at + 0.3 * k, hit = drop + 0.4 * k, back = hit + 0.5 * k;
      const dx = x - 104 * scale - r * 0.7 - ix, dy = floor - 122 * scale - iy;
      return {
        icon: (i, t) => i === 0 && {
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
    play({ parts, at, k, duration }) {
      const starts = [0, 0.3, 0.6].map((d) => at + d * k), giddy = at + 1.1 * k;
      return {
        icon: (i, t) => ({ rot: Math.PI * 2 * kf(t, [[starts[i], 0], [starts[i] + 0.9 * k, 2, "inOutSine"]]) }),
        things: { wheel: (t) => [kf(t, parts.icons.map(([, x], i) => [starts[i], x])), parts.icons[0][2], 160, 160] },
        bruno: { watch: [[at, "wheel"]], face: [[at + 0.1, "surprised"], [giddy, "confused"]], acts: [[giddy, duration + 1, A.dizzy()]] },
        bibi: { watch: [[at, "wheel"], [giddy, "bruno"]], acts: [[giddy + 0.1, duration + 1, A.laugh()]] },
        sfx: [...starts.map((t, i) => [t, "n_whoosh", { gain: 0.6, rate: 1 + i * 0.12 }]), [giddy, "stars", { gain: 0.6 }], [giddy + 0.2, "bibi_giggle", { gain: 0.6 }]],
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

function build(parts, { gag, guest, duration, portrait }) {
  const joke = GAGS[gag];
  if (!joke) throw new Error(`end card: unknown gag "${gag}" (${Object.keys(GAGS).join(", ")})`);
  guest ??= joke.guests[0];
  if (guest && !joke.guests.includes(guest)) throw new Error(`end card: "${gag}" is played by ${joke.guests.join(", ") || "BRUNO and BIBI alone"}, not ${guest}`);
  const at = duration * 0.56, k = (duration - at) / 2.2;
  const play = joke.play({ parts, guest, at, k, duration });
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
        const { dx = 0, dy = 0, rot = 0, gone = false } = play.icon?.(i, t) || {};
        iconLabel(c, id, x, y + parts.labelDy, parts.label * lerp(0.6, 1, Math.min(pop, 1)));
        if (!gone) icon(c, id, x + dx, y + dy, parts.r, { rot, scale: pop });
      });
    },
    sfx: [...parts.pops.map((t, i) => [t, "n_pop", { gain: 1, rate: 1 + i * 0.12 }]), ...(play.sfx ?? [])].filter(([t]) => t < duration),
    shots: [{ t: 0, x: parts.width / 2, y: parts.height / 2, zoom: 1920 / parts.width, see: ["bruno", "bibi"], v: { x: parts.width / 2, w: parts.width, anchor: 880 / 1920 } }],
  });
  return { ...built, endcard: { gag, guest } };
}

export const endcard = ({ duration = 5, ...options }) => build(LAYOUTS.landscape, { duration, ...options });
export const endcardVertical = ({ duration = 3, ...options }) => build(LAYOUTS.portrait, { duration, ...options, portrait: true });

// The next gag no episode has used yet.
export function nextGag(used) {
  const gag = Object.keys(GAGS).find((id) => !used.includes(id));
  if (!gag) throw new Error("every end card gag has been used: add a new one to GAGS in src/story/endcard.js");
  return gag;
}
