// Motion test, old system: the same choreography acted the way the episode was built.
import { scene, rolling, drawRolling } from "../../../src/story/director.js";
import { A } from "../../../src/story/acts.js";
import { reach } from "../../../src/assets/characters/act.js";
import { yard } from "../../../src/assets/environments/sets.js";
import { table } from "../../../src/assets/props/furniture.js";
import { remote, cup } from "../../../src/assets/props/story.js";
import { DURATION, PRESSES, X, AIR, YAW, CAR, CAR_Y, TABLE, SHOTS } from "../../motion-test/common.js";

const carAt = (t) => rolling(t, CAR, CAR_Y);

export default scene({
  id: "clip",
  duration: DURATION,
  set: yard,
  cast: [
    { who: "koko", x: X.koko, yaw: YAW.koko, face: [[0, "normal"], [7.5, "smug"], [10.5, "surprised"], [12.9, "happy"]], acts: [[7.4, 8.4, A.adjustGlasses()], [10.5, 11.3, A.surprise()], [13.2, 14.2, A.adjustGlasses()]] },
    { who: "bruno", x: X.bruno, yaw: YAW.bruno, face: [[0, "happy"], [3.9, "normal"], [5.5, "happy"], [10.55, "surprised"], [12.9, "happy"]], acts: [[5.8, 7.5, (ch, t, t0, t1, { yaw }) => ({ hands: [reach(yaw, -20, -120, 50), reach(yaw, 175, -176, 40)], lean: 0.13 })], [10.55, 11.4, A.surprise()]] },
    { who: "bibi", x: X.bibi, yaw: YAW.bibi, runAt: 100, face: [[0, "happy"], [3.4, "normal"], [6.4, "smug"], [10.4, "happy"], [14.5, "confused"], [15.7, "happy"]], acts: [[4.3, 5.25, A.jump(52, 0.5)], [9.8, 13.3, A.press(PRESSES)], [13.5, 14.3, A.cheer()]] },
    { who: "pipo", x: X.pipo, yaw: YAW.pipo, air: AIR, face: [[0, "normal"], [9.0, "happy"]] },
    { who: "zipp", x: X.zipp, yaw: YAW.zipp, face: [[0, "happy"], [15.55, "surprised"], [16.5, "happy"]], acts: [[15.55, 16.4, A.surprise()], [16.5, 17.5, A.extend(150)]] },
  ],
  split: 890,
  middle: ({ c, t }) => {
    table(c, TABLE.x, TABLE.top, TABLE.width, 880, { cloth: "#f59ab0" });
    cup(c, TABLE.cup, TABLE.top, t);
  },
  over: ({ c, t, hand }) => {
    const [x, y] = hand("bibi", 0);
    if (t >= 6.4) remote(c, x - 6, y - 4, { press: t > 10 && t < 13 ? Math.max(0, Math.sin(t * 17)) : 0, scale: 0.72, lit: true });
    drawRolling(c, carAt(t), { scale: 0.62 });
  },
  shots: SHOTS,
  // Hand-typed times, as in the episode.
  sfx: [
    [5.8, "stretch", { gain: 0.4 }], [7.9, "click", { gain: 0.3 }], [8.55, "pipo_tweet", { gain: 0.45 }], [9.1, "whoosh", { gain: 0.3 }],
    [10.45, "click"], [10.75, "click"], [11.05, "click"], [11.5, "click"], [12.1, "click"], [10.55, "bruno_oh", { gain: 0.55 }], [10.5, "koko_gasp", { gain: 0.5 }],
    ...PRESSES.map((p) => [p, "motor", { dur: 0.4, rate: 1.2, gain: 0.45 }]),
    [13.5, "bibi_giggle", { gain: 0.5 }], [15.6, "zipp_alert", { gain: 0.6 }], [16.5, "stretch", { gain: 0.5 }], [17.0, "zipp_beep", { gain: 0.5 }],
  ],
});
