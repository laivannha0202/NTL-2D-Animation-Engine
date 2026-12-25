// Every acting beat on all seven characters, drawn by the engine itself (`npm run poses`).
// globalThis.POSE_SHEET = { yaw, black } selects the angle and the silhouette version.
import { actorState2 } from "../story/motion2.js";
import { A } from "../story/acts.js";
import { CAST } from "../assets/characters/cast.js";
import { drawRig } from "../engine/rig.js";

// Acts last [0, WINDOW]; each row is frozen where its gesture is clearest.
export const WINDOW = 4;
const spread = (state) => Math.hypot(...[0, 1, 2].map((j) => state.pose.hands[0][j] - state.pose.hands[1][j]));
// First frame between 1 s and 3 s that scores highest.
const best = (score) => (state) => {
  let time = 1, top = -Infinity;
  for (let f = 30; f <= 90; f++) {
    const value = score(state(f / 30));
    if (value > top + 0.5) [top, time] = [value, f / 30];
  }
  return time;
};
export const ROWS = [
  { name: "rub", act: A.rub(), at: 2 },
  { name: "nibble", act: A.nibble(), at: 2 },
  { name: "hug", act: A.hug(), at: 2 },
  { name: "scheme", act: A.scheme(), at: 2 },
  { name: "clap mở", act: A.clap(), at: best(spread) },
  { name: "clap chập", act: A.clap(), at: best((s) => -spread(s)) },
  { name: "fear", act: A.fear(), at: 2 },
  { name: "yawn", act: A.yawn(), at: 2 },
  { name: "angry", act: A.angry(), at: best((s) => -s.pose.feet[1][1]) },
  { name: "laugh gập", act: A.laugh(), at: 47 / 30 },
  { name: "laugh ngả", act: A.laugh(), at: 66 / 30 },
  { name: "cheer", act: A.cheer(), at: 58 / 30 },
  { name: "point", act: A.point(1), at: 2 },
  { name: "rumble", act: A.rumble(), at: 2 },
  { name: "think", act: A.think(), at: 2 },
  { name: "puff", act: A.puff(), at: 2 },
];

/** The drawn state of one character in one row, turned by `yaw`. */
export function posed(who, row, yaw, t) {
  const actor = { who, x: 960, yaw, motion: 3, acts: row ? [[0, WINDOW, row.act]] : [], face: "normal" };
  const state = (time) => actorState2(actor, time, () => [960, 600]);
  return state(t ?? (typeof row.at === "function" ? row.at(state) : row.at));
}

const SCALE = { bruno: 0.6, bibi: 0.78, koko: 0.54, mimi: 0.56, toro: 0.86, pipo: 1.5, zipp: 0.86 };
const CELL = { width: 340, height: 330 }, LEFT = 150, TOP = 90;
export const SIZE = { width: LEFT + CELL.width * CAST.length, height: TOP + CELL.height * ROWS.length };
const INK = "#3b2b36";
// A strip shows one row's act on every character over consecutive frames.
export const STRIP = 8;
export const STRIP_SIZE = { width: LEFT + CELL.width * STRIP, height: TOP + CELL.height * CAST.length };

function strip(c) {
  const { yaw, row: name, from } = globalThis.POSE_SHEET, row = ROWS.find((r) => r.name === name);
  c.fillStyle = "#fbf6ec";
  c.fillRect(0, 0, STRIP_SIZE.width, STRIP_SIZE.height);
  CAST.forEach((ch, r) => {
    const floor = TOP + CELL.height * (r + 1) - 24;
    for (let f = 0; f < STRIP; f++) {
      const state = posed(ch.id, row, yaw, (from + f) / 30);
      drawRig(c, ch, { x: LEFT + CELL.width * (f + 0.5), y: floor, scale: SCALE[ch.id], yaw, pose: state.pose, expression: state.face });
    }
    c.fillStyle = "#d9ccb4";
    c.fillRect(0, floor, STRIP_SIZE.width, 2);
    c.fillStyle = INK; c.font = "700 26px 'Segoe UI', sans-serif"; c.textAlign = "left";
    c.fillText(ch.name, 12, floor - CELL.height / 2);
  });
  c.font = "800 34px 'Segoe UI', sans-serif";
  c.fillText(`${name}, khung ${from}–${from + STRIP - 1} (30 fps)`, 16, 44);
}

function figures(c) {
  const { yaw } = globalThis.POSE_SHEET;
  ROWS.forEach((row, r) => {
    CAST.forEach((ch, i) => {
      const state = posed(ch.id, row, yaw);
      const x = LEFT + CELL.width * (i + 0.5), y = TOP + CELL.height * (r + 1) - 24;
      drawRig(c, ch, { x, y, scale: SCALE[ch.id], yaw, pose: state.pose, expression: state.face });
    });
  });
}

export default {
  duration: 1,
  light: false,
  camera: () => {
    const size = globalThis.POSE_SHEET.row ? STRIP_SIZE : SIZE;
    return { x: size.width / 2, y: size.height / 2, zoom: 1920 / size.width };
  },
  // The sheet is taller than wide, so the stage frames it as a portrait picture.
  vertical: () => {
    const size = globalThis.POSE_SHEET.row ? STRIP_SIZE : SIZE;
    return { x: size.width / 2, w: size.width, anchor: 880 / size.height };
  },
  draw({ c }) {
    if (globalThis.POSE_SHEET.row) return strip(c);
    const { black, title } = globalThis.POSE_SHEET;
    c.fillStyle = "#fbf6ec";
    c.fillRect(0, 0, SIZE.width, SIZE.height);
    if (black) {
      const layer = new OffscreenCanvas(SIZE.width, SIZE.height);
      const lc = layer.getContext("2d", { willReadFrequently: true });
      figures(lc);
      lc.globalCompositeOperation = "source-in";
      lc.fillStyle = INK;
      lc.fillRect(0, 0, SIZE.width, SIZE.height);
      c.drawImage(layer, 0, 0);
    } else figures(c);
    c.fillStyle = INK;
    c.textBaseline = "middle";
    c.font = "800 34px 'Segoe UI', sans-serif";
    c.textAlign = "left";
    c.fillText(title, 16, 44);
    c.font = "700 26px 'Segoe UI', sans-serif";
    c.textAlign = "center";
    CAST.forEach((ch, i) => c.fillText(ch.name, LEFT + CELL.width * (i + 0.5), TOP - 20));
    c.textAlign = "left";
    c.strokeStyle = "#d9ccb4";
    c.lineWidth = 3;
    ROWS.forEach((row, r) => {
      c.fillText(row.name, 12, TOP + CELL.height * (r + 0.5));
      c.beginPath(); c.moveTo(0, TOP + CELL.height * r); c.lineTo(SIZE.width, TOP + CELL.height * r); c.stroke();
    });
  },
};
