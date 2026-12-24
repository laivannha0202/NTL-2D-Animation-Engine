// S01E01 scene 03, "The runaway cake": 26 s. BIBI hides behind the island with the remote,
// BRUNO tries to eat the cake, the cake keeps rolling away, the chase begins.
import { kf, clamp, ease, progress } from "../../../src/engine/math.js";
import { hop } from "../../../src/engine/motion.js";
import { travel, window01 } from "../../../src/engine/anim.js";
import { dust } from "../../../src/engine/draw.js";
import { scene, drawPressing } from "../../../src/story/director.js";
import { A, pressed } from "../../../src/story/acts.js";
import { reach } from "../../../src/assets/characters/act.js";
import { kitchen } from "../../../src/assets/environments/sets.js";
import { table, counter } from "../../../src/assets/props/furniture.js";
import { cakeOnCar, fork, cup } from "../../../src/assets/props/story.js";

const DURATION = 26;
const TABLE = { x: 1120, width: 760, top: 722 };

// One clock for picture and sound. Each click lands just before the car answers it.
const AT = { growl: 0.35, pull: 2.3, reach: 3.0, click1: 5.1, roll1: 5.2, look: 6.9, creep: 8.2, click2: 9.85, roll2: 9.95, rub: 11.7, giggle: 13.8, forkDown: 11.25, tease: 17.3, click3: 18.6, rev: 18.7, launch: 19.3, land: 20.05, skid: 22.35, back: 24.1, bibiOut: 23.6 };
const CROUCH = { sy: 0.55, sx: 1.2 };
const PRESSES = [AT.click1, AT.click2, AT.click3];
const BRUNO_X = [[0, 690], [AT.creep + 0.2, 690], [AT.creep + 1.1, 770, "linear"], [16.0, 770], [20.5, 770], [22.35, 1780, "inOutSine"], [22.95, 1850, "outQuad"], [23.1, 1850], [24.35, 1460, "linear"], [24.6, 1460], [26, 2350, "inQuad"]];
const CAKE_X = [[0, 885], [AT.roll1, 885], [AT.roll1 + 0.55, 975, "outBack"], [AT.roll2, 975], [AT.roll2 + 0.5, 1150, "outBack"], [AT.launch, 1150], [19.75, 1440, "inQuad"], [AT.land, 1500, "linear"], [21.9, 2000, "linear"], [22.25, 2060, "outQuad"], [22.45, 2060], [23.9, 1200, "inOutSine"], [24.1, 1150, "outQuad"], [24.3, 1150], [25.9, 2500, "inQuad"]];
const BIBI_X = [[0, 345], [AT.bibiOut, 345], [24.3, 560], [26, 1600, "inQuad"]];

// Where the cake is: on the table, in the air, or racing across the floor.
function cakeState(t) {
  const { x, distance, speed } = travel(t, CAKE_X);
  const air = progress(t, 19.75, AT.land);
  let y = TABLE.top + 4;
  if (t >= 19.75) y = air < 1 ? TABLE.top + 4 + (905 - TABLE.top - 4) * air - hop(t, 19.75, AT.land, 150) : 905;
  const landed = t - AT.land;
  const bounce = landed > 0 && landed < 0.6 ? Math.abs(Math.sin(landed * 15)) * 26 * Math.exp(-6 * landed) : 0;
  const jiggle = clamp(-speed / 900, -0.8, 0.8) + 0.5 * window01(t, AT.tease, AT.tease + 0.9) * Math.sin(t * 17) + 0.04 * Math.sin(t * 4);
  const squash = landed > 0 && landed < 0.5 ? 1 - 0.22 * Math.exp(-7 * landed) * Math.cos(landed * 24) : 1;
  const rev = window01(t, AT.rev, AT.launch, 0.1, 0.05);
  return { x: x + rev * Math.sin(t * 90) * 3, y: y - bounce, speed, spin: distance / 17 + rev * t * 40, jiggle, squash, dir: speed < -30 ? -1 : 1 };
}

function drawCake(c, t) {
  const cake = cakeState(t);
  cakeOnCar(c, cake.x, cake.y, { dir: cake.dir, spin: cake.spin, jiggle: cake.jiggle, squash: cake.squash, scale: 0.88, antenna: clamp(-cake.speed / 800, -0.6, 0.6) });
  // Speed lines behind the car.
  if (Math.abs(cake.speed) <= 380) return;
  c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 7; c.lineCap = "round";
  for (const [dy, len] of [[-30, 90], [-74, 130], [-126, 70]]) {
    c.beginPath(); c.moveTo(cake.x - cake.dir * 105, cake.y + dy); c.lineTo(cake.x - cake.dir * (105 + len), cake.y + dy); c.stroke();
  }
}

