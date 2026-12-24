// Choreography shared by the old and new motion tests: same positions, timing and camera.
export const DURATION = 18;
const snap = (t) => Math.round(t * 30) / 30;
// Deliberately uneven: a child does not press on a metronome.
export const PRESSES = [10.4, 11.1, 12.05, 12.65].map(snap);

export const X = {
  koko: [[0, 390]],
  bruno: [[0, 540], [0.6, 540], [3.6, 810, "inOutSine"]],
  bibi: [[0, 1850], [0.9, 1850], [3.4, 1310, "inOutSine"]],
  pipo: [[0, 1500], [9.0, 1500], [11.2, 1090, "inOutSine"], [13.8, 1460, "inOutSine"]],
  zipp: [[0, 1980], [13.9, 1980], [15.2, 1610, "inOutSine"]],
};
export const AIR = [[0, 0], [9.0, 0], [10.2, 300, "outQuad"], [12.2, 320, "inOutSine"], [13.8, 0, "inOutSine"]];
export const YAW = {
  koko: [[0, 0.35]],
  bruno: [[0, 1.2], [3.4, 1.2], [4.0, 0.5, "inOutSine"]],
  bibi: [[0, -1.3], [3.4, -1.3], [3.75, -0.6, "inOutSine"], [4.3, -0.6], [5.0, 1.1, "inOutSine"], [5.6, 1.1], [6.3, -0.55, "inOutSine"]],
  pipo: [[0, -0.5], [9.0, -0.5], [9.4, -0.65], [11.0, -0.65], [11.6, 0.65, "inOutSine"], [13.6, 0.65], [14.0, -0.4]],
  zipp: [[0, -1.2], [15.0, -1.2], [15.6, -0.45, "inOutSine"]],
};
// The car moves once per press, and only then.
export const CAR = [[0, 940], ...PRESSES.flatMap((p, i) => [[p, 940 + i * 85], [p + 0.4, 940 + (i + 1) * 85, "outQuad"]])];
export const CAR_Y = 985;
export const TABLE = { x: 1065, top: 745, width: 200, cup: 985 };

export const SHOTS = [
  { t: 0, x: 880, y: 690, zoom: 1.5, to: { zoom: 1.55 }, see: [] },
  { t: 5.6, x: 760, y: 660, zoom: 1.75, to: { zoom: 1.85 }, see: ["bruno", "koko"] },
  { t: 9.0, x: 1100, y: 640, zoom: 1.4, see: ["bibi", "pipo", "bruno"] },
  { t: 13.9, x: 1250, y: 680, zoom: 1.55, to: { zoom: 1.65 }, see: ["bibi"] },
];
