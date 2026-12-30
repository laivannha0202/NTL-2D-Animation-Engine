// Production profiles: what kind of film, in which voice, look and formats. Each is read from its
// own file, whole, and frozen: nothing of one can leak into another.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./env.mjs";
import { CONTRACTS } from "./contracts.mjs";
import { resolveRender } from "../src/engine/modes.js";

const FOLDER = join(ROOT, "config", "profiles");
export const AUDIO_MODES = ["voice", "voice+sfx", "voice+sfx+music"];
const freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === "object") freeze(v); return Object.freeze(o); };
export const profileIds = () => readdirSync(FOLDER).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();

export function readProfile(id) {
  if (!profileIds().includes(id)) throw new Error(`không có profile "${id}" (${profileIds().join(", ")})`);
  const p = JSON.parse(readFileSync(join(FOLDER, `${id}.json`), "utf8")), bad = (why) => { throw new Error(`profile ${id}: ${why}`); };
  if (p.id !== id) bad("id khác tên file");
  if (!CONTRACTS[p.contract]) bad(`hợp đồng khổ hình "${p.contract}" không có`);
  resolveRender(p.render);
  if (p.speech.narration !== Boolean(p.narratorId)) bad("có lời thuyết minh thì cần đúng một narratorId, không có thì để trống");
  if (p.speech.narration && !AUDIO_MODES.includes(p.audio?.mode)) bad(`chế độ âm thanh phải là một trong ${AUDIO_MODES.join(", ")}`);
  return freeze(p);
}