// BRUNO draws the fork back, then stabs forward each time the cake is in reach.
const forkHand = (ch, t, t0, t1, { yaw }) => {
  const hand = (dx, y) => reach(yaw, dx, y, 26);
  const rest = hand(122, -142), back = hand(56, -238);
  const at = kf(t, [[AT.pull, rest], [AT.pull + 0.5, back], [AT.reach, back], [AT.click1, hand(116, -184), "linear"], [AT.roll1 + 0.15, hand(146, -188), "outQuad"], [AT.look, hand(146, -188)], [AT.look + 0.4, rest], [AT.creep + 0.9, back], [AT.click2, hand(134, -188)], [AT.roll2 + 0.3, back]]);
  return { hands: [at, ch.pose.hands[1]], lean: kf(t, [[AT.pull, 0], [AT.reach, -0.13], [AT.click1, 0.16], [AT.look, 0.14], [AT.look + 0.4, 0], [AT.creep, 0.12]]) };
};

// Chase framing: BRUNO and the cake together, as close as both allow.
function pair(t) {
  let x = 0, gap = 0;
  for (let i = -4; i <= 4; i++) {
    const at = clamp(t + i * 0.09, 21.0, DURATION), a = kf(at, BRUNO_X), b = cakeState(at).x;
    x += (a + b) / 2;
    gap += Math.abs(a - b);
  }
  return { x: x / 9, gap: gap / 9 };
}
function chase(t, portrait) {
  const { x, gap } = pair(t);
  if (!portrait) {
    const zoom = clamp(1920 / (gap + 520), 1.6, 2.1);
    return { x, y: 880 - 300 / zoom, zoom };
  }
  const w = clamp(gap + 330, 560, 860);
  // Never lose BRUNO: while the gap is wider than the phone, the cake leads off-frame.
  return { x: Math.min(x, kf(t, BRUNO_X) + w * 0.36), w, anchor: 0.66 };
}

