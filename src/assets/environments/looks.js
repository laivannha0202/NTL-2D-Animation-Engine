// Colour and light of a scene, chosen by name: `scene({ look: "summerMorning" })`. A look
// colours the set, the light over the picture and the shadows; characters keep their locked
// colours. A scene without a look is drawn exactly as the sets were first approved.
//   sky [top, horizon], sun { x, y, r, color }, hills [far, near], trees (tree line), grass
//   [base, lit, shaded], facade (house front), wall (indoors), trim, glow / shade: the light
//   over the picture { color "r,g,b", alpha } from the upper left / into the lower right,
//   shadow { dx, length, alpha }: which way and how far bodies throw a shadow, shafts: how
//   strong sunbeams and window light are, leaves: how strong the shade of the foliage is.
const summer = {
  sky: ["#6fc6ee", "#e6f6f2"], sun: { x: 330, y: 70, r: 82, color: "#ffe27a" }, hills: ["#b6dfa0", "#93cf86"], trees: "#6fb77a",
  grass: ["#9ed672", "#b9e487", "#7fbf62"], facade: "#f6c99c", wall: "#d2ece4", trim: "#fff6e2",
  glow: { color: "255,232,150", alpha: 0.2 }, shade: { color: "40,70,120", alpha: 0.1 }, shadow: { dx: 1, length: 0.5, alpha: 0.2 }, shafts: 0.5, leaves: 0.16,
};

export const LOOKS = {
  // Clear, cool sky and long soft shadows.
  summerMorning: summer,
  // High sun: short shadows, the most saturated greens.
  summerNoon: { ...summer, sky: ["#4fb7ea", "#d6f1f4"], sun: { x: 900, y: -120, r: 88, color: "#fff0a0" }, grass: ["#93d166", "#b2e27c", "#74b858"], glow: { color: "255,244,190", alpha: 0.13 }, shade: { color: "40,70,120", alpha: 0.07 }, shadow: { dx: 0.35, length: 0.2, alpha: 0.24 }, shafts: 0.25, leaves: 0.2 },
  summerAfternoon: { ...summer, sky: ["#7cc3e6", "#ffeecb"], sun: { x: 1580, y: 160, r: 84, color: "#ffd56b" }, grass: ["#a8d06c", "#c8de84", "#86b45c"], glow: { color: "255,214,130", alpha: 0.22 }, shadow: { dx: -1, length: 0.6, alpha: 0.2 } },
  goldenHour: { ...summer, sky: ["#8fb4dc", "#ffcf96"], sun: { x: 1600, y: 420, r: 96, color: "#ffc15a" }, hills: ["#d2cd8c", "#aebf72"], trees: "#8da865", grass: ["#b3c566", "#d5d37c", "#8ea757"], wall: "#e8d9bd", glow: { color: "255,184,96", alpha: 0.28 }, shade: { color: "70,50,110", alpha: 0.18 }, shadow: { dx: -1, length: 1, alpha: 0.24 }, shafts: 0.7 },
  cloudyDay: { ...summer, sky: ["#b3cbd8", "#e9eeec"], sun: null, hills: ["#b9d0a8", "#9cbd8c"], trees: "#7fa680", grass: ["#97c274", "#a8cf84", "#80ab64"], glow: { color: "235,240,245", alpha: 0.08 }, shade: { color: "50,60,90", alpha: 0.12 }, shadow: { dx: 0, length: 0, alpha: 0 }, shafts: 0, leaves: 0.05 },
  // Day through a kitchen window: a cool wall, so warm fur and orange juice stand out.
  indoorDaylight: { ...summer, glow: { color: "255,238,180", alpha: 0.16 }, shade: { color: "40,60,110", alpha: 0.13 }, shadow: { dx: 1, length: 0.28, alpha: 0.16 }, shafts: 0.6 },
  indoorWarm: { ...summer, wall: "#f1dcc0", glow: { color: "255,206,130", alpha: 0.2 }, shade: { color: "80,50,90", alpha: 0.16 }, shadow: { dx: 0.6, length: 0.25, alpha: 0.18 }, shafts: 0.15 },
  evening: { ...summer, sky: ["#5b6fae", "#f3b59b"], sun: { x: 1600, y: 560, r: 90, color: "#ffb27a" }, hills: ["#8f9ba0", "#728a7c"], trees: "#587767", grass: ["#7d9f6e", "#90b07a", "#64855c"], wall: "#c9c3cf", glow: { color: "255,170,130", alpha: 0.18 }, shade: { color: "40,30,90", alpha: 0.3 }, shadow: { dx: -1, length: 0.9, alpha: 0.2 }, shafts: 0.2 },
  night: { ...summer, sky: ["#25346b", "#5c78a8"], sun: { x: 1500, y: 60, r: 62, color: "#f7f1d2" }, hills: ["#4b6588", "#3d5877"], trees: "#345069", grass: ["#4d7a72", "#5a8a7c", "#3f655f"], facade: "#cdb9b4", wall: "#8f9fbe", glow: { color: "190,210,255", alpha: 0.1 }, shade: { color: "15,20,70", alpha: 0.42 }, shadow: { dx: 0.4, length: 0.4, alpha: 0.16 }, shafts: 0, leaves: 0 },
};

export function lookOf(name) {
  if (!name) return undefined;
  if (!LOOKS[name]) throw new Error(`unknown look "${name}" (${Object.keys(LOOKS).join(", ")})`);
  return LOOKS[name];
}
