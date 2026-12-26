// The 2.5D space: one projection for picture, checks and sound; layers, shadows, order, solid
// things; and characters and props that move through depth without slipping or jumping.
import test from "node:test";
import assert from "node:assert/strict";
import { HORIZON, STAGE_LINE, floorSlip, fromScreen, layerAt, nearness, project, toScreen, unproject, zoomOf } from "../src/engine/projection.js";
import { apply, invert, multiply, parts, place, reparent } from "../src/engine/transform.js";
import { castAlpha, castMatrix, contactShade } from "../src/engine/shadows.js";
import { FEATURES, QUALITY, resolveRender } from "../src/engine/modes.js";
import { gusts, wind } from "../src/engine/wind.js";
import { cameraFor } from "../src/engine/stage.js";
import { byDepth, hidden, inside, orderFlicker } from "../src/story/depth.js";
import { boxHull, circles, firstTouch, meets, overlap, placed } from "../src/story/collide.js";
import { letGo } from "../src/story/physics.js";
import { bakeFollow } from "../src/story/camera.js";
import { scene } from "../src/story/director.js";
import { footWorld } from "../src/story/locomotion.js";
import { house, yard } from "../src/assets/environments/sets.js";
import { weatherOf } from "../src/assets/environments/weather.js";
import { footContact } from "../pipeline/motion-check.mjs";

const FPS = 30, near = (a, b, e = 1e-6, m) => assert.ok(Math.abs(a - b) <= e, m ?? `${a} is not ${b}`);

test("the ground runs to the horizon: farther is smaller and higher, and back again", () => {
  assert.deepEqual(project(700, 0), { x: 700, y: STAGE_LINE, k: 1 });
  let last = project(700, -300);
  for (let Z = -200; Z < 4000; Z += 100) { const now = project(700, Z); assert.ok(now.k < last.k && now.y < last.y && now.y > HORIZON); last = now; }
  for (const [X, Z] of [[300, 0], [1500, 700], [960, -250]]) { const s = project(X, Z), back = unproject(s.x, s.y); near(back.X, X, 1e-6); near(back.Z, Z, 1e-6); }
  assert.ok(nearness(-1e9) < 2, "nothing grows without end in front of the lens");
});

test("screen and world agree both ways, also with a turned camera, in both formats", () => {
  for (const [W, H] of [[1920, 1080], [1080, 1920]]) for (const rot of [0, 0.12]) {
    const cam = { x: 1100, y: 640, scale: 1.7, rot };
    const [u, v] = toScreen(cam, W, H, 1210, 700), [x, y] = fromScreen(cam, W, H, u, v);
    near(x, 1210, 1e-9); near(y, 700, 1e-9);
    assert.deepEqual(toScreen(cam, W, H, cam.x, cam.y), [W / 2, H / 2]);
  }
});

test("near layers travel further than far ones; a flat zoom is the default", () => {
  const cam = { x: 1300, y: 600, scale: 2, rot: 0 }, at = (d) => layerAt(cam, d, 2, 0.4);
  const depths = [0.1, 0.35, 0.6, 0.85, 1, 1.18, 1.32], shown = depths.map((d) => cam.x - at(d).x);
  for (let i = 1; i < shown.length; i++) assert.ok(shown[i] > shown[i - 1], "each nearer plane has moved further");
  assert.deepEqual([at(1).x, at(1).y, at(1).k], [0, 0, 1], "the stage itself never moves on its own");
  assert.ok(at(0.1).k < at(0.6).k && at(0.6).k < 1 && at(1.32).k > 1, "moving in enlarges what is near");
  assert.equal(layerAt(cam, 0.6, 2, 0).k, 1);
  assert.ok(floorSlip({ x: 1300 }) < 0 && floorSlip({ x: 600 }) > 0, "the floor slips against the camera");
});

test("a layer never shakes when the camera creeps", () => {
  let last;
  for (let i = 0; i < 60; i++) {
    const x = 960 + i * 0.4, step = layerAt({ x, y: 540 }, 0.35, 1.3, 0.4).x;
    if (last !== undefined) near(step - last, 0.26, 1e-9, "every step the same, no rounding");
    last = step;
  }
});

