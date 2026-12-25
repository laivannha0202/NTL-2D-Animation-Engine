// The clock of one gag. Give how long each part lasts and get the moments back, so picture,
// camera and sound all read the same numbers. A pause is part of the joke: `hold` is time in
// which nobody moves, `react` how long the slowest mind in the scene needs.
import { REACTION } from "./motion2.js";

/**
 * beats(t0, { setup, anticipate, action, hold, react, take, recover, punch, who })
 *   → { setup, anticipate, action, impact, hold, react, take, recover, punch, end }
 * With `who`, that character's own reaction time is added before the reaction.
 */
export function beats(t0, { setup = 0.8, anticipate = 0.35, action = 0.4, hold = 0.45, react = 0.5, take = 0, recover = 0.6, punch = 0.8, who } = {}) {
  const at = { setup: t0 };
  let t = t0;
  const mark = (name, seconds) => { at[name] = Math.round(t * 1000) / 1000; t += seconds; };
  mark("setup", setup); mark("anticipate", anticipate); mark("action", action); mark("impact", 0);
  mark("hold", hold + (who ? REACTION[who] : 0)); mark("react", react); mark("take", take); mark("recover", recover); mark("punch", punch);
  at.end = Math.round(t * 1000) / 1000;
  return at;
}
