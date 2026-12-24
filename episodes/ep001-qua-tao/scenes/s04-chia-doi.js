// The chick splits the apple and they share it.
import { kf, progress, lerp } from "../../../src/engine/math.js";
import { hop, squash, wave } from "../../../src/engine/motion.js";
import { hearts } from "../../../src/engine/draw.js";
import { drawBu } from "../../../src/assets/characters/bu.js";
import { drawTi } from "../../../src/assets/characters/ti.js";
import { drawGarden, drawTree } from "../../../src/assets/backgrounds/garden.js";
import { drawApple } from "../../../src/assets/props/apple.js";

const CHOP = 1.85, GIVE = 2.2, GOT = 2.7, BITE1 = 3.1, BITE2 = 3.6, LAUGH = 4.0;

function bu(t) {
  const up = kf(t, [[0, 0], [0.5, 1, "outBack"]]);
  const p = {
    x: 1060, lift: lerp(-40, 0, up),
    feet: [[lerp(10, -60, up), lerp(-20, -8, up)], [lerp(150, 60, up), lerp(-38, -8, up)]],
    hands: [[-20, -110], [60, -112]], look: [1, 0.5], brow: -1, eye: 1.3, face: "frown",
  };
  if (t >= CHOP) Object.assign(p, { brow: 0, eye: 1.15, face: "O" });
  if (t >= GIVE) p.hands = [[-175, -95], kf(t, [[GIVE, [70, -110]], [GOT, [150, -150], "outQuad"]])];
  if (t >= BITE1 - 0.2) {
    p.hands = [[-175, -95], kf(t, [[BITE1 - 0.2, [150, -150]], [BITE1, [55, -165]]])];
    Object.assign(p, { face: t < BITE1 ? "grin" : "chew", open: t < BITE1 ? 1 : 0.1, eye: 1, look: [0.4, 0] });
  }
  if (t >= LAUGH) Object.assign(p, { face: "laugh", lift: Math.abs(wave(t, 1.8, 55)), hands: [[-215, -250], [150, -230]] }, squash(t % 0.556, 0, 0.08));
  return p;
}

function ti(t) {
  const p = { x: 1330, dir: -1, hands: [[-20, -110], [85, -110]], look: [-1, -0.2], beak: 0 };
  if (t >= 0.8 && t < 1.5) Object.assign(p, { look: [0.3, -1], brow: -0.4 });
  if (t >= 1.5 && t < CHOP + 0.3) {
    p.hands = [kf(t, [[1.5, [-20, -110]], [1.72, [20, -230], "outQuad"], [CHOP, [40, -90], "inQuad"]]), [85, -110]];
    p.brow = 0.8;
  }
  if (t >= GIVE) p.hands = [kf(t, [[GIVE, [40, -90]], [BITE1, [-10, -110]]]), kf(t, [[GIVE, [85, -110]], [BITE1, [55, -110]]])];
  if (t >= BITE2) Object.assign(p, { beak: Math.abs(wave(t, 4, 0.7)), open: 0.1 });
  if (t >= LAUGH) Object.assign(p, { lift: Math.abs(wave(t + 0.14, 1.8, 70)), beak: 0.8, open: 0.1, hands: [[-100, -200], [100, -200]] });
  return p;
}

export default {
  id: "s04-chia-doi",
  duration: 6,
  transitionOut: "iris",
  irisAt: [0.56, 0.62],
  camera: (t) => ({ x: 1190, y: kf(t, [[0, 590], [LAUGH, 590], [6, 570]]), zoom: kf(t, [[0, 1.3], [1.6, 1.38], [LAUGH, 1.3], [6, 1.38]]) }),
  vertical: () => ({ x: 1200, w: 780 }),
  shake: [[CHOP, 9]],
  sfx: [
    [0.1, "stretch"],
    [1.0, "hmm"],
    [CHOP, "chop"],
    [CHOP + 0.04, "pop"],
    [GIVE, "whoosh"],
    [BITE1, "chomp"],
    [BITE2, "chomp", { rate: 1.5 }],
    [LAUGH, "laugh"],
    [LAUGH + 0.15, "laugh", { rate: 1.6, gain: 0.8 }],
    [4.6, "sparkle"],
  ],
  draw(g, t) {
    drawGarden(g, t);
    drawTree(g, t);
    drawBu(g.c, bu, t);
    drawTi(g.c, ti, t);
    if (t < CHOP) {
      drawApple(g.c, 1300, 762, 0);
    } else if (t < LAUGH + 0.1) {
      const split = progress(t, CHOP, GIVE);
      const give = progress(t, GIVE, GOT);
      // Bự's half flies to his hand, then follows it to the mouth.
      const hand = bu(t).hands[1];
      const held = [1060 + hand[0], 880 + hand[1] - 20];
      const x = t < GOT ? lerp(1282 - split * 22, held[0], give) : held[0];
      const y = t < GOT ? lerp(762, held[1], give) - hop(t, GIVE, GOT, 130) : held[1];
      drawApple(g.c, x, y, -split * 0.3, -1, t > BITE1 + 0.3 ? 28 : 38);
      drawApple(g.c, t < BITE1 ? 1318 + split * 14 : lerp(1332, 1292, progress(t, BITE1, BITE2)), 762, split * 0.3, 1, t > BITE2 ? 28 : 38);
    }
    hearts(g.c, 1200, 600, t, LAUGH + 0.2);
  },
};
