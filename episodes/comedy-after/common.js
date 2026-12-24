// 24 s comedy test, one choreography in two versions: `upgraded` false uses only the earlier
// acting library, true adds take, double take, stretch, smear, dust, squash and impact hold.
import { dizzyStars } from "../../src/engine/draw.js";
import { scene, rolling, drawRolling, motors } from "../../src/story/director.js";
import { A } from "../../src/story/acts.js";
import { C } from "../../src/story/comedy.js";
import { yard } from "../../src/assets/environments/sets.js";
import { bush } from "../../src/assets/props/outdoor.js";

const AT = { car: 2.6, notice: 4.2, windup: 6.2, go: 6.8, brake: 8.3, back: 9.5, bump: 10.6, koko: 11.1, dazed: 11.4, shake: 12.8, nudge: 15.1, grab: 16.6, joy: 19.4 };
const CAR = [[0, -200], [AT.car, -200], [4.3, 1080, "outQuad"], [6.5, 1080], [7.8, 1650, "inOutSine"], [8.1, 1650], [9.7, 120, "inOutSine"], [13.6, 120], [AT.nudge, 640, "outQuad"], [24, 640]];
const BRUNO_X = [[0, 640], [AT.go, 640], [AT.brake, 1230, "inQuad"], [8.8, 1330, "outQuad"], [AT.back, 1330], [AT.bump, 540, "inQuad"], [11.25, 790, "outQuad"], [24, 790]];
const carAt = (t) => rolling(t, CAR, 930);

