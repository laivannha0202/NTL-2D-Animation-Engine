// Motion test, new system: fixed arms, eased states, acting, event-driven sound.
import { kf } from "../../../src/engine/math.js";
import { scene, rolling, drawRolling } from "../../../src/story/director.js";
import { snap } from "../../../src/story/motion2.js";
import { reach } from "../../../src/assets/characters/act.js";
import { wings } from "../../../src/assets/characters/koko.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { blob, oval } from "../../../src/engine/rig.js";
import { INK } from "../../../src/assets/characters/toon.js";
import bibi from "../../../src/assets/characters/bibi.js";
import { table } from "../../../src/assets/props/furniture.js";
import { remote, cup } from "../../../src/assets/props/story.js";
import { DURATION, PRESSES, X, AIR, YAW, CAR, CAR_Y, TABLE, SHOTS } from "../common.js";

const carAt = (t) => rolling(t, CAR, CAR_Y);
const BIBI_FUR = bibi.palette[0][0];
// A timed curve plays at full weight: it carries its own anticipation and follow-through.
const curve = (t0, t1, pose, events = []) => ({ t0, t1, pose, events, rise: 0.14, fall: 0.18, anticipate: 0, overshoot: 0 });
const move = (t0, t1, pose, events = [], timing = {}) => ({ t0, t1, pose: typeof pose === "function" ? pose : () => pose, events, ...timing });

// Finger height over the remote: lift (anticipation), strike, hold, rebound.
const PRESS_KEYS = PRESSES.flatMap((p) => [[p - 0.24, 0], [p - 0.1, -17, "outQuad"], [p, 13, "inQuad"], [p + 0.08, 12], [p + 0.17, -3, "outQuad"], [p + 0.26, 0, "inOutSine"]]);

const glasses = (t0, push) => [
  move(t0, t0 + 1.0, { ...wings("fold", "adjust"), tilt: 0.09, lift: 3 }, [[t0, "n_cloth", { gain: 0.5 }]], { rise: 0.42, overshoot: 0.8 }),
  curve(push - 0.14, push + 0.22, (t) => ({ glasses: kf(t, [[push - 0.14, 0], [push - 0.05, 5], [push, -10, "inQuad"], [push + 0.22, 0, "outQuad"]]) }), [[push, "n_tick", { gain: 0.5 }]]),
];

