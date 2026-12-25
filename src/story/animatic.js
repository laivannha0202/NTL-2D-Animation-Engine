// Animatic: any episode's storyboard.js played at its real timing, with rough movement and
// temp sound.
import { clamp, lerp, progress } from "../engine/math.js";
import { smooth, window01 } from "../engine/anim.js";
import { SETS } from "../assets/environments/sets.js";
import * as furniture from "../assets/props/furniture.js";
import * as story from "../assets/props/story.js";
import { sleepBubble } from "../assets/props/effects.js";
import * as outdoor from "../assets/props/outdoor.js";
import { box, line, disc } from "../assets/environments/kit.js";
import { CAST } from "../assets/characters/cast.js";
import { wings } from "../assets/characters/koko.js";
import { idle, locomote, fly, jump, surprise, laugh, angry, perform, mix } from "../assets/characters/act.js";

const CHARACTERS = Object.fromEntries(CAST.map((c) => [c.id, c]));
const ENVS = Object.fromEntries(SETS.map((s) => [s.id, s]));

// Named storyboard poses.
function posed(ch, name, t) {
  if (!name) return {};
  const hands = (near, far) => ({ hands: [near, far] });
  return {
    mitts: hands([-86, -150, 80], [86, -150, 80]),
    fork: hands([60, -150, 104], ch.pose.hands[1]),
    cup: hands([-30, -130, 100], [30, -130, 100]),
    rub: { ...hands([-46, -282, 100], [46, -282, 100]), blink: 1 },
    puff: { puff: true, ...hands([-86, -144, 54], [86, -144, 54]) },
    stuck: { roll: -1.45 + 0.07 * Math.sin(t * 9), lift: -40 },
    wrench: { hold: "wrench", ...hands([-58, -74, 40], [78, -100, 44]) },
    target: { icon: "target" },
    extend: hands([-92, -90, 30], [36, -126, 210]),
    seated: { feet: [[-52, -20, 90], [52, -20, 90]], lift: -58 },
    asleep: { feet: ch.pose.feet.map(([lat]) => [lat * 1.2, -20, 70]), lift: -ch.height * 0.58, blink: 1, tilt: 0.16 },
    lookUp: { tilt: -0.25, look: [0, -1] },
    arms: hands([-150, -250, 40], [150, -250, 40]),
    hug: hands([30, -130, 110], [-30, -112, 112]),
  }[name] ?? {};
}

function acted(ch, act, t) {
  if (!act) return {};
  const swing = Math.sin(t * 7);
  if (act === "surprise") return surprise(ch, t, 0.15);
  if (act === "laugh") return laugh(ch, t);
  if (act === "angry") return angry(ch, t);
  if (act === "hop") return jump(t, 0.6, 0.6, 120);
  if (act === "fly") return fly(ch, t);
  if (act === "spin") return { headYaw: 0, roll: t * 6 * (1 - progress(t, 2.6, 3.4)), lift: 30 * Math.abs(Math.sin(t * 6)) };
  if (act === "sniff") return { tilt: -0.14, lift: 10 * Math.max(0, swing) };
  if (act === "idea") return { hands: [[-8 + swing * 8, -92, 78], [10 - swing * 8, -90, 80]] };
  if (ch.id === "koko") return wings("spread");
  const [a, b] = ch.pose.hands;
  if (act === "point") return { hands: [a, [b[0] * 1.6, b[1] - 80, 30]] };
  if (act === "sweep") return { hands: [[a[0] * 0.3 + swing * 24, a[1], 80], [b[0] * 0.3 + swing * 24, b[1] + 20, 80]] };
  return { hands: [[a[0] * 0.55, a[1] - 40, 90], [b[0] * 0.55, b[1] - 40, 90]] };
}

