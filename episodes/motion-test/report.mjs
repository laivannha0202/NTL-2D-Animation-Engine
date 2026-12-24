// Frame-by-frame measurement of the old and new motion tests.
// Contacts are found in the drawn geometry, then compared with the sound cue times.
//   node episodes/motion-test/report.mjs
import { writeFileSync } from "node:fs";
import { SFX } from "../../pipeline/audio.mjs";
import { RATE } from "../../pipeline/sounds.mjs";
import { solveArm } from "../../src/engine/ik.js";
import { ARMS, handWorld } from "../../src/story/motion2.js";
import { PRESSES, DURATION } from "./common.js";

const FPS = 30, FRAMES = DURATION * FPS;
const PEOPLE = ["bruno", "bibi", "koko", "pipo", "zipp"];
const round = (v, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

export function measure(scene) {
  const states = Object.fromEntries(PEOPLE.map((who) => [who, Array.from({ length: FRAMES }, (_, f) => {
    const state = scene.actor(who, f / FPS);
    // The old system leaves resting limbs to the rig defaults: fill them in.
    return { ...state, pose: { ...state.ch.pose, sx: 1, sy: 1, ...state.pose } };
  })]));

  // Limbs: what is actually drawn from shoulder to wrist.
  const arms = {};
  for (const who of ["bruno", "bibi", "zipp"]) {
    const { shoulder: [lat, y] } = ARMS[who];
    const reach = [], bone = [], elbow = [], step = [];
    states[who].forEach((s, f) => {
      s.pose.hands.forEach((hand, i) => {
        const side = i ? 1 : -1, root = [side * lat, y, 0];
        let wrist = hand;
        if (s.pose.armLength) {
          const length = s.pose.armLength + (s.pose.stretch?.[i] ?? 0);
          const arm = solveArm(root, hand, length, side);
          wrist = arm.wrist;
          bone.push(dist(arm.elbow, root) - length / 2, dist(arm.wrist, arm.elbow) - length / 2);
          const upper = root.map((v, j) => v - arm.elbow[j]), fore = arm.wrist.map((v, j) => v - arm.elbow[j]);
          elbow.push((Math.acos(Math.max(-1, Math.min(1, upper.reduce((a, v, j) => a + v * fore[j], 0) / (Math.hypot(...upper) * Math.hypot(...fore))))) * 180) / Math.PI);
        }
        // ZIPP's telescope is the one intended change of length.
        if (!(who === "zipp" && f >= 16.3 * FPS)) reach.push(dist(wrist, root));
        const before = f && states[who][f - 1];
        if (before) {
          const prev = before.pose.armLength ? solveArm(root, before.pose.hands[i], before.pose.armLength + (before.pose.stretch?.[i] ?? 0), side).wrist : before.pose.hands[i];
          if (!(who === "zipp" && f >= 16.3 * FPS)) step.push(dist(wrist, prev));
        }
      });
    });
    arms[who] = {
      reachMin: round(Math.min(...reach)), reachMax: round(Math.max(...reach)),
      ...(bone.length && { boneError: round(Math.max(...bone.map(Math.abs)), 6), elbowMin: round(Math.min(...elbow)), elbowMax: round(Math.max(...elbow)) }),
      maxStep: round(Math.max(...step)), jumps: step.filter((d) => d > 30).length,
    };
  }

  // PIPO's wing tip angle while airborne: beats per second and the largest turn in a frame.
  const wing = states.pipo.map((s) => {
    const [lat, y] = ARMS.pipo.shoulder, h = s.pose.hands[1];
    return { air: (s.pose.lift ?? 0) * s.scale, angle: Math.atan2(y - h[1], h[0] - lat) };
  });
  const flying = wing.map((w, f) => ({ ...w, f })).filter((w) => w.air > 100);
  const mean = flying.reduce((a, w) => a + w.angle, 0) / flying.length;
  const crossings = flying.filter((w, i) => i && flying[i - 1].angle < mean && w.angle >= mean).length;
  const pipo = {
    beatsPerSecond: round(crossings / (flying.length / FPS), 2),
    maxWingTurnPerFrame: round((Math.max(...flying.map((w, i) => (i ? Math.abs(w.angle - flying[i - 1].angle) : 0))) * 180) / Math.PI),
  };

  // Press contacts: frames where BIBI's striking paw is at the bottom of a dip.
  const finger = states.bibi.map((s) => handWorld(s, 1)[1]);
  const contacts = [];
  for (let f = Math.round(9.8 * FPS); f < Math.round(13.4 * FPS); f++) {
    if (finger[f] - finger[f - 3] > 2.5 && finger[f] - finger[f + 4] > 2.5 && finger[f] >= finger[f - 1] && finger[f] > finger[f + 1] - 0.01) contacts.push(f);
  }

  // Footfalls: frames where a lifted foot reaches the ground again.
  const landings = [];
  for (const who of ["bruno", "bibi"]) {
    for (let f = 1; f < Math.round(3.7 * FPS); f++) {
      const up = (k) => states[who][k].pose.feet.map((foot) => states[who][k].ch.pose.feet[0][1] - foot[1]);
      // A footfall well outside the frame is deliberately silent.
      const cam = scene.camera(f / FPS);
      if (Math.abs(states[who][f].x - cam.x) > (1.25 * 960) / cam.zoom) continue;
      up(f).forEach((h, i) => { if (h < 0.5 && up(f - 1)[i] >= 0.5) landings.push(f); });
    }
  }

  const cues = (name) => scene.sfx.filter(([, sound]) => sound === name).map(([t]) => Math.round(t * FPS)).sort((a, b) => a - b);
  const offsets = (events, sounds) => events.map((f) => Math.min(...sounds.map((s) => Math.abs(s - f))));
  const clicks = cues("n_click").filter((f) => f > 9.8 * FPS && f < 13.4 * FPS);
  const steps = [...cues("n_step"), ...cues("n_step_soft")].filter((f) => f < 3.7 * FPS);
  return {
    arms, pipo,
    press: { wanted: PRESSES.length, seen: contacts.length, sounds: clicks.length, contactFrames: contacts, soundFrames: clicks, maxOffsetFrames: contacts.length ? Math.max(...offsets(contacts, clicks)) : null },
    steps: { footfalls: landings.length, sounds: steps.length, maxOffsetFrames: landings.length ? Math.max(...offsets(landings, steps)) : null },
  };
}

// Time each sound takes to become audible: a late attack would read as lag.
export const onsets = (names) => Object.fromEntries(names.map((name) => {
  const samples = SFX[name]({}), peak = samples.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  return [name, round((samples.findIndex((v) => Math.abs(v) > peak * 0.1) / RATE) * 1000)];
}));

if (process.argv[1]?.endsWith("report.mjs")) {
  const load = async (dir) => (await import(`../${dir}/scenes/clip.js`)).default;
  const report = { old: measure(await load("motion-test-old")), new: measure(await load("motion-test")), onsetMs: onsets(["n_click", "n_step", "n_step_soft", "n_motor", "n_whoosh", "n_thud", "n_alert", "n_flap"]) };
  writeFileSync(new URL("./report.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report));
}
