// Demo C: MIMI tiptoes past a sleeping BRUNO, ZIPP brakes too late, PIPO cuts across, the books
// go down, the bubble bursts and BRUNO hops on the cushion without waking.
// Checks: seated and sleeping bodies, a seat that gives, thrown books that bounce and settle,
// bodies in four rows, room sound, comic timing.
import { scene } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { C } from "../../../src/story/comedy.js";
import { rand } from "../../../src/engine/math.js";
import { living } from "../../../src/assets/environments/sets.js";
import { box } from "../../../src/assets/environments/kit.js";
import * as K from "../../tap-03/common.js";

const AT = { enter: 0.4, stop: 4.2, zipp: 4.3, brake: 5.6, bird: 5.9, brush: 6.55, crash: 7.2, pop: 8.5, hit: 9.15, second: 9.6, look: 10.3, again: 10.9, phew: 11.5 };
const STACK = 1500, H = 24, N = 7, FLOOR = 900;
const lean = (t) => K.kf(t, [[AT.brush, 0], [AT.brush + 0.2, 0.35], [AT.brush + 0.45, 0.1], [AT.crash, 0.62, "inQuad"]]);
const at = (i) => (t) => [STACK + lean(t) * i * i * 1.5 + ((i * 5) % 3) * 5 - 5, FLOOR - H * i, lean(t) * i * 0.035];
const COLORS = ["#9b83c9", "#5aa99b", "#e58a6d", "#f3c969", "#8dbb6c"];
const books = Object.fromEntries(Array.from({ length: N }, (_, i) => {
  const w = 112 - (i % 3) * 8;
  return [`book${i + 1}`, {
    draw(c, s) { c.save(); c.translate(s.x, s.y); c.rotate(s.rot); box(c, -w / 2, -H, w, H, COLORS[i % 5], { r: 5 }); box(c, w / 2 - 14, -H + 5, 10, H - 10, "#fff3dc", { r: 2, line: 2, shade: false }); c.restore(); },
    z: 880 + i * 6, box: [w, H], hull: [[-w / 2, 0], [w / 2, 0], [w / 2, -H], [-w / 2, -H]], weight: 0.3, material: "paper", floor: FLOOR,
    path: [{ t: 0, at: at(i) }, ...(i ? [{ t: AT.crash, fling: { v: [16 + i * 24, -30 - 34 * i, 1.2 + rand(i) * 4], floor: FLOOR + (i % 4) * 12, bounce: 0.28, friction: 620 }, sound: i % 2 ? "n_thud" : "n_tick", opts: { gain: 0.55 } }] : [])],
  }];
}));
const Y = [[0, K.SEAT], [AT.pop, K.SEAT], [AT.pop + 0.28, K.SEAT - 92, "outQuad"], [AT.hit, K.SEAT, "inQuad"], [AT.hit + 0.22, K.SEAT - 30, "outQuad"], [AT.second, K.SEAT, "inQuad"]];
const radius = (t) => (t < AT.pop ? K.swell(K.lerp(66, 108, K.clamp((t - AT.crash) / 0.7)), t, 0.4) : t < AT.again ? 0 : 46 * K.clamp((t - AT.again) / 1.4));

