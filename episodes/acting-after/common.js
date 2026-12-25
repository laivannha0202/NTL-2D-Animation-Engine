// 36 s acting test, one choreography on two engines: `upgraded` false is the engine without
// `motion: 3`; true adds planted feet, knees, the gaze chain and the body accents.
import { dizzyStars, leaves } from "../../src/engine/draw.js";
import { scene, rolling, drawRolling, motors } from "../../src/story/director.js";
import { A } from "../../src/story/acts.js";
import { C } from "../../src/story/comedy.js";
import { yard } from "../../src/assets/environments/sets.js";
import { bush } from "../../src/assets/props/outdoor.js";

export const AT = {
  set: 0.4, arrive: 4.6, notice: 5.6, take: 7, windup: 8.4, go: 9, flee: 9.4, brake: 10.7, stop: 11.3, back: 11.8, bump: 13.2,
  dazed: 14, shake: 15.4, think: 16.4, koko: 16.8, startle: 20.4, glasses: 21.6, meet: 23.4, double: 24.2, roll: 26.8, take2: 28.2, joy: 30.4, laugh: 32.6,
};
const CAR = [[0, 1690], [AT.flee, 1690], [11, 800, "inOutSine"], [11.9, 800], [13, 40, "inQuad"], [AT.roll, 40], [28.6, 930, "outQuad"], [36, 930]];
const BRUNO = [[0, 560], [AT.set, 560], [AT.arrive, 940], [AT.go, 940], [AT.brake, 1350, "inQuad"], [AT.stop, 1460, "outQuad"], [AT.back, 1460], [AT.bump, 470, "inQuad"], [13.9, 610, "outQuad"], [36, 610]];
const KOKO = [[0, 1900], [AT.koko, 1900], [20.1, 1110, "inOutSine"], [36, 1110]];
const carAt = (t) => rolling(t, CAR, 935);

