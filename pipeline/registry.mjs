// ASSET_REGISTRY.json is generated from the asset modules so it cannot drift from them.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./env.mjs";
import { SETS } from "../src/assets/environments/sets.js";
import { CAST, SERIES } from "../src/assets/characters/cast.js";
import { EXPRESSIONS } from "../src/assets/characters/toon.js";

// What the user approved (design v3). tests/characters.test.mjs compares this with
// CHARACTER_LOCK.json; only a user-approved redesign may rewrite that file.
export function buildLock() {
  return {
    design: "v3",
    expressions: EXPRESSIONS,
    characters: Object.fromEntries(buildRegistry().characters.map(({ id, height, palette, shades, parts, controls, limits }) => [
      id, { height, palette: palette.map((c) => c.hex), shades, parts, controls, limits },
    ])),
  };
}

const LICENSE = "Original: drawn by code in this repository";

export function buildRegistry() {
  return {
    generatedBy: "npm run registry",
    series: { name: SERIES, status: "provisional, trademark not cleared", formerName: "BUM & BIBI – Little Trouble" },
    artSystem: ["src/engine/rig.js", "src/assets/characters/toon.js", "src/assets/characters/cast.js", "src/assets/characters/act.js"],
    sets: { source: "src/assets/environments/sets.js", ids: SETS.map((s) => s.id), license: LICENSE },
    props: { sources: ["src/assets/props/story.js", "src/assets/props/furniture.js", "src/assets/props/outdoor.js"], license: LICENSE },
    characters: CAST.map((ch) => ({
      id: ch.id, name: ch.name, species: ch.species, role: ch.role, height: ch.height,
      status: "locked (design v3)",
      source: `src/assets/characters/${ch.id}.js`,
      sheet: `docs/reference/character-v3/${ch.id}.png`,
      palette: ch.palette.map(([hex, use]) => ({ hex, use })),
      shades: ch.shades,
      parts: ch.parts.map((part) => {
        const dynamic = typeof part.pivot === "function";
        return { name: part.name, pivot: dynamic ? part.pivot(ch.pose) : part.pivot, ...(dynamic && { followsPose: true }) };
      }),
      controls: ch.controls,
      poses: ch.poses.map((pose) => pose.label),
      limits: ch.limits,
      license: LICENSE,
    })),
    audio: [{ source: "pipeline/audio.mjs", kind: "procedural sound effects", license: LICENSE }, { source: "pipeline/sounds.mjs", kind: "procedural voices, foley, music and ambience", license: LICENSE }],
    demo: {
      note: "Engine sample episode, not part of the series",
      sources: ["episodes/ep001-qua-tao", "src/assets/characters/bu.js", "src/assets/characters/ti.js", "src/assets/characters/face.js", "src/assets/backgrounds/garden.js", "src/assets/props/apple.js"],
      license: LICENSE,
    },
  };
}

export const registryText = () => `${JSON.stringify(buildRegistry(), null, 2)}\n`;

export function writeRegistry() {
  const file = join(ROOT, "ASSET_REGISTRY.json");
  writeFileSync(file, registryText());
  return file;
}
