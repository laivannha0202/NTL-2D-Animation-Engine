// S01E01 scene 02, "BIBI's invention": the little car, the idea, the cake goes aboard.
// Ends exactly where scene 03 begins.
import { kf, ease, progress } from "../../../src/engine/math.js";
import { hop } from "../../../src/engine/motion.js";
import { window01 } from "../../../src/engine/anim.js";
import { scene, rolling, drawRolling, motors, drawPressing } from "../../../src/story/director.js";
import { A, presses, pressed } from "../../../src/story/acts.js";
import { reach } from "../../../src/assets/characters/act.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import { table, counter } from "../../../src/assets/props/furniture.js";
import { cake, plate, cup, car, fork } from "../../../src/assets/props/story.js";
import { bulb, juiceBottle, sparkles } from "../../../src/assets/props/effects.js";

// The test drive on the floor.
const DRIVE = [[0, -90], [0.9, -90], [2.4, 760], [3.8, 1500, "inOutSine"], [5.2, 420], [6, 820], [6.6, 1100], [7.6, 1880, "inQuad"], [8.8, 1200], [9.9, 160, "inOutSine"], [13.8, 700]];
// On the table: parked at the end, then driven under the lifted cake.
const UNDER = [[16, 770], [16.7, 770], [17.5, 885, "inOutSine"]];

const PRESSES = presses(2.1, 9.9, 2);
const bibiPress = A.press(PRESSES);