export default scene({
  id: "s03-runaway",
  duration: DURATION,
  set: kitchen,
  music: [[0, "sneaky", 100], [AT.rev, "chase", 152]],
  ambience: "kitchen",
  watch: [[0, "cake"]],
  cast: [
    {
      who: "bibi", z: 860, x: BIBI_X,
      // Pops up from behind the island, ducks when BRUNO looks round.
      moves: [
        { t0: -0.5, t1: 0.7, rise: 0.2, fall: 0.45, anticipate: 0, overshoot: 0, pose: () => CROUCH },
        { t0: AT.look + 0.05, t1: AT.look + 1.0, rise: 0.3, fall: 0.35, anticipate: 0, overshoot: 0, pose: () => CROUCH },
      ],
      yaw: [[0, 0.55], [AT.bibiOut, 0.55], [AT.bibiOut + 0.25, 1.25]],
      face: [[0, "normal"], [3.4, "smug"], [AT.roll1 + 0.5, "happy"], [AT.creep, "smug"], [AT.roll2 + 0.6, "happy"], [16, "smug"], [AT.launch, "happy"], [22.3, "surprised"], [23.0, "happy"]],
      acts: [
        [1.2, AT.giggle, A.press([AT.click1, AT.click2])],
        [AT.giggle, 16, A.laugh()],
        [16, 19.3, A.press([AT.click3])],
        [19.6, 20.4, A.jump(60, 0.45)],
        [21.4, 22.1, A.jump(44, 0.4)],
        [AT.bibiOut, 24.4, A.jump(190, 0.5)],
      ],
    },
    {
      who: "bruno", x: BRUNO_X,
      yaw: [[0, 0.85], [AT.look, 0.85], [AT.look + 0.35, -0.7], [AT.look + 0.75, -0.7], [AT.look + 1.15, 0.85], [11.4, 0.85], [11.7, 0.25], [13.4, 0.25], [13.8, 0.85], [20.3, 0.85], [20.55, 1.3], [22.9, 1.3], [23.15, -1.3], [24.4, -1.3], [24.6, 1.3]],
      face: [[0, "happy"], [1.2, "normal"], [AT.reach, "happy"], [AT.roll1 + 0.25, "surprised"], [AT.look, "confused"], [AT.creep, "smug"], [AT.roll2 + 0.15, "panic"], [11.4, "tired"], [12.65, "surprised"], [13.1, "confused"], [16, "normal"], [17.3, "angry"], [AT.launch + 0.1, "surprised"], [20.05, "panic"], [20.55, "angry"], [AT.skid, "scared"], [23.0, "angry"], [24.6, "panic"]],
      acts: [
        [AT.growl, 1.4, A.rumble()],
        [1.2, 2.2, A.jump(40, 0.3)],
        [AT.pull, AT.forkDown, forkHand],
        [AT.roll2 + 0.05, 11.3, A.surprise()],
        [11.4, 12.6, A.rub()],
        [12.6, 13.6, A.blinks(12.75, 13.0)],
        [17.1, 19.9, A.puff()],
        [AT.land, 20.5, A.surprise()],
        [20.2, 20.65, A.windup()],
        [AT.skid, 23.05, A.slide()],
      ],
    },
  ],
  things: { cake: (t) => { const r = cakeState(t); return [r.x, r.y - 130, 170, 220]; } },
  split: 865,
  under: ({ c, t }) => {
    table(c, TABLE.x, TABLE.top, TABLE.width, 880, { cloth: "#9fd3c7" });
    cup(c, 1420, TABLE.top + 4, t);
  },
  middle: ({ c, t, actor }) => {
    if (t > 1.2 && t < AT.bibiOut && !(t >= AT.giggle && t < 16)) drawPressing(c, actor("bibi"), pressed(PRESSES, t));
    counter(c, 170, 300, 910, 776);
    if (t < 19.75) drawCake(c, t);
    // The fork rests on the table once he puts it down.
    if (t >= AT.forkDown) fork(c, 852, TABLE.top - 2, { rot: Math.PI / 2, scale: 0.9 });
  },
  over: ({ c, t, hand }) => {
    if (t < AT.forkDown) {
      const [hx, hy] = hand("bruno", 0);
      fork(c, hx + 6, hy - 6, { rot: kf(t, [[AT.pull, 0.35], [AT.reach, 0.1], [AT.click1, 1.2], [AT.look, 1.3], [AT.look + 0.4, 0.3], [AT.creep + 0.9, 0.2], [AT.click2, 1.2], [AT.roll2 + 0.3, 0.2]]), scale: 0.9 });
    }
    dust(c, 1160, TABLE.top, t, AT.rev);
    dust(c, 1650, 905, t, AT.land);
    dust(c, 1960, 885, t, AT.skid);
    if (t >= 19.75) drawCake(c, t);
  },
  shots: [
    { t: 0, x: 730, y: 670, zoom: 1.72, to: { x: 760, zoom: 1.84 }, see: ["bruno", "cake"], v: { x: 790, w: 620 } },
    { t: 4.2, x: 300, y: 725, zoom: 2.7, to: { zoom: 2.95 }, see: ["bibi"], v: { x: 365, w: 460 } },
    { t: 5.2, x: 790, y: 665, zoom: 1.74, to: { x: 815 }, see: ["bruno", "cake"], v: { x: 820, w: 600 } },
    { t: 9.6, x: 880, y: 650, zoom: 1.65, see: ["bruno", "cake"], v: { x: 900, w: 740 } },
    { t: 11.4, x: 800, y: 630, zoom: 2.3, to: { zoom: 2.5 }, see: ["bruno"], v: { x: 790, w: 520 } },
    { t: 13.6, x: 310, y: 715, zoom: 2.4, to: { zoom: 2.65 }, see: ["bibi"], v: { x: 360, w: 470 } },
    { t: 16.0, x: 930, y: 665, zoom: 1.85, to: { x: 960, zoom: 1.95 }, see: ["bruno", "cake"], v: { x: 940, w: 660 } },
    { t: 19.0, x: 1100, y: 650, zoom: 1.5, hold: 1.0, to: { x: 1350 }, see: ["cake"], v: { x: 1000, to: { x: 1400 }, w: 760 } },
    { t: 20.05, x: 800, y: 640, zoom: 2.35, to: { zoom: 2.6 }, see: ["bruno"], v: { x: 780, w: 500 } },
    { t: 20.55, x: 1100, y: 660, zoom: 1.6, to: { x: 1300 }, see: [], v: { x: 1000, to: { x: 1250 }, w: 820 } },
    { t: 21, at: chase, see: ["bruno", "cake"], v: { see: ["bruno"] } },
    { t: 21.4, at: chase, see: ["bruno", "cake"] },
    { t: 24.8, at: chase, see: [] },
  ],
  // Footsteps, landings, the eye rub and each remote click come from the acting itself.
  sfx: [
    [AT.growl, "stomach"], [1.45, "bruno_yum"], [AT.pull, "n_cloth", { gain: 0.5 }],
    [AT.roll1, "n_motor", { dur: 0.6 }], [AT.look, "bruno_hmm"], [AT.look + 0.75, "n_whoosh", { gain: 0.3, pan: 0.2 }],
    [AT.roll2, "n_motor", { dur: 0.55, rate: 1.15 }], [AT.roll2 + 0.2, "bruno_gasp"],
    [AT.giggle, "bibi_giggle"], [14.85, "bibi_giggle", { rate: 1.12, gain: 0.8 }],
    [AT.forkDown, "n_clink"], [AT.tease, "n_squeak", { gain: 0.6 }], [17.75, "bruno_grr"],
    [AT.rev, "n_motor", { dur: 0.65, rate: 0.8, gain: 1.0 }], [AT.launch, "n_motor", { dur: 0.75, rate: 1.35 }], [AT.launch, "n_whoosh"],
    [19.75, "n_fall", { gain: 0.5 }], [AT.land, "n_thud"],
    [20.3, "n_motor", { dur: 1.7, rate: 1.2, gain: 0.7 }], [21.1, "bibi_chirp"], [AT.skid, "n_skid"], [22.5, "n_motor", { dur: 1.4, rate: 1.1, gain: 0.7, pan: -0.3 }],
    [23.8, "n_spring", { gain: 0.6, rate: 1.2 }], [23.95, "bibi_giggle", { gain: 0.7 }], [24.3, "n_motor", { dur: 1.4, rate: 1.3, pan: 0.3 }], [24.35, "n_whoosh", { pan: 0.4 }],
  ],
});