const clip = scene({
  id: "clip",
  duration: DURATION,
  set: yard,
  motion: 2,
  cast: [
    {
      who: "koko", x: X.koko, yaw: YAW.koko,
      face: [[0, "normal"], [7.5, "smug"], [10.95, "surprised"], [12.9, "happy"]],
      watch: [[0, "bruno"], [2.2, "bibi"], [6.0, "bruno"], [9.3, "pipo"], [10.5, "car"], [14.6, "zipp"]],
      moves: [...glasses(7.4, snap(8.05)), ...glasses(13.2, snap(13.85)), move(10.95, 11.9, { ...wings("up"), lift: 26, hairs: 1 }, [[10.95, "koko_gasp", { gain: 0.26, pan: -0.45 }]], { rise: 0.55, fall: 0.7, overshoot: 0.6, anticipate: 0.08 })],
    },
    {
      who: "bruno", x: X.bruno, yaw: YAW.bruno,
      face: [[0, "happy"], [3.9, "normal"], [5.5, "happy"], [10.55, "surprised"], [12.9, "happy"]],
      watch: [[0, "cup"], [3.0, "bibi"], [5.0, "cup"], [8.2, "koko"], [9.2, "pipo"], [10.45, "car"], [15.6, "zipp"]],
      moves: [
        move(5.8, 7.5, (t, { yaw }) => ({ hands: [reach(yaw, -20, -120, 50), reach(yaw, 175, -176, 40)], lean: 0.13, tilt: 0.07 }), [[5.8, "n_cloth", { gain: 0.6 }]], { rise: 0.55, fall: 0.6, overshoot: 1.2 }),
        // Startled: up on his toes, both paws flung out, then a soft settle.
        move(10.55, 11.45, { hands: [[-204, -186, 24], [204, -186, 24]], lift: 24, sy: 1.1, sx: 0.93, lean: -0.1, tilt: -0.08 }, [[10.55, "bruno_oh", { gain: 0.34, pan: -0.2 }]], { rise: 0.46, fall: 0.6, overshoot: 0.6, anticipate: 0.08 }),
      ],
    },
    {
      who: "bibi", x: X.bibi, yaw: YAW.bibi, run: true,
      face: [[0, "happy"], [3.4, "normal"], [6.4, "smug"], [10.4, "happy"], [14.5, "confused"], [15.7, "happy"]],
      watch: [[0, "cake"], [6.4, "remote"], [8.3, "koko"], [9.4, "car"], [14.4, "zipp"]],
      moves: [
        // A hop and a turn, tail trailing.
        curve(4.15, 5.25, (t) => ({
          lift: kf(t, [[4.15, 0], [4.32, 0], [4.62, 52, "outQuad"], [4.92, 0, "inQuad"], [5.25, 0]]),
          sy: kf(t, [[4.15, 1], [4.32, 0.82, "inOutSine"], [4.45, 1.14, "outQuad"], [4.92, 1.0], [5.0, 0.84, "outQuad"], [5.13, 1.06, "inOutSine"], [5.25, 1]]),
          sx: kf(t, [[4.15, 1], [4.32, 1.12, "inOutSine"], [4.45, 0.92, "outQuad"], [4.92, 1.0], [5.0, 1.1, "outQuad"], [5.13, 0.97], [5.25, 1]]),
        }), [[snap(4.32), "n_whoosh", { gain: 0.35 }], [snap(4.92), "n_step_soft", { gain: 0.55 }]]),
        // Remote held in one paw; the other strikes once per press.
        move(9.75, 13.2, (t, { yaw }) => ({
          hands: [reach(yaw, -46, -98, 44), reach(yaw, -30, -122 + kf(t, PRESS_KEYS), 56)],
          tilt: -0.08 + 0.004 * kf(t, PRESS_KEYS), sy: 1 - 0.0025 * Math.max(0, kf(t, PRESS_KEYS)),
        }), PRESSES.map((p) => [p, "n_click", { gain: 0.75, pan: 0.2 }]), { rise: 0.38, fall: 0.45, anticipate: 0, overshoot: 0 }),
        move(13.5, 14.3, { hands: [[-70, -160, 20], [70, -160, 20]], lift: 22, tail: -0.25 }, [[13.5, "bibi_giggle", { gain: 0.3, pan: 0.2 }]], { rise: 0.45, fall: 0.5, overshoot: 0.6 }),
      ],
    },
    {
      who: "pipo", x: X.pipo, yaw: YAW.pipo, air: AIR,
      face: [[0, "normal"], [9.0, "happy"]],
      watch: [[0, "bibi"], [9.0, "car"]],
      moves: [
        // Ready: crouch and cock the wings before leaving the ground.
        move(8.55, 8.92, { sy: 0.74, sx: 1.2, hands: [[-58, -68, 0], [58, -68, 0]], tilt: -0.14 }, [[8.55, "n_tweet", { gain: 0.6, pan: 0.35 }]], { rise: 0.3, fall: 0.14, anticipate: 0 }),
        move(13.8, 13.95, { sy: 0.72, sx: 1.22, hands: [[-60, -50, 0], [60, -50, 0]] }, [], { rise: 0.08, fall: 0.3, anticipate: 0, overshoot: 0 }),
      ],
    },
    {
      who: "zipp", x: X.zipp, yaw: YAW.zipp,
      face: [[0, "happy"], [15.55, "surprised"], [16.6, "happy"]],
      watch: [[0, "car"]],
      moves: [
        curve(15.4, 16.5, (t) => {
          const paw = kf(t, [[15.4, -74], [15.6, -64, "inOutSine"], [15.95, -160, "outQuad"], [16.3, -80, "inOutSine"], [16.5, -74]]);
          return {
            lift: kf(t, [[15.4, 0], [15.6, 0], [15.9, 56, "outQuad"], [16.2, 0, "inQuad"], [16.5, 0]]),
            sy: kf(t, [[15.4, 1], [15.6, 0.91, "inOutSine"], [15.75, 1.07, "outQuad"], [16.2, 1, "inOutSine"], [16.27, 0.92, "outQuad"], [16.5, 1, "inOutSine"]]),
            hands: [[-112, paw, 20], [112, paw, 20]],
            antenna: kf(t, [[15.4, 0], [15.6, 0.3], [15.9, -0.8], [16.2, 0.6], [16.35, -0.3], [16.5, 0]]),
          };
        }, [[snap(15.6), "n_alert", { gain: 0.6, pan: 0.45 }], [snap(16.2), "n_thud", { gain: 0.45, pan: 0.45 }]]),
        // The telescopic arm is the one that is allowed to grow.
        move(16.65, 17.55, (t, { yaw }) => ({ hands: [[-92, -90, 30], reach(yaw, -230, -104, 30)], stretch: [0, 150] }), [[snap(16.65), "n_servo", { gain: 0.65, pan: 0.45 }], [snap(17.3), "n_beep", { gain: 0.6, pan: 0.45 }]], { rise: 0.65, fall: 0.4, overshoot: 0.4 }),
      ],
    },
  ],
  things: {
    car: (t) => [carAt(t).x, CAR_Y - 60],
    cake: (t) => [carAt(t).x, CAR_Y - 140],
    cup: () => [TABLE.cup, TABLE.top - 20],
    remote: () => [1260, 780],
  },
  split: 890,
  middle: ({ c, t }) => {
    table(c, TABLE.x, TABLE.top, TABLE.width, 880, { cloth: "#f59ab0" });
    cup(c, TABLE.cup, TABLE.top, t);
  },
  over: ({ c, t, hand }) => {
    const [x, y] = hand("bibi", 0);
    const pressed = PRESSES.some((p) => t >= p - 0.02 && t < p + 0.12);
    if (t >= 6.4) {
      remote(c, x + 36, y - 2, { press: pressed ? 1 : 0, scale: 0.72, lit: pressed });
      // The striking paw goes over the remote, so the contact with the button is visible.
      if (t >= 9.8 && t < 13.4) blob(c, oval(...hand("bibi", 1), 10, 11), BIBI_FUR, { ink: INK, line: 4.5, size: 11 });
    }
    drawRolling(c, carAt(t), { scale: 0.62 });
  },
  shots: SHOTS,
  // Motor and wheels start on the frame the button bottoms out.
  sfx: PRESSES.map((p) => [p, "n_motor", { dur: 0.4, gain: 0.42 }]),
});

export default clip;