export default scene({
  id: "s02-invention",
  duration: 24,
  set: kitchen,
  music: [[0, "sneaky", 100]],
  ambience: "kitchen",
  cast: [
    {
      who: "bibi",
      x: [[0, -120], [2, 430, "outQuad"], [9.9, 430], [10, 600, "hold"], [13.9, 600], [14.9, 800], [18.6, 800], [19.3, 700], [20.5, 700], [21.3, 345, "inOutSine"]],
      y: [[20.8, 880], [21.3, 860]],
      yaw: [[0, 1.2], [2, 1.2], [2.5, 0.6], [6, 0.9], [8, -0.6], [10, 0.45, "hold"], [13.9, 0.45], [14.3, 1.1], [18.6, 0.6], [19.0, -1.1], [21.2, -1.1], [21.7, 0.55]],
      face: [[0, "happy"], [6.5, "smug"], [8, "happy"], [10, "surprised"], [11.2, "smug"], [14, "smug"], [17.9, "surprised"], [18.4, "happy"], [19, "smug"], [22, "normal"]],
      air: (undefined),
      acts: [
        [2.1, 9.9, bibiPress],
        [3.9, 4.6, A.jump(70, 0.4)], [7.7, 8.4, A.jump(60, 0.4)],
        [10.6, 11.4, A.blinks(10.9)],
        [11.6, 13.9, A.scheme()],
        [14.9, 15.8, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, -34, -170, 40), reach(yaw, 34, -170, 30)], sy: 1.06 })],
        [15.9, 17.7, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, 58, -196 - 34 * window01(t, 16.0, 17.5, 0.4, 0.3), 40), reach(yaw, 108, -196 - 34 * window01(t, 16.0, 17.5, 0.4, 0.3), 30)], tail: -0.2, sy: 1.05 })],
        [17.9, 18.6, A.jump(46, 0.35)],
        [19.3, 20.5, (ch, t) => ({ lift: 10 * Math.abs(Math.sin(t * 11)), sy: 0.9, sx: 1.06, tail: 0.1 * Math.sin(t * 11), look: [0.9, 0] })],
        [21.2, 24.5, (ch, t) => { const k = window01(t, 21.3, 22.6, 0.25, 0.4) + ease.inOutSine(progress(t, 23.4, 23.9)); return { sy: 1 - 0.45 * k, sx: 1 + 0.2 * k }; }],
      ],
    },
    {
      who: "bruno",
      x: [[0, 1630], [19.6, 1630], [22.9, 690, "inOutSine"]],
      yaw: [[0, 2.5], [8.4, 2.5], [9.0, 2.0], [19.0, 2.5], [19.6, -1.2], [22.8, -1.2], [23.5, 0.85]],
      face: [[0, "happy"], [19.2, "normal"], [22.9, "happy"]],
      acts: [
        [5.8, 19, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, -36, -150, -20), reach(yaw, 60 + 4 * Math.sin(t * 3), -176, 40)], roll: 0.04 * Math.sin(t * 5.2), tilt: 0.12 * Math.sin(t * 2.6), blink: Math.sin(t * 1.3) > 0.2 ? 1 : 0 })],
        [19.4, 24, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, 122, -142, 26), ch.pose.hands[1]] })],
      ],
    },
  ],
  watch: [[0, "car"], [15.6, "cake"]],
  split: 865,
  middle: ({ c }) => counter(c, 170, 300, 910, 776),
  under: ({ c, t }) => {
    table(c, 1120, 722, 760, 880, { cloth: "#9fd3c7" });
    cup(c, 1420, 726, t);
    // The cake waits, is lifted, and settles onto the car.
    if (t < 17.55) {
      const lifted = 96 * window01(t, 16.0, 17.45, 0.45, 0.1);
      plate(c, 885, 720 - lifted, 92);
      cake(c, 885, 716 - lifted, { scale: 0.88, jiggle: lifted ? 0.2 * Math.sin(t * 14) : 0 });
    }
    if (t >= 15.7 && t < 17.55) car(c, rolling(t, UNDER).x, 726 - (t < 15.95 ? hop(t, 15.7, 15.95, 60) : 0), { spin: t * 6, scale: 0.88 });
    if (t >= 17.55) {
      const r = rolling(t, 885, 726);
      const settle = window01(t, 17.55, 17.9, 0.05, 0.5);
      drawRolling(c, { ...r, jiggle: 0.6 * settle * Math.sin(t * 24) }, { squash: 1 - 0.1 * settle });
    }
  },
  over: ({ c, t, actor, hand }) => {
    if (t < 13.8) drawRolling(c, rolling(t, DRIVE, 905), { bare: true });
    else if (t >= 13.8 && t < 15.7) {
      // BIBI scoops the car up and tosses it onto the table.
      const [ax, ay] = hand("bibi", 0), [bx, by] = hand("bibi", 1);
      const lift = progress(t, 14.9, 15.7);
      if (t < 14.9) drawRolling(c, rolling(t, DRIVE, 905), { bare: true });
      else car(c, (ax + bx) / 2 + (770 - (ax + bx) / 2) * lift, (ay + by) / 2 + 20 + (726 - (ay + by) / 2 - 20) * lift - hop(t, 14.9, 15.7, 70), { scale: 0.88, spin: t * 8 });
    }
    if (t > 2.1 && t < 9.9) drawPressing(c, actor("bibi"), pressed(PRESSES, t));
    // BRUNO pours juice, facing away from it all.
    if (t >= 6 && t < 19.4) {
      juiceBottle(c, 1745, 700, -0.9 - 0.1 * Math.sin(t * 2));
      for (let i = 0; i < 5; i++) { const d = (t * 2 + i / 5) % 1; c.fillStyle = "#ffb545"; c.beginPath(); c.arc(1690 - d * 6, 638 + d * 74, 6, 0, Math.PI * 2); c.fill(); }
      cup(c, 1680, 760, t);
    }
    const b = actor("bibi");
    if (t >= 11.6 && t < 14) bulb(c, b.x + 10, 505, t, 11.6);
    if (t >= 17.6 && t < 18.8) sparkles(c, 885, 600, t, 140, 6);
    if (t >= 19.4) { const [hx, hy] = hand("bruno", 0); fork(c, hx + 6, hy - 6, { rot: 0.35, scale: 0.9 }); }
  },
  things: { car: (t) => [rolling(t, DRIVE, 905).x, 860, 180, 110], cake: () => [885, 610, 180, 200] },
  shots: [
    { t: 0, follow: ["bibi", "car"], zoom: 1.5, min: 1.2, pad: 420, see: ["bibi"], v: { follow: ["bibi", "car"], max: 780, see: ["bibi"] } },
    { t: 6, x: 1520, y: 660, zoom: 1.55, see: ["bruno"], v: { x: 1600, w: 700 } },
    { t: 10, x: 610, y: 690, zoom: 2.3, to: { zoom: 2.55 }, see: ["bibi"], v: { x: 605, w: 500 } },
    { t: 14, x: 840, y: 670, zoom: 1.9, to: { x: 860, zoom: 2.05 }, see: ["bibi"], v: { x: 810, w: 540, see: ["bibi", "cake"] } },
    { t: 19, x: 930, y: 640, zoom: 1.3, to: { x: 760, zoom: 1.72 }, hold: 4.6, v: { follow: ["bruno", "bibi"], min: 620, max: 860 } },
  ],
  sfx: [
    ...motors(DRIVE, 0.5), [0.4, "bibi_chirp"], [2.6, "bibi_giggle"], [3.9, "n_spring", { gain: 0.5 }], [6.2, "n_splash", { gain: 0.25 }], [6.4, "bruno_hmm", { gain: 0.6 }],
    [7.65, "n_whoosh", { pan: 0.4 }], [8.6, "bruno_hmm", { gain: 0.6, rate: 1.1 }], [10.1, "bibi_gasp", { gain: 0.8 }], 
    [11.6, "n_chime", { rate: 1.25 }], [12.3, "n_cloth"], [13.2, "bibi_laugh", { gain: 0.8 }],
    [15.0, "n_whoosh", { gain: 0.5 }], [15.68, "n_thud", { gain: 0.5, rate: 1.4 }], [16.1, "n_cloth"], [16.7, "n_motor", { dur: 0.8, rate: 0.9, gain: 0.5 }], [17.55, "n_pop"], [17.75, "n_squeak", { gain: 0.6 }],
    [18.0, "bibi_chirp"], [21.25, "n_pop", { rate: 1.3, gain: 0.6 }], [23.4, "n_clink"], [23.6, "bruno_yum", { gain: 0.6 }],
  ],
});
