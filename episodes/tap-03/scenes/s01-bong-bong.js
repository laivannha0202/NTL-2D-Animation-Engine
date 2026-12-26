// BRUNO sleeps behind a breathing bubble; MIMI keeps the peace until ZIPP rolls in beeping.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { living } from "../../../src/assets/environments/sets.js";
import * as K from "../common.js";

const AT = { enter: 0.9, arrive: 5.0, shh: 5.35, zipp: 6.6, stop: 8.0, hush: 8.5, nod: 9.35, beep: 9.95, grow: 10.05 };
// The opening close-up is all bubble; from the first cut on it is a modest one.
const size = (t) => (t < 3 ? 104 : K.lerp(58, 86, K.clamp((t - AT.grow) / 0.45)));

export default K.recorded(scene({
  id: "s01-bong-bong",
  duration: K.durationOf("s01"),
  set: living,
  motion: 3,
  ambience: "living",
  transitionIn: "iris",
  irisAt: [0.5, 0.5],
  music: [[2.9, "sneaky", 96, { to: AT.beep, fadeIn: 0.4, fadeOut: 0.1 }]],
  cast: [
    K.sleeper(),
    {
      // On tiptoe from the door at the back.
      who: "mimi", y: K.FLOOR, run: false,
      x: [[0, 1820], [AT.enter, 1820], [AT.arrive, 1090, "linear"]],
      depth: [[0, 330], [AT.enter, 330], [AT.arrive, 0, "linear"]],
      yaw: [[0, -0.8], [AT.shh - 0.1, -0.8], [AT.shh + 0.2, -0.3], [AT.zipp + 0.2, -0.3], [AT.zipp + 0.6, 0.75], [10.5, 0.75], [10.9, -0.6]],
      watch: [[0, "bubble"], [AT.zipp + 0.2, "zipp"], [10.4, "bubble"]],
      face: [[0, "normal"], [4.6, "happy"], [AT.zipp + 0.3, "scared"], [AT.nod, "normal"], [AT.beep + 0.1, "panic"]],
      acts: [[AT.enter, AT.arrive - 0.1, K.tiptoe], [AT.shh, 6.5, K.shh()], [AT.zipp + 0.5, AT.hush - 0.1, K.stop], [AT.hush, AT.nod + 0.3, K.shh()], [AT.beep + 0.05, 13, K.cringe]],
    },
    {
      // Through the same door at speed: past the plant and the stack, small, then large.
      who: "zipp", from: AT.zipp - 0.2, y: K.FLOOR,
      x: [[AT.zipp - 0.1, 2060], [AT.stop, 1300, "outQuad"]],
      depth: [[AT.zipp - 0.1, 400], [AT.stop, 0, "outQuad"]],
      yaw: -0.75,
      watch: [[0, "mimi"], [10.4, "bubble"]],
      face: [[0, "happy"], [AT.stop, "surprised"], [AT.nod, "happy"], [AT.beep + 0.15, "panic"]],
      acts: [[AT.stop - 0.45, AT.stop + 0.4, K.pose(() => ({ lean: -0.2 }))], [AT.nod, AT.nod + 0.5, K.pose((t) => ({ tilt: 0.14 * Math.sin((t - AT.nod) * 12) }))], [AT.beep, AT.beep + 0.45, A.screen("done")]],
    },
  ],
  things: { bubble: () => [760, 560, 120, 120] },
  fx: [[AT.stop - 0.35, "skid", "zipp"]],
  // The size changes under the first cut, from the close-up to the room.
  props: { ...K.books(), ...K.bubble((t) => K.swell(size(t), t, t < 3 ? 0.75 : 0.5), { allow: [[2.95, 3.05, "đổi cỡ đúng lúc cắt cảnh"]] }) },
  deep: K.seat(),
  sfx: [...K.snores(0, 11), [AT.shh, "mimi_ooh", { gain: 0.35 }], [6.7, "zipp_beep"], [7.1, "zipp_beep"], [7.5, "zipp_beep"], [6.7, "n_motor", { dur: 1.2, gain: 0.4, on: "zipp" }], [AT.beep, "zipp_beep", { gain: 1 }], [AT.grow, "stretch", { gain: 0.5, on: "bubble" }]],
  shots: K.shotsOf("s01"),
}), []);
