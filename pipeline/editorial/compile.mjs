// Storyboard + measured timeline → the shot data src/graphics/shot.js draws, in seconds from the
// start of each shot. Pure: the same inputs give the same shots. J/L cuts live in the audio offsets
// only; nothing here moves a picture for them.
import { readFileSync } from "node:fs";
import { nfc } from "../factcheck/numbers.mjs";
import { validate } from "../schemas/validate.mjs";

const SCHEMA = JSON.parse(readFileSync(new URL("../schemas/shot.json", import.meta.url)));
const TRANSITIONS = { continue: "match", map: "dissolve", direction: "wipe", chapter: "fade", fade: "fade", cut: "cut" };
const ms = (t) => Math.round(t * 1000) / 1000;

/** The aligned word holding the anchor, found by character position in the displayed line. */
function wordAt(line, anchor) {
  let text = "";
  for (const w of line.words) text = text.padEnd(w.from, " ").slice(0, w.from) + nfc(w.text) + text.slice(w.to);
  const lower = text.toLowerCase(), want = nfc(anchor).toLowerCase();
  let at = lower.indexOf(want), length = want.length;
  // The aligner may leave punctuation such as "%" outside a word.
  if (at < 0) { const head = want.match(/[\p{L}\p{N}]+/u)?.[0] ?? want; at = lower.indexOf(head); length = head.length; }
  return at < 0 ? null : line.words.find((w) => w.from < at + length && w.to > at) ?? null;
}

export function compileShots({ storyboard, timeline, assets = [], claims = [], style, profile = {}, watermark }) {
  const lines = new Map(timeline.lines.map((l) => [l.lineId, l]));
  const times = new Map(timeline.shots.map((s) => [s.shotId, s]));
  const byClaim = new Map(claims.map((c) => [c.claimId, c]));
  const files = new Map(assets.map((a) => [a.assetId, a]));

  return storyboard.shots.map((board) => {
    const time = times.get(board.shotId);
    if (!time) throw new Error(`timeline thiếu shot ${board.shotId}`);
    const duration = time.frames / timeline.fps;
    const seconds = (sample) => ms(Math.min(duration, Math.max(0, (sample - time.start) / timeline.rate)));
    const cueTime = (cue) => {
      const line = lines.get(cue.lineId);
      if (!line) throw new Error(`timeline thiếu câu ${cue.lineId}`);
      if (cue.word === undefined) return seconds(cue.at === "end" ? line.end : line.start);
      const word = wordAt(line, cue.word);
      if (!word) throw new Error(`câu ${cue.lineId} không có từ neo "${cue.word}"`);
      return seconds(word.start);
    };
    const photoMissing = board.layers.some((l) => l.component === "photo") && board.assetIds.some((id) => !files.get(id)?.file);
    const layers = (photoMissing ? board.fallback.layers : board.layers).map((layer) => ({
      id: layer.id,
      // Six bars or more do not fit side by side in a 9:16 frame.
      component: profile.portrait && layer.component === "barChart" && layer.props.series.length > 5 ? "hbarChart" : layer.component,
      props: layer.props,
      // The picture is there from the cut, not from the first syllable spoken over it.
      cues: layer.cues.map((c) => ({ t: c.action === "reveal" && c.at === "start" && c.lineId === board.lineIds[0] ? 0 : cueTime(c), action: c.action, target: c.target })).sort((a, b) => a.t - b.t),
    }));
    const sources = [...new Set(board.claimIds.map((id) => byClaim.get(id)?.attribution).filter(Boolean))].join("; ");
    const shot = {
      id: board.shotId, duration, type: board.type, ...(style ? { style } : {}), layers, camera: board.camera,
      transition: { in: TRANSITIONS[board.transition.type] },
      ...(sources ? { source: `Nguồn: ${sources}` } : {}), ...(watermark ? { watermark } : {}),
    };
    const errors = validate(SCHEMA, shot);
    if (errors.length) throw new Error(`${shot.id} sai schema: ${errors.slice(0, 5).map((e) => `${e.path} ${e.message}`).join("; ")}`);
    return shot;
  });
}