test("matrices undo each other, and a new parent leaves a thing where it was", () => {
  const world = place(420, 310, 0.7, 0.8), hand = place(90, -40, -0.4, 1.3), local = reparent(hand, world), back = multiply(hand, local);
  back.forEach((v, i) => near(v, world[i], 1e-9));
  const { x, y, rot, k } = parts(back);
  near(x, 420, 1e-9); near(y, 310, 1e-9); near(rot, 0.7, 1e-9); near(k, 0.8, 1e-9);
  apply(multiply(invert(hand), hand), [5, 6]).forEach((v, i) => near(v, [5, 6][i], 1e-9));
  assert.throws(() => invert([0, 0, 0, 0, 1, 1]), /cannot be undone/);
});

test("render settings: 2D is nothing at all, unknown names and newer versions are refused", () => {
  assert.equal(resolveRender(undefined), undefined);
  assert.equal(resolveRender("2d", { quality: "high" }), undefined);
  assert.equal(resolveRender({ mode: "2.5d" }, { mode: "2d" }), undefined, "the command line wins");
  const deep = resolveRender({ mode: "2.5d", quality: "high", rim: 0 });
  assert.equal(deep.rim, 0); assert.equal(deep.mask, QUALITY.high.mask);
  for (const q of Object.keys(QUALITY)) for (const f of FEATURES) assert.ok(QUALITY[q][f] !== undefined, `${q} ${f}`);
  for (const bad of [{ mode: "3d" }, { mode: "2.5d", quality: "ultra" }, { mode: "2.5d", bloom: 1 }, { version: 99 }]) assert.throws(() => resolveRender(bad));
});

test("shadows lie on the ground, away from the light, and stay there when the body leaves it", () => {
  const sun = { dx: 1, length: 0.5 }, G = 880, m = castMatrix(sun, G);
  assert.deepEqual(apply(m, [500, G]), [500, G], "a foot meets its own shadow");
  const head = apply(m, [500, G - 400]);
  assert.ok(head[0] > 500 + 150 && head[1] > G, "to the right and toward the viewer");
  assert.ok(apply(castMatrix({ dx: -1, length: 0.5 }, G), [500, G - 400])[0] < 500);
  // Lifted 300 px, the shadow of the feet is still on the ground plane, just further off.
  assert.ok(apply(m, [500, G - 300])[1] >= G);
  assert.ok(castAlpha(0) > castAlpha(400) && castAlpha(5000) > 0);
  const [on, low, high] = [0, 40, 160].map(contactShade);
  assert.ok(on.alpha === 1 && low.alpha < on.alpha && low.k > on.k && high.alpha === 0);
});

test("equal rows keep their order; flicker and hidden faces are measured", () => {
  const list = [{ id: "a", z: 5 }, { id: "b", z: 3 }, { id: "c", z: 5 }];
  assert.deepEqual(byDepth(list).map((o) => o.id), ["b", "a", "c"]);
  const pair = (z) => (t) => [{ id: "a", z: 0, overlaps: () => true }, { id: "b", z: z(t), overlaps: () => true }];
  assert.equal(orderFlicker(pair((t) => t - 1), 2, FPS).length, 0, "one passes the other once");
  assert.ok(orderFlicker(pair((t) => Math.sin(t * 40)), 2, FPS).length > 5);
  const face = { x: 0, y: 0, rx: 50, ry: 50 };
  assert.equal(hidden(face, []), 0);
  assert.equal(hidden(face, [{ x: 0, y: 0, rx: 90, ry: 90 }]), 1);
  const half = hidden(face, [{ x: 100, y: 0, rx: 100, ry: 200 }]);
  assert.ok(half > 0.3 && half < 0.7);
  assert.equal(inside(face, { left: -100, top: -100, right: 0, bottom: 100 }), 0.5);
});

test("solid things meet only in the same row, and nothing fast slips through", () => {
  const a = placed(boxHull([100, 40]), { x: 0, y: 0 }), at = (x, rot = 0) => placed(boxHull([100, 40]), { x, y: 0, rot });
  assert.equal(overlap(a, at(101)), 0);
  near(overlap(a, at(90)), 10, 1e-9);
  assert.ok(overlap(a, at(104, 0.6)) > 0 || overlap(a, at(80, 0.6)) > 0);
  near(circles({ x: 0, y: 0, r: 10 }, { x: 15, y: 0, r: 10 }), 5);
  assert.ok(meets({ row: 880 }, { row: 885 }) && !meets({ row: 880 }, { row: 940 }) && !meets({ row: 1, group: "x" }, { row: 1, group: "y" }));
  // 9000 px/s crosses a 10 px post between two frames.
  const post = placed(boxHull([10, 200]), { x: 450, y: 100 }), hit = firstTouch((t) => [placed(boxHull([20, 20]), { x: 9000 * t, y: 0 }), post], 0, 0.1);
  near(hit, 435 / 9000, 1e-4);
  assert.equal(firstTouch((t) => [at(1000 + t), a], 0, 1), null);
});

