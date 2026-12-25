// Hands that touch the body they belong to (`motion: 3`). An act names a mark instead of a
// coordinate; after every layer has posed the body, the hands are put on the marks. An arm
// never stretches: the shoulder comes forward, then the head bows to meet the hand.
import { clamp } from "../engine/math.js";

// How far each head can come down before it leaves its body.
export const MAX_BOW = { bruno: 72, bibi: 62, mimi: 80, toro: 30, zipp: 8, koko: 62, pipo: 12 };
const HEAD_MARKS = new Set(["eye", "mouth", "cheek", "temple", "crown"]);
// ZIPP's shoulders ride down the casing for any hold below the screen, so the straight arms
// pass under it instead of across its face.
const SLIDE = { zipp: 56 };
// A bow lowers the face and draws it back toward the shoulders.
const BOW = [0, 1, -0.35];

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => add(a, b, -1);
const size = (a) => Math.hypot(...a);
const unit = (a) => a.map((v) => v / (size(a) || 1));

/**
 * Where mark `name` is, in the body's rig space, for this pose and facing: it follows the
 * head's turn, tilt and bow, and TORO's retracting neck. `side` is -1 or +1 for paired marks.
 */
export function markAt(ch, name, side, pose, yaw) {
  const mark = ch.marks[name];
  if (!mark) throw new Error(`${ch.id} has no mark "${name}"`);
  let [lat, y, fwd] = [mark.at[0] * side, mark.at[1], mark.at[2]];
  if (!mark.head) return [lat, y, fwd];
  const turn = pose.headYaw ?? 0;
  [lat, fwd] = [lat * Math.cos(turn) + fwd * Math.sin(turn), fwd * Math.cos(turn) - lat * Math.sin(turn)];
  if (ch.id === "toro") y += (pose.retract ?? 0) * 52;
  // Tilt turns the head in the picture plane around the neck.
  const cos = Math.cos(yaw), sin = Math.sin(yaw), tilt = pose.tilt ?? 0;
  const [nl, ny, nf] = ch.neck;
  const neckX = nl * cos + nf * sin;
  const dx = lat * cos + fwd * sin - neckX, dy = y - ny, depth = fwd * cos - lat * sin;
  const sx = neckX + dx * Math.cos(tilt) - dy * Math.sin(tilt);
  y = ny + dx * Math.sin(tilt) + dy * Math.cos(tilt);
  return add([sx * cos - depth * sin, y, sx * sin + depth * cos], pose.nod ?? [0, 0, 0]);
}

/**
 * Put the hands where `pose.contacts` ask, each by its own weight `w`. A contact is
 *   { i, w, mark, side, off: [outward, y, forward] }   touch a mark of the body
 *   { i, w, reach: [outward, y, forward] }             arm straight out in that direction
 *   { i, w, dir: [lateral, y, forward], thrust }       the same, not mirrored per side; `thrust`
 *                                                      pushes the shoulder after it (arm lengths)
 * plus `open` (0..1, from the mark toward `reach`), `over` (bow so the crown is under the hand).
 */
export function applyContacts(pose, ch, { shoulder: [lat, sy], length }, yaw, arc) {
  const reachMax = length * 0.996;
  const cap = MAX_BOW[ch.id];
  pose.shoulder ??= [[0, 0, 0], [0, 0, 0]];
  const given = pose.shoulder.map((s) => [...s]);
  const nod = pose.nod ?? [0, 0, 0];
  const straight = (c, root, side) => {
    const d = c.dir ?? [c.reach[0] * side, c.reach[1], c.reach[2]];
    return add(root, unit(d), reachMax);
  };
  const onMark = (c, side, posed) => {
    const off = c.off ?? [0, 0, 0];
    return add(markAt(ch, c.mark, c.side ?? side, posed, yaw), [off[0] * (c.side ?? side), off[1], off[2]]);
  };
  // First what each contact needs from the shoulder and the head at full weight.
  const plans = pose.contacts.map((c) => {
    const side = c.i ? 1 : -1;
    const slide = c.mark && c.mark !== "eye" && c.mark !== "temple" && c.mark !== "cheek" ? SLIDE[ch.id] ?? 0 : 0;
    const base = add(add([side * lat, sy, 0], given[c.i]), [0, slide, 0]);
    let shift = add([0, -(c.shrug ?? 0) * length, 0], c.thrust ? unit(c.dir) : [0, 0, 0], (c.thrust ?? 0) * length), bow = 0;
    if (c.mark) {
      const target = onMark(c, side, { ...pose, nod });
      const gap = sub(target, base), over = size(gap) - reachMax;
      if (over > 0) {
        const move = add([0, 0, 0], unit(gap), over);
        shift = [clamp(move[0], -lat * 0.5, lat * 0.5), clamp(move[1], -length * 0.35, length * 0.35), clamp(move[2], -length * 0.2, length * 0.5)];
      }
      if (HEAD_MARKS.has(c.mark)) {
        const root = add(base, shift);
        let best = Infinity;
        for (let b = 0; b <= cap; b += 1) {
          const d = size(sub(add(target, BOW, b), root));
          if (d < best) [best, bow] = [d, b];
          if (d <= reachMax) break;
        }
      }
    } else if (c.over) {
      const hand = straight(c, add(base, shift), side);
      bow = clamp(hand[1] - markAt(ch, "crown", 1, { ...pose, nod }, yaw)[1] + 8, 0, cap);
    }
    return { c, side, shift: add(shift, [0, slide, 0]), bow };
  });
  const most = (over) => plans.reduce((m, p) => (Boolean(p.c.over) === over ? Math.max(m, p.bow * p.c.w) : m), 0);
  const bent = add(add(nod, BOW, most(false)), [0, most(true), 0]);
  if (bent.some((v) => v !== 0)) pose.nod = bent;
  for (const { c, shift } of plans) pose.shoulder[c.i] = add(pose.shoulder[c.i], shift, c.w);
  pose.hands = pose.hands.map((h) => [...h]);
  for (const { c, side } of plans) {
    const root = add([side * lat, sy, 0], pose.shoulder[c.i]);
    let target = c.mark ? onMark(c, side, pose) : straight(c, root, side);
    if (c.mark && c.open) target = target.map((v, j) => v + (straight(c, root, side)[j] - v) * c.open);
    pose.hands[c.i] = arc(root, pose.hands[c.i], target, c.w);
  }
}
