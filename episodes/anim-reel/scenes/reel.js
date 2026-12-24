// Animation library reel: every character's cycles and actions, plus their voices.
import { progress } from "../../../src/engine/math.js";
import { window01, footsteps } from "../../../src/engine/anim.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { CAST } from "../../../src/assets/characters/cast.js";
import { wings } from "../../../src/assets/characters/koko.js";
import { STYLE, idle, locomote, fly, jump, surprise, laugh, angry, fear, fall, slide, perform, mix } from "../../../src/assets/characters/act.js";

const DURATION = 32;
const X = [240, 480, 710, 950, 1180, 1405, 1640];
// Ground speed per character for the in-place cycles (local px per second).
const WALK = [150, 120, 160, 120, 60, 90, 130], RUN = [420, 400, 460, 420, 150, 220, 520];
const PARTS = [[0, "Đi"], [6, "Chạy"], [12, "Ngạc nhiên · Cười · Giận · Sợ"], [18, "Nhảy · Ngã · Trượt"], [24, "Giọng và động tác riêng"]];
const VOICES = ["bruno_hmm", "bibi_giggle", "koko_quack", "mimi_ooh", "toro_hum", "pipo_tweet", "zipp_beep"];

function state(ch, i, t) {
  // BIBI's tail hides behind the body near 0.3 rad, so she stands a little further round.
  let yaw = ch.id === "bibi" ? 0.6 : 0.35, face = "normal", pose = idle(ch, t);
  if (t < 6) { yaw = 1.3; face = "happy"; pose = mix(pose, locomote(ch, t * WALK[i], { yaw, t })); }
  else if (t < 12) {
    yaw = 1.3; face = i === 6 ? "angry" : "surprised";
    pose = ch.id === "pipo" ? mix(pose, fly(ch, t), { lift: 70 + Math.sin(t * 9) * 14, lean: 0.3 }) : mix(pose, locomote(ch, t * RUN[i], { run: true, yaw, t }));
  } else if (t < 18) {
    const u = t - 12;
    if (u < 1.5) { face = "surprised"; pose = mix(pose, surprise(ch, t, 12.2)); }
    else if (u < 3) { face = "happy"; pose = mix(pose, laugh(ch, t)); }
    else if (u < 4.5) { face = "angry"; pose = mix(pose, angry(ch, t)); }
    else { face = "scared"; pose = mix(pose, fear(ch, t)); }
  } else if (t < 24) {
    if (t < 20) { face = "happy"; pose = mix(pose, jump(t, 18.3 + i * 0.05, 0.6, 130), ch.id === "bibi" ? { tail: -0.25 * window01(t, 18.3, 19) } : {}); }
    else if (t < 22) { face = t < 21.3 ? "surprised" : "confused"; pose = mix(pose, fall(ch, t, 20.2 + i * 0.04)); }
    else { yaw = 1.2; face = "scared"; pose = mix(pose, slide(ch, t, 22.2, 23.4)); }
  } else {
    const at = 24.2 + i * 1.05, on = window01(t, at, at + 0.9, 0.15, 0.2);
    face = on > 0.5 ? "happy" : "normal";
    if (on > 0) {
      if (ch.id === "bruno") pose = mix(pose, { hands: [[-28, -100, 108], [40, -116 + Math.sin(t * 14) * 16, 108]], puff: false });
      if (ch.id === "bibi") pose = mix(pose, laugh(ch, t), { tail: 0.4 * Math.sin(t * 12) * on, tailCurl: Math.sin(t * 7) * on });
      if (ch.id === "koko") {
        const beat = (Math.sin(t * 22) + 1) / 2, flap = wings(beat > 0.5 ? "up" : "spread");
        pose = mix(pose, flap, { lift: 10 * beat, hairs: 1 });
      }
      if (ch.id === "mimi") pose = mix(pose, { hands: [[-14 - 14 * Math.abs(Math.sin(t * 14)), -130, 78], [14 + 14 * Math.abs(Math.sin(t * 14)), -130, 78]], ears: 0.3 * Math.sin(t * 9), lift: 16 * Math.abs(Math.sin(t * 9)) });
      if (ch.id === "toro") pose = mix(pose, { retract: 0.85 * window01(t, at + 0.1, at + 0.55, 0.2, 0.3) });
      if (ch.id === "pipo") pose = mix(pose, fly(ch, t), { lift: 90 * on, beak: 0.5 + 0.5 * Math.sin(t * 26) });
      if (ch.id === "zipp") pose = mix(pose, { headYaw: Math.PI * 2 * progress(t, at, at + 0.9), antenna: Math.sin(t * 20) * 0.6 });
    }
  }
  return { x: X[i], yaw, face, pose };
}

export default {
  id: "anim-reel",
  duration: DURATION,
  camera: () => ({ x: 955, y: 735, zoom: 1.1 }),
  music: [[0, "morning", 104], [6, "chase", 152], [12, "party", 118]],
  ambience: "garden",
  sfx: [
    ...footsteps([[0, 0, "linear"], [6, 6 * WALK[0], "linear"]], STYLE.bruno.walk.stride, 0, 5.9).map((t) => [t, "step", { gain: 0.6 }]),
    ...footsteps([[0, 0], [6, 0], [12, 6 * RUN[0], "linear"]], STYLE.bruno.run.stride, 6.1, 11.9).map((t) => [t, "step", { gain: 0.6 }]),
    [12.2, "surprise"], [13.5, "bibi_giggle"], [15, "bruno_grr"], [16.5, "koko_grumble"],
    [18.3, "boing"], [18.95, "land"], [20.2, "whistle_down"], [20.75, "land"], [22.2, "skid"],
    ...VOICES.map((sound, i) => [24.2 + i * 1.05, sound]), [25.5, "squeak", { gain: 0.5 }], [29.6, "pipo_tweet"], [30.55, "zipp_done"],
  ],
  draw(g, t) {
    yard.back(g, t, {});
    const { c } = g;
    CAST.forEach((ch, i) => perform(c, ch, { ...state(ch, i, t), y: 960, scale: 1, t }));
    const title = PARTS.filter(([at]) => t >= at).at(-1)[1];
    c.font = "800 46px 'Segoe UI', sans-serif"; c.textAlign = "center"; c.lineJoin = "round";
    c.lineWidth = 10; c.strokeStyle = "#4a3040"; c.strokeText(title, 960, 320); c.fillStyle = "#fff8ea"; c.fillText(title, 960, 320);
  },
};
