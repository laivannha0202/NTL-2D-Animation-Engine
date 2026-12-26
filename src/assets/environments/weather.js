// Weather of a scene: `scene({ weather: "lightRain" })`. It is part of the story, so it shows in
// both render modes. `back` lies behind the cast, `front` over it; both read only the time.
import { TAU, rand } from "../../engine/math.js";
import { driftingLeaves } from "./kit.js";

function rain(c, t, { count, y, h, length, width, alpha, speed, seed }) {
  c.save(); c.strokeStyle = `rgba(214,236,250,${alpha})`; c.lineWidth = width; c.lineCap = "round"; c.beginPath();
  for (let i = 0; i < count; i++) {
    const p = (rand(i + seed) + t * speed * (0.85 + 0.3 * rand(i + seed + 40))) % 1, px = -700 + rand(i * 3 + seed) * 3400 + p * 90, py = y + p * h;
    c.moveTo(px, py); c.lineTo(px + length * 0.16, py + length);
  }
  c.stroke(); c.restore();
}
// Rings where drops meet the ground.
function rings(c, t, count = 26) {
  c.save(); c.strokeStyle = "#e8f6ff"; c.lineWidth = 3;
  for (let i = 0; i < count; i++) {
    const turn = t * 1.7 + rand(i + 5), n = Math.floor(turn), p = turn - n, x = -500 + rand(i * 13 + n * 3) * 2900, y = 830 + rand(i * 7 + n) * 330;
    c.globalAlpha = 0.55 * (1 - p); c.beginPath(); c.ellipse(x, y, 4 + 26 * p, (4 + 26 * p) * 0.28, 0, 0, TAU); c.stroke();
  }
  c.restore();
}
// Standing water with the sky in it.
export function puddle(c, x, y, rx, t, sky = "#cfeaf8") {
  const ry = rx * 0.2;
  c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = "rgba(70,110,120,0.45)"; c.fill();
  c.clip(); c.fillStyle = sky; c.globalAlpha = 0.75;
  c.beginPath(); c.ellipse(x - rx * 0.08, y - ry * 0.25 + Math.sin(t * 1.3 + x) * 1.5, rx * 0.86, ry * 0.7, 0, 0, TAU); c.fill();
  c.strokeStyle = "#ffffff"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(x - rx * 0.5, y - ry * 0.3); c.lineTo(x - rx * 0.12 + 5 * Math.sin(t), y - ry * 0.3); c.stroke();
  c.restore();
}
const PUDDLES = [[330, 960, 120], [1360, 985, 150], [900, 1100, 190], [1780, 930, 90]];

export const WEATHERS = {
  sunny: {},
  cloudy: { look: "cloudyDay" },
  wind: { wind: 1.9, back: (c, t, air) => driftingLeaves(c, t * 1.6, air, { count: 9 }), front: (c, t, air) => driftingLeaves(c, t * 1.9 + 3, air, { count: 5, top: -40 }) },
  lightRain: {
    look: "cloudyDay", wind: 0.7,
    back: (c, t) => { rain(c, t, { count: 90, y: -500, h: 1450, length: 34, width: 2.5, alpha: 0.5, speed: 0.9, seed: 3 }); rings(c, t); },
    front: (c, t) => rain(c, t, { count: 46, y: -700, h: 2300, length: 62, width: 4, alpha: 0.42, speed: 1.05, seed: 91 }),
  },
  afterRain: { look: "summerMorning", wind: 0.6, back: (c, t, air, look) => { for (const [x, y, r] of PUDDLES) puddle(c, x, y, r, t, look?.sky[1]); } },
  sunset: { look: "goldenHour" },
  night: { look: "night" },
};
export function weatherOf(name) {
  if (!name) return undefined;
  if (!WEATHERS[name]) throw new Error(`unknown weather "${name}" (${Object.keys(WEATHERS).join(", ")})`);
  return WEATHERS[name];
}
