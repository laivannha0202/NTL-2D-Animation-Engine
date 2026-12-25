// Renders the approval board and one model sheet per character to renders/design/.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, config } from "./env.mjs";
import { openRenderer } from "./chrome.mjs";
import { CAST } from "../src/assets/characters/cast.js";

// Pose sheets: every acting beat, at three angles, in colour and as silhouettes.
export async function poses() {
  const file = join(ROOT, "src", "design", "poses.js");
  const { SIZE, STRIP_SIZE } = await import(pathToFileURL(file).href);
  const dir = join(ROOT, "renders", "poses");
  mkdirSync(dir, { recursive: true });
  const renderer = await openRenderer();
  const files = [];
  try {
    await renderer.load(file, SIZE.width, SIZE.height, config.fps);
    for (const [angle, yaw, label] of [["thang", 0, "Góc thẳng"], ["34", 0.75, "Góc 3/4"], ["nghieng", Math.PI / 2, "Góc nghiêng"]]) {
      for (const black of [false, true]) {
        const sheet = { yaw, black, title: `${label}${black ? " · tô đen" : ""}` };
        await renderer.evaluate(`globalThis.POSE_SHEET = ${JSON.stringify(sheet)}`);
        const out = join(dir, `${angle}-${black ? "den" : "mau"}.png`);
        writeFileSync(out, await renderer.frame(0));
        files.push(out);
      }
    }
    // Eight consecutive frames of the moving gestures.
    await renderer.load(file, STRIP_SIZE.width, STRIP_SIZE.height, config.fps);
    for (const [row, from, yaw] of [["angry", 25, 0], ["cheer", 40, 0], ["fear", 36, 0], ["point", 40, 0]]) {
      await renderer.evaluate(`globalThis.POSE_SHEET = ${JSON.stringify({ row, from, yaw })}`);
      const out = join(dir, `dai-${row}.png`);
      writeFileSync(out, await renderer.frame(0));
      files.push(out);
    }
  } finally {
    await renderer.close();
  }
  return files;
}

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