function drawActor(c, [id, x, o], t, dur) {
  const ch = CHARACTERS[id];
  const k = smooth(clamp(t / dur));
  const moving = o.to !== undefined && o.to !== x;
  const here = moving ? lerp(x, o.to, o.run ? clamp(t / dur) : k) : x;
  const yaw = o.yaw ?? 0.25;
  let pose = mix(idle(ch, t + x), posed(ch, o.pose, t), acted(ch, o.act, t));
  if (moving && o.act !== "fly" && o.act !== "spin") pose = mix(pose, locomote(ch, Math.abs(here - x) / (o.scale ?? 1), { run: o.run, yaw, t }));
  perform(c, ch, { x: here, y: o.y ?? 880, scale: o.scale ?? 1, yaw, face: o.face ?? "normal", pose, t });
}

function drawProp(c, [name, x, y, o], t, dur) {
  const k = smooth(clamp(t / dur));
  const px = o.to === undefined ? x : lerp(x, o.to, k), py = o.toY === undefined ? y : lerp(y, o.toY, k);
  const speed = o.to === undefined ? 0 : (o.to - x) / dur;
  const car = { dir: speed < 0 ? -1 : 1, spin: px / 17, scale: o.small ?? 0.88 };
  const jiggle = clamp(-speed / 900, -0.7, 0.7) + 0.04 * Math.sin(t * 5);
  const draw = {
    table: () => furniture.table(c, px, py, 760, 880, { cloth: "#9fd3c7" }),
    partyTable: () => furniture.table(c, px, py, o.width ?? 420, Math.max(py + 120, 900), o.cloth === null ? {} : { cloth: o.cloth ?? "#f59ab0" }),
    counter: () => furniture.counter(c, px, 300, 910, py),
    chair: () => furniture.chair(c, px, py),
    sofaFront: () => furniture.sofa(c, px, py + 70),
    cakeCar: () => story.cakeOnCar(c, px, py, { ...car, jiggle }),
    cake: () => story.cake(c, px, py, { scale: 0.9, jiggle }),
    car: () => story.car(c, px, py, car),
    plate: () => story.plate(c, px, py),
    remote: () => story.remote(c, px, py, { press: Math.max(0, Math.sin(t * 9)), scale: 0.8 }),
    fork: () => story.fork(c, px, py, { rot: Math.PI / 2 }),
    cup: () => story.cup(c, px, py, t),
    mitt: () => story.ovenMitt(c, px, py),
    slice: () => story.slice(c, px, py),
    slices: () => { for (let i = 0; i < o.count; i++) story.slice(c, px - o.span / 2 + (i * o.span) / (o.count - 1), py, 0.8); },
    broom: () => outdoor.broom(c, px, py, 0.18 * Math.sin(t * 7)),
    can: () => outdoor.wateringCan(c, px, py, { pour: o.pour ?? 0, t }),
    sprinkler: () => outdoor.sprinkler(c, px, py, t),
    toolbox: () => outdoor.toolbox(c, px, py, 0.5),
    bush: () => outdoor.bush(c, px, py, 1.1, t > dur * 0.7 ? Math.sin(t * 40) * 5 : 0),
    pot: () => outdoor.flowerPot(c, px, py, 1),
    book: () => { c.save(); c.translate(px, py); c.rotate(px % 3 ? 0.4 : -0.3); box(c, -40, -20, 80, 22, "#9b83c9", { r: 5 }); c.restore(); },
    bubble: () => sleepBubble(c, px, py, lerp(o.r, o.toR ?? o.r, k), t),
    stack: () => {
      for (let i = 0; i < 9; i++) box(c, px - 55 + (i % 3) * 7 + (o.sway ?? 0) * i * 14 * Math.sin(t * 4), py - 24 * (i + 1), 110, 24, ["#9b83c9", "#5aa99b", "#e58a6d", "#f3c969"][i % 4], { r: 5 });
    },
    cloth: () => {
      const sag = 36 + 8 * Math.sin(t * 3);
      c.beginPath(); c.moveTo(px - o.w / 2, py); c.quadraticCurveTo(px, py + sag * 2.2, px + o.w / 2, py);
      c.quadraticCurveTo(px, py + sag * 1.1, px - o.w / 2, py); c.fillStyle = "#f59ab0"; c.fill();
      line(c, [[px - o.w / 2, py], [px, py + sag * 2.2], [px + o.w / 2, py]], "#7a5560", 4);
    },
    logo: () => {
      const pop = 1 + 0.06 * Math.sin(t * 5) * window01(t, 0, 1.2);
      c.save(); c.translate(px, py); c.scale(pop, pop);
      disc(c, 0, 30, 620, 250, "#fff3dc", { line: 8 });
      c.textAlign = "center"; c.lineJoin = "round";
      for (const [text, size, dy, color] of [["CHESTNUT VALLEY", 96, -20, "#a8693f"], ["PALS", 150, 130, "#48a99a"]]) {
        c.font = `900 ${size}px 'Segoe UI', sans-serif`; c.lineWidth = 18; c.strokeStyle = "#4a3040"; c.strokeText(text, 0, dy); c.fillStyle = color; c.fillText(text, 0, dy);
      }
      c.restore();
    },
  }[name];
  if (!draw) throw new Error(`storyboard: unknown prop "${name}"`);
  draw();
}