test("a thrown thing speeds up, bounces lower each time, slides and lies flat, the same every time", () => {
  const spec = { from: [0, 500, 0.4], v: [300, -200, 3], floor: 880, box: [110, 24], bounce: 0.4, friction: 700 }, a = letGo(spec), b = letGo(spec);
  assert.ok(a.impacts.length >= 2 && a.impacts[1].speed < a.impacts[0].speed);
  const [x, y, rot] = a.at(99);
  assert.ok(x > 50 && a.rest < 6);
  near(Math.abs(Math.sin(rot)), 0, 0.02, "on its broad side");
  near(y, 880, 25);
  for (const t of [2.1, 0.3, 1.2, 0.3]) assert.deepEqual(a.at(t), b.at(t));
  for (let t = 0; t < 3; t += 1 / 240) { const [, now, turn] = a.at(t); assert.ok(now + Math.max(...[[-55, 0], [55, 0], [55, -24], [-55, -24]].map(([px, py]) => px * Math.sin(turn) + py * Math.cos(turn))) < 881.5, `through the floor at ${t}`); }
  const ball = letGo({ ...spec, box: [40, 40], roll: true });
  assert.ok(Math.abs(ball.at(99)[2]) > 2, "a ball rolls");
});

test("one wind: gusts travel, repeat exactly, and never blow backward for long", () => {
  assert.deepEqual(gusts(0, 20), gusts(0, 20));
  assert.ok(gusts(0, 20).length >= 4);
  for (let t = 0; t < 20; t += 0.1) { assert.ok(wind(t) > -0.1 && wind(t) < 1.7); near(wind(t, 960 + 700), wind(t - 1, 960), 1e-9); }
  assert.throws(() => weatherOf("hail"), /unknown weather/);
});

test("a camera with weight rests, catches up smoothly and stops without trembling", () => {
  const target = (t) => ({ x: 500 + 6 * Math.sin(t * 9) + (t > 1 ? Math.min(600, (t - 1) * 400) : 0), width: 200, lead: 0 });
  const cam = bakeFollow(target, 0, 5, { dead: 30, damp: 0.4 }), xs = Array.from({ length: 150 }, (_, f) => cam(f / FPS).x), v = xs.slice(1).map((x, i) => x - xs[i]);
  assert.ok(Math.max(...xs.slice(0, 28)) - Math.min(...xs.slice(0, 28)) < 3, "small movements leave it alone");
  assert.ok(Math.max(...v.slice(1).map((s, i) => Math.abs(s - v[i]))) < 3, "no jolt");
  near(xs.at(-1), 1100, 45);
  assert.deepEqual([4, 1, 2.5].map((t) => cam(t)), [4, 1, 2.5].map((t) => bakeFollow(target, 0, 5, { dead: 30, damp: 0.4 })(t)));
});

const shots = [{ t: 0, x: 1000, y: 640, zoom: 1.2, see: ["koko"], v: { x: 1000, w: 900 } }];
const walk = (extra = {}) => scene({ id: "d", duration: 6, set: house, motion: 3, shots, cast: [{ who: "koko", x: [[0, 1700], [0.5, 1700], [4.5, 1100]], depth: [[0, 900], [0.5, 900], [4.5, 0]], run: false, ...extra }] });

test("walking out of the distance: grows evenly, feet stay where they were put", () => {
  const s = walk();
  let last;
  for (let f = 0; f < 5 * FPS; f++) {
    const a = s.actor("koko", f / FPS);
    if (last) { assert.ok(a.scale >= last.scale - 1e-9 && a.scale / last.scale < 1.03, `size at ${f}`); assert.ok(a.y >= last.y - 1e-9); }
    last = a;
  }
  near(s.actor("koko", 0).k, 0.5); near(s.actor("koko", 6).k, 1);
  const feet = footContact(s, "koko", 0, 6);
  assert.ok(feet.frames > 60 && feet.slide < 0.6 && feet.float < 1.5, JSON.stringify(feet));
  // Planted feet stand on the drawn ground: between horizon and stage line, near the body's row.
  const mid = s.actor("koko", 2.5);
  for (const [i, c] of mid.contacts.entries()) if (c.planted) near(footWorld(mid, i)[1] - mid.ch.pose.feet[i][1] * mid.scale, c.y, 2);
});