export function demo(upgraded) {
  const pick = (after, before) => (upgraded ? after : before);
  return scene({
    id: "demo",
    duration: 24,
    set: yard,
    music: [[0, "sneaky", 100], [AT.go, "chase", 150], [AT.bump, "suspense", 100], [AT.nudge, "morning", 104]],
    ambience: "garden",
    cast: [
      {
        who: "bruno", x: BRUNO_X,
        yaw: [[0, 0.7], [AT.car, 0.7], [3.4, -0.5], [4.3, 0.9], [8.9, 1.2], [9.35, -1.2], [11.3, -1.2], [11.7, -0.2], [13.8, -0.2], [14.6, -0.7], [AT.grab, -0.7], [17.2, -0.5], [AT.joy, 0.15]],
        face: [[0, "happy"], [3.4, "normal"], [AT.notice + pick(0.9, 0.2), "surprised"], [AT.windup, "smug"], [AT.brake, "panic"], [9.3, "angry"], [AT.bump, "surprised"], [AT.dazed + 0.6, "confused"], [AT.shake + 1.2, "tired"], [AT.nudge + 0.2, "surprised"], [AT.grab, "happy"]],
        watch: [[0, "flower"], [AT.car + 0.3, "car"], [AT.bump + 0.4, "koko"], [13.4, "car"], [AT.joy, "koko"]],
        acts: [
          [0.6, 2.6, A.sniff()],
          pick([AT.notice, AT.notice + 1.8, C.doubleTake()], [AT.notice, AT.notice + 1.4, A.surprise()]),
          [AT.windup, AT.go, A.windup()],
          ...(upgraded ? [[AT.go, AT.go + 0.55, C.stretch(0.18)], [AT.bump, AT.bump + 0.8, C.squash(0.27, null)], [AT.dazed, AT.dazed + 1.3, C.stagger()]] : [[AT.bump, AT.bump + 1.6, A.fall()]]),
          [AT.brake, 9.0, A.slide()],
          [9.15, AT.back, A.windup()],
          [AT.shake, AT.shake + 1, A.shake()],
          [13.9, 14.6, A.blinks(14.0, 14.3)],
          pick([AT.nudge + 0.15, AT.nudge + 1.35, C.take(40)], [AT.nudge + 0.15, AT.nudge + 1.35, A.surprise()]),
          [AT.grab, 19.0, A.grab(-200, -150)],
          [AT.joy, 21.4, A.cheer()],
          [21.6, 23.6, A.laugh()],
        ],
      },
      {
        who: "koko", x: [[0, 1620]], yaw: -0.6,
        face: [[0, "normal"], [AT.koko, "surprised"], [13.4, "smug"], [AT.joy + 0.4, "angry"], [21.8, "happy"]],
        watch: [[0, "floor"], [AT.go, "bruno"], [13.6, "car"], [AT.grab, "bruno"]],
        acts: [
          [0.4, AT.go - 0.2, A.sweep()],
          // The delayed reaction: a beat after the bump.
          pick([AT.koko, AT.koko + 1.35, C.take(30)], [AT.koko, AT.koko + 1.3, A.surprise()]),
          [13.4, 15.0, A.adjustGlasses()],
          [21.8, 23.6, A.laugh()],
        ],
      },
    ],
    things: {
      car: (t) => [carAt(t).x, 800, 200, 250],
      flower: () => [760, 900],
      floor: () => [1500, 900],
    },
    ...(upgraded && {
      fx: [[AT.go, "takeoff", "bruno"], [AT.brake - 0.05, "skid", "bruno"], [AT.back + 0.05, "takeoff", "bruno"], [AT.bump, "bump", "bruno"], [11.25, "land", "bruno"]],
      smears: [["bruno", AT.go + 0.45, AT.go + 0.75], ["bruno", AT.back + 0.55, AT.back + 0.85]],
      holds: [[AT.bump, 0.14]],
      shake: [[AT.bump, 12]],
    }),
    split: 885,
    middle: ({ c, t }) => {
      const wobble = t > AT.bump && t < AT.bump + 0.8 ? Math.sin(t * 40) * 9 * (AT.bump + 0.8 - t) : 0;
      bush(c, 360, 885, 1.35, wobble);
    },
    over: ({ c, t, actor }) => {
      drawRolling(c, carAt(t), { scale: 0.8 });
      if (t >= AT.dazed && t < AT.shake) { const b = actor("bruno"); dizzyStars(c, b.x, b.y - 390, t); }
    },
    shots: [
      { t: 0, x: 760, y: 690, zoom: 1.55, to: { zoom: 1.65 }, see: ["bruno"], v: { x: 660, w: 640 } },
      // The car rolls in from off screen, so only BRUNO is promised here.
      { t: AT.car + 0.3, x: 860, y: 690, zoom: 1.5, see: ["bruno"], v: { x: 800, w: 820 } },
      { t: AT.go - 0.1, x: 1060, y: 660, zoom: 1.2, see: ["bruno"], v: { follow: ["bruno"], max: 820 } },
      { t: AT.back - 0.2, x: 860, y: 660, zoom: 1.25, see: ["bruno"], v: { follow: ["bruno"], max: 820 } },
      { t: AT.bump - 0.2, x: 640, y: 690, zoom: 1.75, see: ["bruno"], v: { x: 660, w: 660 } },
      { t: AT.koko - 0.05, x: 1560, y: 660, zoom: 1.85, see: ["koko"], v: { x: 1600, w: 560 } },
      { t: 12.4, x: 800, y: 670, zoom: 1.65, to: { zoom: 1.8 }, see: ["bruno"], v: { x: 760, w: 620 } },
      { t: AT.nudge - 0.3, x: 720, y: 680, zoom: 1.7, see: ["bruno", "car"], v: { x: 710, w: 640 } },
      { t: AT.joy - 0.2, x: 1180, y: 660, zoom: 1.3, to: { zoom: 1.38 }, see: ["bruno", "koko"], v: { x: 1200, w: 1180 } },
    ],
    sfx: [
      ...motors(CAR, 0.5), [2.4, "pipo_tweet", { gain: 0.5 }], [4.35, "n_beep", { gain: 0.6 }], [1.1, "bruno_yum", { gain: 0.6 }],
      [AT.windup, "n_spring", { gain: 0.6 }], [AT.brake, "bruno_oh", { gain: 0.5 }], [AT.shake, "n_cloth"], [13.95, "bruno_hmm"],
      [AT.nudge, "n_squeak", { gain: 0.6 }], [AT.joy, "bruno_cheer"], [21.8, "koko_quack"], [22, "n_chime"],
      // The earlier version has no effect cues of its own, so these are placed by hand.
      ...(upgraded ? [] : [[AT.notice, "bruno_gasp"], [AT.go, "n_whoosh"], [AT.brake, "n_skid"], [AT.bump, "n_thud"], [AT.koko, "koko_gasp"], [AT.nudge + 0.2, "bruno_gasp"]]),
      ...(upgraded ? [[AT.windup + 0.6, "n_spring", { rate: 1.3, gain: 0.5 }]] : []),
    ],
  });
}