// Screen-space slate so the boards and the video can be read on their own.
function slate(c, shot) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const s = c.canvas.width / 1920;
  c.scale(s, s);
  c.fillStyle = "rgba(40,24,36,0.82)"; c.fillRect(0, 956, 1920, 124);
  c.fillStyle = "#fff8ea"; c.textAlign = "left";
  c.font = "800 40px 'Segoe UI', sans-serif";
  c.fillText(`${shot.id}  ${shot.start.toFixed(1)}–${shot.end.toFixed(1)}s  ${shot.size}`, 30, 1005);
  c.font = "500 34px 'Segoe UI', sans-serif";
  c.fillText(shot.action, 30, 1055, 1860);
  c.restore();
}

export function animatic({ SCENES, timeline }, sceneId) {
  const scene = SCENES.find((s) => s.id === sceneId);
  const shots = timeline().filter((s) => s.scene === sceneId);
  const duration = shots.reduce((sum, s) => sum + s.dur, 0);
  const current = (t) => shots.findLast((s) => s.local <= t + 1e-6);
  // Music names like "sneaky → chase" change at the last third of the scene.
  const moods = scene.music.split(" → ");
  return {
    id: `animatic-${sceneId}`,
    duration,
    cuts: shots.slice(1).map((s) => s.local),
    ambience: scene.ambience,
    music: moods.map((mood, i) => [i * duration * 0.66, mood, { morning: 104, sneaky: 100, chase: 152, party: 118 }[mood]]),
    sfx: shots.flatMap((s) => s.sfx.map((name, i) => [s.local + 0.15 + (i * (s.dur - 0.4)) / s.sfx.length, name, { gain: 0.8, ...(name === "motor" && { dur: 1 }) }])),
    ...(shots[0].in && { transitionIn: shots[0].in }),
    ...(shots.at(-1).out && { transitionOut: shots.at(-1).out }),
    camera(t) {
      const s = current(t), k = smooth(clamp((t - s.local) / s.dur)), to = s.to ?? [s.cam[0], s.cam[1], s.cam[2] * 1.035];
      return { x: lerp(s.cam[0], to[0], k), y: lerp(s.cam[1], to[1], k), zoom: lerp(s.cam[2], to[2], k) };
    },
    draw(g, t) {
      const shot = current(t), local = t - shot.local;
      const env = ENVS[shot.env];
      const state = { ...shot.state };
      if (state.dawn) state.dawn = lerp(state.dawn[0], state.dawn[1], clamp(local / shot.dur));
      env.back(g, local + shot.start, state);
      for (const prop of shot.props) if (!prop[3].front) drawProp(g.c, prop, local, shot.dur);
      for (const actor of shot.actors) drawActor(g.c, actor, local, shot.dur);
      for (const prop of shot.props) if (prop[3].front) drawProp(g.c, prop, local, shot.dur);
      env.front(g, local + shot.start);
      slate(g.c, shot);
    },
  };
}
