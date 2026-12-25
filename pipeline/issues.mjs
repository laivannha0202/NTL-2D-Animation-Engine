// One shape for every problem any check finds, so reports, history and automatic fixes can all
// read it. The id names the problem, not the run: the same fault keeps its id until it is gone.
import { createHash } from "node:crypto";

export const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
/** Problems that stop an episode from being called finished. */
export const BLOCKING = new Set(["CRITICAL", "HIGH"]);

export function issue({ episode, profile = null, scene = null, shot = null, t = null, fps = 30, start = 0, character = null, prop = null, category, severity, actual, expected, evidence = null, cause = null, fix = null, auto = null }) {
  if (!SEVERITIES.includes(severity)) throw new Error(`unknown severity ${severity}`);
  const seconds = t === null ? null : Math.round((start / fps + t) * 1000) / 1000;
  const id = createHash("sha256").update([episode, profile, scene, character, prop, category, t === null ? "" : Math.round(t * 4)].join("|")).digest("hex").slice(0, 10);
  return {
    id, episode, profile, scene, shot, frame: seconds === null ? null : Math.round(seconds * fps), timestamp: seconds, sceneTime: t, character, prop, category, severity,
    actual, expected, evidence, rootCause: cause, suggestedFix: fix, autoFix: auto, fixStatus: "open", regression: null,
  };
}

export const bySeverity = (a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || (a.timestamp ?? 0) - (b.timestamp ?? 0);
export const count = (issues) => Object.fromEntries(SEVERITIES.map((s) => [s, issues.filter((i) => i.severity === s).length]));
/** Lower is better; one blocking problem outweighs any number of small ones. */
export const weight = (issues) => issues.reduce((sum, i) => sum + { CRITICAL: 10000, HIGH: 1000, MEDIUM: 30, LOW: 1, INFO: 0 }[i.severity], 0);
export const line = (i) => `${i.severity.padEnd(8)} ${i.scene ?? "-"} ${i.timestamp === null ? "" : `${i.timestamp.toFixed(2)}s `}${[i.character, i.prop].filter(Boolean).join("/")} ${i.category}: ${i.actual} (${i.expected})`.replace(/\s+/g, " ");
