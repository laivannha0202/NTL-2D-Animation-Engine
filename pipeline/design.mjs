// Renders the approval board and one model sheet per character to renders/design/.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config } from "./env.mjs";
import { openRenderer } from "./chrome.mjs";
import { CAST } from "../src/assets/characters/cast.js";

export async function design(only) {
  const file = join(ROOT, "src", "design", "sheets.js");
  const ids = ["lineup", ...CAST.map((c) => c.id), "checks", "sets", "props"];
  if (only && !ids.includes(only)) throw new Error(`unknown sheet ${only}; use one of ${ids.join(", ")}`);
  const dir = join(ROOT, "renders", "design");
  mkdirSync(dir, { recursive: true });
  const renderer = await openRenderer();
  try {
    for (const id of only ? [only] : ids) {
      // Characters with extra states get one more row.
      const height = id === "checks" ? 2245 : id === "sets" ? 2050 : CAST.find((c) => c.id === id)?.states ? 2200 : 1800;
      await renderer.load(file, 2400, height, config.fps);
      await renderer.evaluate(`globalThis.DESIGN_SHEET = ${JSON.stringify(id)}; globalThis.DESIGN_HEIGHT = ${height}`);
      const out = join(dir, `${id}.png`);
      writeFileSync(out, await renderer.frame(0));
      console.log(out);
    }
  } catch (error) {
    throw new Error(`design sheets (${pathToFileURL(file).href}): ${error.message}`);
  } finally {
    await renderer.close();
  }
}
