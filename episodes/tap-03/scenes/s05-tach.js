// Everyone drops off, the tiniest pop wakes BRUNO, and then his stomach wakes everyone else.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { living } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { sit: 1.5, sleep: 2.2, tiny: 2.8, tick: 5.0, wake: 5.35, stretch: 6.8, look: 8.3, melt: 8.7, shh: 9.2, rumble: 10.9, jump: 11.7, sorry: 12.7 };
const MIMI = 965, ZIPP = 1095, BED = 938;

export default K.recorded(scene({
  id: "s05-tach",
  duration: K.durationOf("s05"),
  set: living,
  motion: 3,
  ambience: "living",
  transitionOut: "iris",
  irisAt: [0.44, 0.46],
  music: [[AT.stretch, "morning", 92, { to: AT.rumble - 0.1, fadeIn: 0.5, fadeOut: 0.15 }], [AT.sorry, "morning", 112, { fadeIn: 0.2 }]],
  cast: [
    {
      who: "bruno", gait: "none", support: [[0, "sleeping"], [AT.wake, "seated"]], x: K.SOFA, y: K.SEAT, z: 860,
      yaw: 0.45,
      watch: [[0, "front"], [AT.look, "mimi"], [AT.shh + 0.2, "front"], [AT.rumble, "belly"], [AT.jump + 0.3, "mimi"]],
      face: [[0, "normal"], [AT.wake - 0.05, "surprised"], [AT.stretch, "happy"], [AT.look, "surprised"], [AT.melt, "happy"], [AT.rumble, "surprised"], [AT.sorry, "happy"]],
      acts: [[AT.wake, 99, K.seated], [-1, AT.wake, K.asleep()], [AT.wake, AT.wake + 0.9, C.eyePop()], [AT.stretch, AT.look - 0.1, A.yawn()], [AT.shh, 10.5, K.shh()], [AT.rumble, AT.jump + 0.6, K.pose((t) => ({ sx: 1 + 0.035 * Math.sin(t * 34), roll: 0.02 * Math.sin(t * 27) }))], [AT.sorry, 14.4, A.rumble()]],
    },
    {
      who: "mimi", z: 940, support: [[0, "walking"], [AT.sit - 0.3, "resting"]],
      x: [[0, 985], [AT.sit, MIMI]], y: [[0, K.FLOOR], [AT.sit, BED]],
      yaw: [[0, -0.6], [0.8, -0.6], [1.4, 0.35], [AT.jump, 0.35], [AT.jump + 0.4, -0.6]],
      watch: [[0, "bruno"]],
      face: [[0, "surprised"], [0.5, "tired"], [AT.jump, "panic"], [13.2, "happy"]],
      acts: [[0.4, AT.sit, K.phew], [AT.sit, AT.jump, K.nap(0.24, -38)], [AT.jump, 13.1, A.surprise()], [13.2, 14.6, A.laugh()]],
    },
    {
      who: "zipp", z: 944,
      x: [[0, 1160], [AT.sit, ZIPP]], y: [[0, 905], [AT.sit, BED]],
      yaw: [[0, -0.7], [0.9, -0.7], [1.5, -0.35], [AT.jump, -0.35], [AT.jump + 0.3, -0.7]],
      watch: [[0, "bruno"]],
      face: [[0, "surprised"], [0.7, "tired"], [AT.jump, "panic"], [13.2, "happy"]],
      acts: [[AT.sleep, AT.jump, K.pose((t) => ({ blink: 1, tilt: -0.12 + 0.015 * Math.sin(t * 2), antenna: 0.9 }))], [AT.jump, 12.9, A.surprise()]],
    },
    {
      depth: [[0, 0], [0.4, 0], [1.05, 280], [AT.sit + 0.3, 0]],
      who: "pipo", z: 948, y: BED, support: [[0, "airborne"], [AT.sit + 0.3, "resting"], [AT.jump, "airborne"]],
      x: [[0, 1330], [AT.sit + 0.3, ZIPP + 2], [AT.jump, ZIPP + 2], [AT.jump + 0.5, ZIPP + 60, "outQuad"]],
      air: [[0, 498], [AT.sit + 0.3, 186, "inOutSine"], [AT.jump, 186], [AT.jump + 0.4, 330, "outQuad"], [15, 310]],
      perch: [[AT.sit + 0.3, AT.jump]],
      yaw: [[0, -0.6], [1.3, -0.6], [1.8, 0.7], [AT.jump, 0.7], [AT.jump + 0.3, -0.6]],
      watch: [[0, "bruno"]],
      face: [[0, "surprised"], [1.0, "tired"], [AT.jump, "panic"], [13.2, "happy"]],
      acts: [[AT.sleep, AT.jump, K.nap(0.3)]],
    },
  ],
  things: { front: () => [K.SOFA + 260, 560], belly: () => [K.SOFA + 90, 760] },
  props: {
    ...K.books(() => 0.5, -9),
    ...K.bubble((t) => (t < AT.wake ? K.swell(50, t, 0.55) : 40 * K.clamp(1 - (t - AT.wake) / 0.12)), { allow: [[AT.wake - 0.05, AT.wake + 0.2, "bong bóng xẹp khi tỉnh"]] }),
  },
  deep: K.seat(),
  over: ({ c, t, actor }) => {
    const s = actor("pipo"), x = s.x + 30, y = s.y - (s.pose.lift ?? 0) - 44;
    if (t > AT.tiny && t < AT.tick) { const r = 5 + 27 * K.clamp((t - AT.tiny) / 2.1) * (0.8 + 0.2 * K.breath(t * 1.4)); K.drawTiny(c, x + r, y - r * 0.3, r, t); }
    else K.popped(c, x + 30, y - 9, 30, t, AT.tick);
  },
  shake: [[AT.rumble, 7, 1.1]],
  sfx: [[0, "bruno_snore", { gain: 0.35 }], [2.6, "bruno_snore", { gain: 0.25 }], [0.5, "mimi_ooh", { gain: 0.4, rate: 0.8 }], [AT.tick, "n_tick", { gain: 1, on: "pipo" }], [AT.wake, "bruno_gasp"], [AT.stretch + 0.1, "bruno_yum", { rate: 0.8 }], [AT.melt, "bruno_hmm", { gain: 0.5 }], [AT.rumble, "stomach", { gain: 1.3, on: "bruno" }], [AT.jump, "zipp_alert", { gain: 0.6 }], [AT.jump + 0.05, "mimi_ooh", { rate: 1.3 }], [AT.jump + 0.2, "n_tweet", { on: "pipo" }], [AT.sorry, "bruno_oh", { gain: 0.6 }], [13.4, "n_chime", { gain: 0.7 }]],
  shots: K.shotsOf("s05"),
}), [[0.7, "wings", 0.35, undefined, { on: "pipo" }], [AT.sit, "cloth", 0.5, undefined, { on: "mimi" }], [AT.jump, "wings", 0.45, undefined, { on: "pipo" }], [AT.jump, "swish", 0.5, undefined, { on: "mimi" }]]);
