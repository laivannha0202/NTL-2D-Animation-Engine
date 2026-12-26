// The five S01E01 sets. Each has back(g, t, state) behind the characters and
// front(g, t, state) over them; g.layer(depth, paint) gives parallax, g.ground(paint) the floor.
// `surfaces` are the heights things stand on, by name; `bounds` how far a camera may look before
// the set ends. With g.deep (render mode 2.5d) furniture stands in the scene at its own row
// (`stand`), so a character can walk behind it, and the air (g.air) moves plants and cloth.
import { TAU, rand } from "../../engine/math.js";
import { shade } from "../../engine/shadows.js";
import * as k from "./kit.js";
import * as f from "../props/furniture.js";
import * as o from "../props/outdoor.js";

const { box, disc, line, shape, CREAM, EDGE, WOOD, WOOD_DARK, TEAL, CORAL, LEAF_DARK } = k;
const BOUNDS = { left: -1100, right: 3000, top: -850, bottom: 1880 };

// Something that stands on the floor at row `y`: painted at once, or handed to the director to
// be sorted among the actors. `foot` [x, half width] is where it shades the floor.
function stand(g, id, y, foot, paint) {
  if (!g.pieces) return g.layer(1, paint);
  g.pieces.push({ id, z: y, foot: foot && [foot[0], y, foot[1]], paint });
}
const airy = (g) => (g.deep?.air ? g.air : undefined);
const parts = (g, n) => Math.round(n * (g.deep?.particles ?? 0));
const skyTint = (look) => { const n = parseInt(look.sky[1].slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };

function outdoors(g, t, { dawn = 1, evening = 0, look } = {}) {
  if (look) {
    g.layer(0.1, (c) => {
      k.sky(c, ...look.sky);
      if (look.sun) {
        const { x, y, r, color } = look.sun, halo = c.createRadialGradient(x, y, r * 0.6, x, y, r * 4.5);
        halo.addColorStop(0, "rgba(255,250,215,0.75)"); halo.addColorStop(1, "rgba(255,250,215,0)");
        c.fillStyle = halo; c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
        disc(c, x, y, r, r, color, { line: 0, shade: false });
      }
      for (const [x, y, s] of [[260 + t * 6, 160, 1.3], [1180 + t * 4, 90, 0.9], [700 - t * 5, -170, 1.1], [1650 - t * 3, -300, 0.8], [150 + t * 4, -360, 0.9], [1500 + t * 5, 250, 0.7]]) k.cloud(c, x, y, s);
    });
    g.layer(0.35, (c) => k.hills(c, 700, look.hills[0], 5, 190));
    g.layer(0.5, (c) => k.treeLine(c, 742, look.trees));
    g.layer(0.6, (c) => { if (g.deep?.haze) k.haze(c, skyTint(look), 0.34); k.hills(c, 790, look.hills[1], 19, 110); });
    if (g.deep?.haze) g.layer(0.7, (c) => k.haze(c, skyTint(look), 0.2, 600, 820));
    return;
  }
  g.layer(0.1, (c) => {
    k.sky(c, dawn < 0.5 ? "#f7b7a3" : evening > 0.5 ? "#bcd3f0" : "#a9dcf2", evening > 0.5 ? "#ffd9b0" : "#fdf0d4");
    disc(c, 1560, 560 - 380 * dawn + 160 * evening, 76, 76, "#ffd873", { line: 0 });
    k.cloud(c, 260 + t * 6, 160, 1.3); k.cloud(c, 1180 + t * 4, 90, 0.9);
    k.cloud(c, 700 - t * 5, -170, 1.1); k.cloud(c, 1650 - t * 3, -300, 0.8); k.cloud(c, 150 + t * 4, -360, 0.9);
  });
  g.layer(0.35, (c) => k.hills(c, 700, "#c3dc9a", 5, 190));
  g.layer(0.6, (c) => k.hills(c, 790, "#b1d285", 19, 110));
}

export const house = {
  id: "house", name: "Nhà BRUNO", surfaces: { floor: 880, step: 862 }, bounds: BOUNDS, outdoor: true,
  back(g, t, state = {}) {
    const air = airy(g);
    outdoors(g, t, state);
    g.layer(0.85, (c) => { k.chestnutTree(c, 1610, 810, 1.15, t, air); o.fence(c, -700, 420, 810, 110); });
    g.ground((c) => (state.look ? k.lawn(c, 800, state.look.grass) : k.grass(c, 800)));
    if (g.deep) stand(g, "bush", 846, [1420, 150], (c) => o.bush(c, 1420, 846, 0.95, air ? 5 * air(t, 1420) : 0));
    g.layer(1, (c) => {
      if (g.deep?.occlusion) shade(c, 910, 826, 420, 26, 0.34);
      // One storey, round teal roof, round window.
      box(c, 560, 430, 700, 390, state.look?.facade ?? CREAM, { r: 30, size: 240 });
      if (g.deep) k.fill(c, 566, 400, 688, 40, "#d9a585"); // no sky between wall and roof
      shape(c, (p) => { p.moveTo(500, 450); p.quadraticCurveTo(600, 190, 910, 180); p.quadraticCurveTo(1230, 190, 1320, 450); p.quadraticCurveTo(910, 392, 500, 450); p.closePath(); }, TEAL, { size: 200, line: 5 });
      for (let i = 0; i < 9; i++) line(c, [[600 + i * 78, 402 - Math.sin((i / 8) * Math.PI) * 24], [650 + i * 62, 250 + Math.abs(i - 4) * 16]], "#4b9286", 4);
      box(c, 1080, 214, 74, 120, CORAL, { r: 10 });
      // The eaves shade the wall under them.
      if (g.deep?.occlusion) eaves(c);
      k.windowFrame(c, 640, 500, 190, 190, t, true);
      box(c, 920, 540, 170, 280, WOOD, { r: 74 });
      disc(c, 1060, 690, 11, 11, "#f3c969");
      o.stonePath(c, 1000, 830);
      for (let i = 0; i < 9; i++) k.flower(c, 560 + i * 36 + (i > 4 ? 420 : 0), 836, ["#f59ab0", "#fff0a8", "#c9a8ec"][i % 3], 0.9, t, air);
      if (state.look) k.dapple(c, 1290, 850, 900, 150, state.look.leaves, t, air);
      if (g.deep) flutter(g, c, t, state.look, [[470, 790, 90], [1490, 720, 150]]);
    });
  },
  front(g, t, { look, leaves } = {}) {
    const air = airy(g);
    if (look) g.layer(1, (c) => { k.sunbeams(c, look.shafts, t); k.motes(c, t, { alpha: look.shafts }); });
    if (g.deep && leaves) falling(g, t);
    g.layer(1.18, (c) => {
      for (let i = 0; i < 10; i++) k.flower(c, -120 + i * 58, 1090 + rand(i) * 40, ["#f59ab0", "#fff0a8"][i % 2], 2, t, air);
      o.bush(c, 1960, 1130, 1.6, air ? 9 * air(t, 1960) : 0);
    }, { top: 850 });
    if (g.deep) nearGrass(g, t, look);
  },
};

// Butterflies over the flowers behind the cast, in sunshine only.
function flutter(g, c, t, look, spots) {
  if (parts(g, 1) && look?.sun && look.leaves) k.butterflies(c, t, spots);
}
// Leaves coming down in front of the cast, where the scene asks for them (`deep: { leaves: true }`):
// in a story about one leaf they would be in the way.
const falling = (g, t) => g.layer(1, (c) => k.driftingLeaves(c, t, g.air, { count: parts(g, 5) }));
// Grass and flowers against the lens: the plane nearest the viewer.
function nearGrass(g, t, look) {
  const [base, lit, dark] = look?.grass ?? ["#a9cf7d", "#b9e487", "#7fbf62"];
  const y = g.portrait ? 1420 : 1235;
  g.layer(1.32, (c) => k.tufts(c, y, t, airy(g), { colors: [dark, base, lit] }), { top: y - 155 });
}
function eaves(c) {
  const g = c.createLinearGradient(0, 430, 0, 520);
  g.addColorStop(0, "rgba(90,50,80,0.3)"); g.addColorStop(1, "rgba(90,50,80,0)");
  k.fill(c, 563, 430, 694, 90, g);
}
// Rooms are darker where the walls meet the floor and the ceiling.
function corners(c, strength = 0.2) {
  const g = c.createLinearGradient(0, k.HORIZON - 190, 0, k.HORIZON - 26);
  g.addColorStop(0, "rgba(70,60,110,0)"); g.addColorStop(1, `rgba(70,60,110,${strength})`);
  k.fill(c, -1400, k.HORIZON - 190, 4800, 164, g);
}
// The floor right under a wall, and light the window throws back up from the boards.
function floorDepth(c) {
  const g = c.createLinearGradient(0, k.HORIZON, 0, k.HORIZON + 300);
  g.addColorStop(0, "rgba(70,45,80,0.26)"); g.addColorStop(0.3, "rgba(70,45,80,0.06)"); g.addColorStop(1, "rgba(255,240,200,0.1)");
  k.fill(c, -1400, k.HORIZON, 4800, 1100, g);
}

export const kitchen = {
  id: "kitchen", name: "Nhà bếp", surfaces: { floor: 880, counter: 690 }, bounds: BOUNDS,
  back(g, t, { ovenOpen = 0, ovenGlow = 0, fridgeOpen = 0, look } = {}) {
    g.layer(0.9, (c) => {
      k.wall(c, look?.wall ?? "#f6d9b8", look?.trim, g.deep && "#bd8a58");
      if (look) {
        // The wall falls off toward the floor and away from the window.
        const depth = c.createLinearGradient(0, -100, 0, k.HORIZON);
        depth.addColorStop(0, "rgba(255,255,255,0.28)"); depth.addColorStop(1, "rgba(70,120,120,0.12)");
        k.fill(c, -1400, -900, 4800, k.HORIZON + 874, depth);
      }
      if (g.deep?.occlusion) corners(c);
      k.garland(c, 30, t, undefined, undefined, airy(g));
      box(c, -520, -130, 420, 22, WOOD, { r: 8 });
      for (let i = 0; i < 3; i++) box(c, -490 + i * 130, -200, 80, 70, ["#9fd3c7", "#f3c969", "#e58a6d"][i], { r: 16 });
      k.windowFrame(c, 260, -200, 220, 190, t, true);
      k.windowFrame(c, 1420, -190, 220, 180, t, true);
      // Tiled splashback above the counters.
      box(c, -760, 500, 1460, 200, "#e9f3ee", { r: 6, shade: false });
      for (let x = -690; x < 700; x += 70) line(c, [[x, 500], [x, 700]], "#c4ddd3", 3);
      for (const y of [566, 632]) line(c, [[-760, y], [700, y]], "#c4ddd3", 3);
      k.windowFrame(c, 760, 210, 330, 280, t);
      if (g.deep) k.curtains(c, 760, 210, 330, 280, t, airy(g), "#fdf3dc", "#f0b98f");
      f.clock(c, 1290, 250, t);
      box(c, -40, 320, 520, 24, WOOD, { r: 9 });
      // Utensil shelf.
      for (let i = 0; i < 4; i++) {
        const x = 20 + i * 122;
        box(c, x, 244 + (i % 2) * 18, 74, 76 - (i % 2) * 18, ["#e58a6d", "#9fd3c7", "#f3c969", "#c9a8ec"][i], { r: 16 });
      }
      for (let i = 0; i < 3; i++) { const x = 90 + i * 130; line(c, [[x, 345], [x, 396]]); disc(c, x, 420, 26, 24, "#cfc6b6"); }
      for (let i = 0; i < 14; i++) k.flower(c, -700 + i * 260 + 70, 150 + (i % 2) * 40, "#f1c2a0", 0.55);
    });
    const units = (c) => { f.counter(c, -700, 420, 840); f.oven(c, -110, 840, ovenOpen, ovenGlow); f.counter(c, 1500, 260, 840); };
    const fridge = (c) => { f.fridge(c, 1900, 850, fridgeOpen); f.potPlant(c, 1580, 690, 0.55, t, airy(g)); };
    g.ground((c) => {
      k.planks(c);
      if (g.deep?.occlusion) floorDepth(c);
      if (g.deep) return;
      units(c); fridge(c);
      rug(c);
      if (look) k.windowLight(c, 560, 862, look.shafts);
    });
    if (!g.deep) return;
    stand(g, "units", 840, null, units);
    stand(g, "fridge", 850, [1900, 130], fridge);
    g.layer(1, (c) => {
      if (g.deep.occlusion) for (const [x, w] of [[-490, 300], [-110, 190], [1630, 190]]) shade(c, x, 842, w, 20, 0.4);
      rug(c);
      if (look) k.windowLight(c, 560, 862, look.shafts);
    });
  },
  front(g, t, { look } = {}) {
    if (look) g.layer(1, (c) => { k.sunbeams(c, look.shafts * 0.55, t, 300, -300, 1300); k.motes(c, t, { x: 500, w: 900, y: 200, h: 600, count: 16, alpha: look.shafts }); });
    g.layer(1.12, (c) => f.hangingLamp(c, 1420, 270, t, airy(g)));
    g.layer(1.22, (c) => f.potPlant(c, -1100, 1190, 1.7, t, airy(g)), { top: 730 });
  },
};
function rug(c) {
  disc(c, 1000, 930, 560, 70, "#e7a98c", { shade: false });
  disc(c, 1000, 930, 450, 52, "#f0c3a6", { shade: false, line: 0 });
}

export const living = {
  id: "living", name: "Phòng khách", surfaces: { floor: 880, sofa: 742, tv: 710 }, bounds: BOUNDS,
  // `sag`: [x from the middle of the sofa, px] the seat gives.
  back(g, t, { look, sag } = {}) {
    const paper = look?.paper ?? ["#cfe3d8", "#c2dacd"];
    g.layer(0.9, (c) => {
      k.wall(c, paper[0], undefined, g.deep && "#b17f53");
      for (let i = -8; i < 24; i++) line(c, [[i * 130, -700], [i * 130, 760]], paper[1], 16);
      if (g.deep?.occlusion) corners(c);
      k.garland(c, 20, t, undefined, undefined, airy(g));
      for (const [x, color] of [[180, "#f59ab0"], [700, "#f3c969"], [1250, "#9fd3c7"], [1760, "#c9a8ec"]]) {
        box(c, x, -190, 180, 140, CREAM, { r: 12 }); disc(c, x + 90, -120, 46, 38, color);
      }
      k.windowFrame(c, 260, 220, 300, 260, t);
      if (g.deep) k.curtains(c, 260, 220, 300, 260, t, airy(g), "#fbe3c8", "#eab98c");
      box(c, 900, 250, 170, 130, CREAM, { r: 12 }); disc(c, 985, 320, 44, 36, "#f59ab0");
      f.clock(c, 1240, 260, t);
      // Door to the yard.
      box(c, 1640, 260, 250, 510, WOOD, { r: 110 });
      k.windowFrame(c, 1700, 340, 130, 130, t, true);
      disc(c, 1668, 560, 13, 13, "#f3c969");
    });
    g.ground((c) => {
      k.planks(c, "#cf9d70", "#b17f53");
      if (g.deep?.occlusion) floorDepth(c);
    });
    g.layer(1, (c) => {
      stand(g, "shelf", 830, [-40, 170], (p) => f.bookshelf(p, -40, 830));
      stand(g, "sofa", 850, [660, 380], (p) => f.sofa(p, 660, 850, { sag }));
      stand(g, "tv", 840, [1370, 170], (p) => f.tv(p, 1370, 840));
      stand(g, "plant", 850, [1560, 70], (p) => f.potPlant(p, 1560, 850, 0.9, t, airy(g)));
      disc(c, 1020, 945, 480, 74, "#8fb8c9", { shade: false });
      disc(c, 1020, 945, 360, 52, "#b4d3de", { shade: false, line: 0 });
      if (look) k.windowLight(c, 330, 872, look.shafts);
    });
  },
  front(g, t, { look } = {}) {
    if (look) g.layer(1, (c) => { k.sunbeams(c, look.shafts * 0.5, t, -160, -260, 1250); k.motes(c, t, { x: 150, w: 900, y: 220, h: 600, count: 16, alpha: look.shafts }); });
    g.layer(1.2, (c) => { f.table(c, 2050, 1040, 420, 1240); f.potPlant(c, -250, 1210, 1.6, t, airy(g)); }, { top: 780 });
  },
};

export const yard = {
  id: "yard", name: "Sân vườn", surfaces: { floor: 880, bench: 738 }, bounds: BOUNDS, outdoor: true,
  back(g, t, state = {}) {
    const air = airy(g);
    outdoors(g, t, state);
    g.layer(0.82, (c) => { o.fence(c, -900, 2900, 800, 150); k.chestnutTree(c, 250, 810, 1.05, t, air); k.chestnutTree(c, 2250, 820, 0.9, t + 2, air); k.garland(c, 150, t, 520, 2200, air); });
    g.ground((c) => (state.look ? k.lawn(c, 800, state.look.grass) : k.grass(c, 800)));
    g.layer(1, (c) => {
      shape(c, (p) => { p.moveTo(-900, 900); p.bezierCurveTo(300, 850, 900, 1010, 2900, 905); p.lineTo(2900, 990); p.bezierCurveTo(900, 1110, 300, 950, -900, 1000); p.closePath(); }, "#e6d5b0", { shade: false });
      for (const [x0, n] of [[620, 7], [1500, 6]]) stand(g, `bed${x0}`, 838, [x0 + n * 24 - 10, n * 24 + 60], (p) => {
        box(p, x0 - 30, 806, n * 48 + 40, 34, WOOD_DARK, { r: 14 });
        for (let i = 0; i < n; i++) k.flower(p, x0 + i * 48, 814, ["#f59ab0", "#fff0a8", "#c9a8ec"][i % 3], 1.15, t, air);
      });
      stand(g, "bench", 850, [1140, 230], (p) => o.bench(p, 1140, 850));
      stand(g, "bucket", 850, [1820, 56], (p) => o.bucket(p, 1820, 850));
      stand(g, "pot", 846, [500, 50], (p) => o.flowerPot(p, 500, 846));
      o.hose(c, 1830, 2240, 850);
      // Flower clumps and tufts in the near lawn, which only the tall frame shows much of.
      for (let i = 0; i < 26; i++) {
        const x = -600 + i * 128 + rand(i + 11) * 70, y = 1105 + rand(i + 31) * 190;
        line(c, [[x - 24, y - 22], [x - 8, y], [x, y - 32], [x + 10, y], [x + 26, y - 20]], "#8fbd63", 6);
        if (i % 2) k.flower(c, x + 34, y - 14, ["#f59ab0", "#fff0a8", "#c9a8ec"][i % 3], 1.3, t, air);
      }
      if (g.deep && state.look) k.dapple(c, 60, 850, 700, 150, state.look.leaves, t, air);
      if (g.deep) flutter(g, c, t, state.look, [[760, 700, 130], [1640, 690, 150]]);
    });
  },
  front(g, t, { look, leaves } = {}) {
    const air = airy(g);
    if (g.deep) {
      if (look) g.layer(1, (c) => { k.sunbeams(c, look.shafts, t); k.motes(c, t, { alpha: look.shafts }); });
      if (leaves) falling(g, t);
    }
    g.layer(1.18, (c) => {
      o.bush(c, -220, 1170, 1.7, air ? 9 * air(t, -220) : 0);
      for (let i = 0; i < 8; i++) k.flower(c, 1800 + i * 60, 1120 + rand(i + 2) * 40, ["#c9a8ec", "#fff0a8"][i % 2], 2, t, air);
    }, { top: 850 });
    if (g.deep) nearGrass(g, t, look);
  },
};

export const workshop = {
  id: "workshop", name: "Xưởng phát minh", surfaces: { floor: 880, bench: 640 }, bounds: BOUNDS,
  back(g, t, { look } = {}) {
    g.layer(0.9, (c) => {
      k.wall(c, "#d9bd97", "#b98f66", g.deep && "#a97c50");
      for (let x = -900; x < 3000; x += 150) line(c, [[x, -700], [x, 764]], "#c5a67e", 5);
      if (g.deep?.occlusion) corners(c, 0.26);
      // Pegboard of tools.
      box(c, 260, 260, 520, 300, "#b98f66", { r: 18, size: 200 });
      o.wrench(c, 340, 470, -0.3, 1.4); o.screwdriver(c, 440, 470, 0.2, 1.4); o.wrench(c, 540, 480, 0.15, 1.1); o.screwdriver(c, 640, 460, -0.25, 1.2);
      // Blueprint.
      box(c, 900, 260, 380, 260, "#6f9fc4", { r: 10 });
      line(c, [[950, 440], [950, 340], [1130, 340], [1130, 440]], "#e8f4ff", 5);
      for (const x of [980, 1100]) { c.beginPath(); c.arc(x, 446, 26, 0, TAU); c.lineWidth = 5; c.strokeStyle = "#e8f4ff"; c.stroke(); }
      o.gear(c, 1500, 330, 90, t * 0.6); o.gear(c, 1632, 420, 62, -t * 0.87 + 0.2, "#e58a6d");
    });
    g.ground((c) => {
      k.planks(c, "#c99a6c", "#a97c50");
      if (g.deep?.occlusion) floorDepth(c);
    });
    g.layer(1, (c) => {
      stand(g, "workbench", 850, [560, 300], (p) => {
        f.workbench(p, 560, 850);
        o.toolbox(p, 420, 640);
        o.gear(p, 690, 604, 34, t * 1.4, "#9fd3c7");
      });
      // A friendly gadget with blinking lamps.
      stand(g, "gadget", 850, [1610, 200], (p) => {
        box(p, 1450, 520, 320, 330, TEAL, { r: 44, size: 240 });
        for (let i = 0; i < 3; i++) disc(p, 1530 + i * 80, 600, 22, 22, Math.floor(t * 2 + i) % 3 ? "#f8ecd2" : "#f3c969");
        box(p, 1500, 660, 220, 110, "#344d59", { r: 18 });
        line(p, [[1520, 720], [1560, 720], [1580, 690], [1610, 750], [1640, 720], [1700, 720]], "#8ff7e4", 6);
      });
      if (look) k.windowLight(c, 780, 872, look.shafts);
    });
  },
  front(g, t, { look } = {}) {
    if (look) g.layer(1, (c) => { k.sunbeams(c, look.shafts * 0.5, t, 200, -300, 1300); k.motes(c, t, { x: 400, w: 900, y: 200, h: 600, count: 16, alpha: look.shafts }); });
    g.layer(1.2, (c) => { o.gear(c, -160, 1120, 190, t * 0.25, "#a98d5a"); o.toolbox(c, 2100, 1180, 0.6); }, { top: 900 });
  },
};

export const SETS = [house, kitchen, living, yard, workshop];