export function demo(upgraded) {
  return scene({
    id: "demo",
    duration: 36,
    set: yard,
    ...(upgraded && { motion: 3 }),
    music: [[0, "morning", 100], [AT.notice, "sneaky", 100], [AT.go, "chase", 150], [AT.bump, "suspense", 96], [AT.koko, "sneaky", 100], [AT.roll, "morning", 108]],
    ambience: "garden",
    cast: [
      {
        who: "bruno", x: BRUNO,
        yaw: [[0, 1.2], [AT.arrive - 0.4, 1.2], [5.2, 0.5], [AT.notice + 0.2, 0.5], [6.4, 0.9], [AT.go, 1.2], [11.35, 1.2], [AT.back, -1.2], [14, -1.2], [14.5, -0.25], [18.4, -0.25], [19.4, 0.8], [AT.roll + 0.4, 0.8], [27.4, -0.7], [29.4, -0.6], [AT.joy, 0.2]],
        face: [[0, "happy"], [AT.notice + 0.5, "surprised"], [AT.windup, "smug"], [AT.brake, "panic"], [AT.back - 0.2, "angry"], [AT.bump, "surprised"], [AT.dazed + 0.8, "confused"], [AT.think, "tired"], [19.3, "surprised"], [AT.meet, "confused"], [AT.take2, "surprised"], [AT.joy, "happy"]],
        watch: [[0, "flower"], [AT.notice, "car"], [AT.dazed + 0.4, "floor"], [19, "koko"], [AT.roll + 0.3, "car"], [31.4, "koko"]],
        acts: [
          [AT.arrive + 0.1, AT.notice, A.sniff()],
          [AT.take, AT.take + 1.2, C.take(34)],
          [AT.windup, AT.go, A.windup()],
          [AT.go, AT.go + 0.55, C.stretch(0.16)],
          [AT.bump, AT.bump + 0.8, C.squash(0.27, null)],
          [AT.dazed, AT.dazed + 1.3, C.stagger()],
          [AT.shake, AT.shake + 0.9, A.shake()],
          [AT.think, AT.think + 1.8, A.think()],
          [AT.double, AT.double + 1.7, C.doubleTake()],
          [AT.take2, AT.take2 + 1.3, C.take(40)],
          [AT.joy, 32.4, A.cheer()],
          [AT.laugh, 35.2, A.laugh()],
        ],
      },
      {
        who: "koko", x: KOKO, from: AT.koko, run: false, yaw: [[0, -1.2], [19.6, -1.2], [20.3, -0.6], [AT.roll + 0.6, -0.6], [27.6, -0.9], [31, -0.6]],
        face: [[0, "normal"], [AT.startle, "surprised"], [AT.glasses + 0.6, "smug"], [AT.meet + 0.6, "confused"], [AT.take2 + 0.4, "surprised"], [AT.joy + 0.6, "angry"], [AT.laugh, "happy"]],
        watch: [[0, "floor"], [19.2, "bruno"], [AT.roll + 0.5, "car"], [31.2, "bruno"]],
        acts: [
          [AT.startle, AT.startle + 1.2, C.take(30)],
          [AT.glasses, AT.glasses + 1.7, A.adjustGlasses()],
          [AT.double + 0.9, AT.double + 2.5, C.doubleTake()],
          [AT.laugh + 0.2, 35.2, A.laugh()],
        ],
      },
    ],
    things: {
      car: (t) => [carAt(t).x, 805, 210, 250],
      flower: () => [1120, 900],
      floor: () => [780, 950],
    },
    fx: [[AT.go, "takeoff", "bruno"], [AT.brake, "skid", "bruno"], [AT.back + 0.05, "takeoff", "bruno"], [AT.bump, "bump", "bruno"], [13.9, "land", "bruno"]],
    smears: [["bruno", AT.go + 0.5, AT.go + 0.8], ["bruno", AT.back + 0.75, AT.back + 1.05]],
    holds: [[AT.bump, 0.14]],
    shake: [[AT.bump, 12]],
    split: 885,
    middle: ({ c, t }) => {
      const since = t - AT.bump;
      const wobble = since > 0 && since < 1.4 ? Math.sin(since * 34) * 16 * Math.exp(-3 * since) : 0;
      bush(c, 300, 885, 1.35, wobble);
    },
    over: ({ c, t, actor }) => {
      drawRolling(c, carAt(t), { scale: 0.8 });
      leaves(c, 390, 700, t, AT.bump, 16);
      if (t >= AT.dazed && t < AT.shake) { const b = actor("bruno"); dizzyStars(c, b.x, b.y - 390, t); }
    },
    shots: [
      // BRUNO strolls in.
      { t: 0, x: 780, y: 690, zoom: 1.5, see: ["bruno"], v: { follow: ["bruno"], max: 760 } },
      // The cake: what he looks at.
      { t: AT.notice - 0.2, x: 1310, y: 660, zoom: 1.2, see: ["bruno", "car"], v: { x: 1315, w: 1180 } },
      // Eyes, head, body, then the take.
      { t: AT.take - 0.5, x: 970, y: 680, zoom: 1.8, to: { zoom: 1.92 }, see: ["bruno"], v: { x: 950, w: 620 } },
      { t: AT.go - 0.2, x: 1220, y: 660, zoom: 1.2, see: ["bruno"], v: { follow: ["bruno"], max: 820 } },
      { t: AT.back - 0.2, x: 940, y: 660, zoom: 1.2, see: ["bruno"], v: { follow: ["bruno"], max: 820 } },
      // Into the bush.
      { t: AT.bump - 0.2, x: 560, y: 690, zoom: 1.7, see: ["bruno"], v: { x: 540, w: 660 } },
      { t: AT.shake - 0.2, x: 650, y: 680, zoom: 1.65, to: { zoom: 1.75 }, see: ["bruno"], v: { x: 640, w: 620 } },
      // KOKO arrives.
      { t: AT.koko + 2, x: 1060, y: 660, zoom: 1.3, see: ["bruno", "koko"], v: { x: 960, w: 1200 } },
      // Her startle and the glasses.
      { t: AT.startle - 0.1, x: 1110, y: 640, zoom: 1.9, see: ["koko"], v: { x: 1110, w: 580 } },
      // Eye to eye, then both do a double take.
      { t: AT.meet - 0.2, x: 860, y: 660, zoom: 1.55, to: { zoom: 1.64 }, see: ["bruno", "koko"], v: { x: 860, w: 920 } },
      // The cake comes back.
      { t: AT.roll - 0.1, x: 780, y: 670, zoom: 1.22, see: ["bruno", "koko"], v: { x: 840, w: 1040 } },
      { t: AT.joy - 0.1, x: 860, y: 660, zoom: 1.45, to: { zoom: 1.52 }, see: ["bruno", "koko"], v: { x: 860, w: 920 } },
    ],
    // Contacts, takes and footsteps are generated; only story cues are listed.
    sfx: [
      ...motors(CAR, 0.5), [1.2, "pipo_tweet", { gain: 0.5 }], [AT.arrive + 0.4, "bruno_yum", { gain: 0.6 }], [AT.windup, "n_spring", { gain: 0.6 }],
      [AT.brake + 0.1, "bruno_oh", { gain: 0.5 }], [AT.shake, "n_cloth"], [AT.think + 0.3, "bruno_hmm"], [AT.roll + 0.2, "n_squeak", { gain: 0.5 }],
      [AT.joy, "bruno_cheer"], [AT.laugh + 0.3, "koko_quack"], [34, "n_chime"],
    ],
  });
}
