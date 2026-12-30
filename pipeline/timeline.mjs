// The one clock of a narrated film, made from the clips as they were really spoken. Every moment
// is a whole number of 48 kHz samples from the start of the film; frames are derived from those,
// never added up, so a long film cannot drift.
export const RATE = 48000;

/**
 * `lines`: narration lines, `clips`: [{ lineId, samples }], `words`: Map lineId → aligned words of
 * the clip, `shots`: [{ shotId, lineIds, animation?, audioEvents? }] in order. Pauses in seconds.
 */
export function buildTimeline({ lines, clips, words = new Map(), shots, fps = 30, pacing = {} }) {
  const { leadIn = 0.5, tail = 0.9, pictureLead = 0.15, chapterPause = 0.4 } = pacing, FRAME = RATE / fps, whole = (s) => Math.round(s * RATE);
  if (!Number.isInteger(FRAME)) throw new Error(`${fps} fps không chia hết ${RATE} mẫu mỗi giây`);
  const length = new Map(clips.map((c) => [c.lineId, c.samples])), shotOf = new Map(shots.flatMap((s) => s.lineIds.map((id) => [id, s])));
  const order = shots.flatMap((s) => s.lineIds);
  if (order.length !== lines.length || order.some((id, i) => id !== lines[i].lineId)) throw new Error("storyboard không theo đúng thứ tự các câu");
  let at = whole(leadIn), last = null, firstOfShot = 0;
  const placed = [];
  lines.forEach((line, i) => {
    const samples = length.get(line.lineId), shot = shotOf.get(line.lineId);
    if (!(samples > 0)) throw new Error(`câu ${line.lineId} chưa có âm thanh`);
    const opens = shot.lineIds[0] === line.lineId;
    if (last) {
      at = last.end + whole(Math.max(last.pauseAfter, line.pauseBefore ?? 0) + (line.chapterId !== last.chapterId ? chapterPause : 0));
      // A picture that needs longer to be read than the words about it take holds the next one back.
      if (opens) at = Math.max(at, firstOfShot + whole(last.shot.animation?.minHold ?? 0));
    }
    if (opens) firstOfShot = at;
    last = { end: at + samples, pauseAfter: line.pauseAfter ?? 0, chapterId: line.chapterId, shot };
    placed.push({ lineId: line.lineId, chapterId: line.chapterId, start: at, end: last.end, words: (words.get(line.lineId) ?? []).map((w) => ({ text: w.text, from: w.from, to: w.to, start: at + Math.min(w.start, samples), end: at + Math.min(w.end, samples), matched: w.matched ?? false })) });
  });
  const byLine = new Map(placed.map((l) => [l.lineId, l]));
  const starts = shots.map((shot, i) => {
    if (!i) return 0;
    const first = byLine.get(shot.lineIds[0]), jump = shot.audioEvents?.find((e) => e.type === "j-cut");
    // The picture is there a moment before the words, or, in a J-cut, a moment after them.
    return Math.floor((first.start + whole(jump ? jump.offset : -pictureLead)) / FRAME);
  });
  const frames = Math.ceil(Math.max(last.end + whole(tail), firstOfShot + whole(last.shot.animation?.minHold ?? 0)) / FRAME);
  return {
    rate: RATE, fps, samples: frames * FRAME, frames, lines: placed,
    shots: shots.map((shot, i) => { const to = starts[i + 1] ?? frames; return { shotId: shot.shotId, start: starts[i] * FRAME, end: to * FRAME, startFrame: starts[i], frames: to - starts[i], lineIds: shot.lineIds }; }),
  };
}

/** Corrections by hand: [{ lineId, word?, shift }] in seconds; a word moves alone, a line with its words. */
export function applyCorrections(words, corrections = []) {
  const out = new Map([...words].map(([id, list]) => [id, list.map((w) => ({ ...w }))]));
  for (const { lineId, word, shift } of corrections) {
    const list = out.get(lineId), by = Math.round(shift * RATE);
    if (!list) throw new Error(`sửa mốc: không có câu ${lineId}`);
    const chosen = word === undefined ? list : list.filter((w) => w.text === word);
    if (!chosen.length) throw new Error(`sửa mốc: câu ${lineId} không có từ "${word}"`);
    for (const w of chosen) { w.start = Math.max(0, w.start + by); w.end = Math.max(w.start, w.end + by); w.corrected = true; }
  }
  return out;
}