test("standing still under a moving camera makes no steps; a diagonal faces its way", () => {
  const still = scene({ id: "d", duration: 3, set: house, motion: 3, shots: [{ t: 0, x: 700, y: 640, zoom: 1.2, to: { x: 1300, zoom: 1.6 }, v: { x: 900, w: 900 } }], cast: [{ who: "koko", x: 1000, depth: 400 }] });
  assert.equal(still.actor("koko", 1).plan.landings.length, 0);
  assert.ok(walk().actor("koko", 2.5).yaw < 0 && walk().actor("koko", 2.5).yaw > -1.2, "to the left and toward the viewer");
  const away = walk({ x: 1100, depth: [[0, 0], [3, 800]] });
  assert.ok(Math.cos(away.actor("koko", 1.5).yaw) < 0, "its back to the viewer while it walks away");
});

test("two bodies pass each other in depth with one change of order", () => {
  const s = scene({ id: "d", duration: 5, set: yard, motion: 3, shots, cast: [{ who: "koko", x: 1000, depth: [[0, 500], [4, 0]] }, { who: "mimi", x: 1100, depth: [[0, 0], [4, 500]] }] });
  const front = Array.from({ length: 150 }, (_, f) => s.order(f / FPS).at(-1).id);
  assert.equal(front.filter((id, i) => i && id !== front[i - 1]).length, 1);
  assert.deepEqual([front[0], front.at(-1)], ["mimi", "koko"]);
});

test("a prop taken far away grows with its bearer, stays in the hands and never jumps", () => {
  const s = scene({ id: "d", duration: 7, set: yard, motion: 3, shots, cast: [{ who: "bruno", x: [[0, 1100], [2, 1100], [5, 900]], depth: [[0, 500], [2, 500], [5, 0]], yaw: 0.5 }],
    props: { crate: { grips: [[-18, -52], [18, -52]], box: [60, 70], weight: 0.6, path: [{ t: 0, ground: [1150, 470, 0] }, { t: 1, by: "bruno" }, { t: 5.6, ground: [970, 0, 0] }] } } });
  const crate = s.props[0];
  let last;
  for (let f = 0; f < 7 * FPS; f++) {
    const t = f / FPS, now = crate.at(t);
    if (last) { assert.ok(Math.hypot(now.x - last.x, now.y - last.y) < 24, `jump at ${t}`); assert.ok(Math.abs(now.scale / last.scale - 1) < 0.05, `size at ${t}`); }
    last = now;
    if (t > 1.05 && t < 5.5) for (const g of s.actor("bruno", t).grips) assert.ok(g.miss < 6, `${g.miss} at ${t}`);
  }
  assert.ok(crate.at(0).scale < 0.7 && crate.at(7).scale === 1);
});

test("`keep` carries a thing exactly as it lay when the hand closed on it", () => {
  const s = scene({ id: "d", duration: 5, set: yard, motion: 3, shots, cast: [{ who: "bruno", x: [[0, 900], [2, 900], [4, 1200]], yaw: 0.75, acts: [[0, 5, () => ({ hands: [[-20, -150, 80], [40, -150, 80]] })]] }],
    props: { box: { grips: [[0, 0], [0, 0]], box: [30, 30], weight: 0.2, path: [{ t: 0, at: [960, 740, 0.5] }, { t: 1, by: "bruno", hands: [1], over: 0, keep: true }] } } }), p = s.props[0];
  const before = p.at(1 - 1e-6), after = p.at(1);
  near(before.x, after.x, 0.01); near(before.y, after.y, 0.01); near(before.rot, after.rot, 1e-6);
  assert.ok(p.at(4).x > before.x + 250, "and it comes along");
});

test("camera presets keep both formats apart; tuning and rotation reach the same camera", () => {
  const s = { camera: () => ({ x: 900, y: 600, zoom: 1.5, rot: 0.1 }), vertical: () => ({ x: 1200, w: 700 }), tuning: [{ from: 0, to: 9, portrait: true, dx: 40, dy: 0, zoom: 1 }] };
  assert.equal(cameraFor(s, 1, 1080, 1920).x, 1240);
  near(zoomOf(cameraFor(s, 1, 1920, 1080), 1920, 1080), 1.5);
  assert.equal(cameraFor(s, 1, 1920, 1080).rot, 0.1);
});