export default scene({
  id: "s01",
  duration: 13.5,
  set: living,
  look: "indoorDaylight",
  motion: 3,
  ambience: "living",
  transitionIn: "iris", transitionOut: "iris", irisAt: [0.42, 0.5],
  music: [[0, "sneaky", 92, { to: AT.zipp, fadeOut: 0.1 }], [AT.bird, "suspense", 120, { to: AT.crash - 0.05, fadeOut: 0.03 }], [AT.phew, "warm", 88, { fadeIn: 0.4 }]],
  deep: { state: (t) => ({ sag: [K.SOFA - 660, t < AT.pop ? 13 + 2 * K.breath(t) : t < AT.hit ? 0 : 13 + 30 * Math.exp(-3.6 * (t - AT.hit)) * Math.cos((t - AT.hit) * 12)] }) },
  cast: [
    K.sleeper({ y: Y, ground: K.SEAT, support: [[0, "sleeping"], [AT.pop, "falling"], [AT.second, "sleeping"]], acts: [[AT.hit, AT.hit + 0.5, C.squash(0.2, "n_spring")], [AT.second, AT.second + 0.45, C.squash(0.1, null)]] }),
    {
      who: "mimi", y: FLOOR, z: 902, run: false,
      x: [[0, 1330], [AT.enter, 1330], [AT.stop, 1010, "linear"]], yaw: [[0, -0.95], [AT.stop, -0.95], [AT.zipp + 0.2, -0.95], [AT.zipp + 0.6, 0.75], [AT.pop - 0.1, 0.75], [AT.pop + 0.2, -0.75]],
      watch: [[0, "bruno"], [AT.zipp + 0.2, "zipp"], [AT.bird + 0.2, "pipo"], [AT.crash, "book6"], [AT.pop, "bruno"]],
      face: [[0, "scared"], [AT.zipp + 0.3, "surprised"], [AT.brush, "panic"], [AT.look, "surprised"], [AT.phew, "happy"]],
      acts: [[AT.enter - 0.1, AT.stop, A.sneak()], [AT.zipp + 0.5, AT.brush, K.stop], [AT.crash - 0.05, AT.pop + 0.3, K.cringe], [AT.phew, 13, A.relief()]],
    },
    {
      who: "zipp", from: AT.zipp, y: FLOOR + 6, z: 912, x: [[AT.zipp, 1960], [AT.brake, 1235, "outQuad"]], yaw: [[0, -0.8], [AT.pop, -0.8]],
      watch: [[0, "mimi"], [AT.bird + 0.2, "pipo"], [AT.pop, "bruno"]], face: [[0, "happy"], [AT.brake - 0.4, "surprised"], [AT.brush, "panic"], [AT.phew, "happy"]],
      acts: [[AT.brake - 0.6, AT.brake + 0.35, K.pose(() => ({ lean: -0.2 }))], [AT.crash, AT.pop + 0.3, K.cringe]],
    },
    {
      who: "pipo", from: AT.bird - 0.3, y: FLOOR, z: 930, x: [[AT.bird - 0.3, 760], [AT.brush, 1470, "linear"], [AT.brush + 0.7, 1760, "outQuad"], [AT.phew, 1560]], air: [[AT.bird - 0.3, 470], [AT.brush, 200, "inOutSine"], [AT.brush + 0.7, 420, "outQuad"], [13, 380]],
      yaw: [[0, 0.9], [AT.brush + 0.7, 0.9], [AT.crash + 0.6, -0.75]], watch: [[0, "book7"], [AT.pop, "bruno"]], face: [[0, "happy"], [AT.brush, "surprised"], [AT.crash, "panic"], [AT.phew, "happy"]],
    },
  ],
  props: { ...books, ...K.bubble(radius, { allow: [[AT.pop - 0.05, AT.pop + 0.05, "bong bóng nổ"]] }) },
  fx: [[AT.brake - 0.5, "skid", "zipp"], [AT.hit, "bump", "bruno"]],
  over: ({ c, t, actor }) => { if (t >= AT.pop) K.popped(c, ...K.bubbleAt(actor("bruno"), 108), 108, t, AT.pop); },
  shake: [[AT.crash + 0.3, 7, 0.4]],
  sfx: [...K.snores(0, AT.crash, 0.4).map(([t, s, o]) => [t, s, { ...o, x: K.SOFA }]), [AT.zipp + 0.1, "zipp_beep", { x: 1700, gain: 0.7 }], [AT.zipp + 0.6, "zipp_beep", { x: 1400, gain: 0.7 }], [AT.bird, "pipo_tweet", { x: 900, gain: 0.6 }], [AT.brush, "n_cloth", { x: 1480, gain: 0.5 }], [AT.pop, "n_pop", { gain: 1, x: 760 }], [AT.pop + 0.1, "n_fall", { x: K.SOFA, gain: 0.5 }], [AT.again, "bruno_snore", { gain: 0.6, x: K.SOFA }], [AT.phew + 0.2, "mimi_ooh", { gain: 0.45, rate: 0.85, x: 1010 }]],
  shots: [
    { t: 0, x: 900, y: 620, zoom: 1.28, to: { x: 860, zoom: 1.45 }, see: ["bruno", "mimi"], v: { x: 1130, w: 800, to: { x: 870, w: 760 }, see: ["mimi"] } },
    { t: AT.zipp, x: 1290, y: 640, zoom: 1.35, see: ["mimi"], v: { x: 1220, w: 780 } },
    { t: AT.pop - 0.2, x: 760, y: 560, zoom: 1.75, see: ["bruno"], v: { x: 720, w: 640 } },
    { t: AT.look, x: 960, y: 610, zoom: 1.32, to: { x: 930, zoom: 1.42 }, see: ["bruno", "mimi", "zipp"], v: { x: 890, w: 880, see: ["bruno", "mimi"] } },
  ],
});
