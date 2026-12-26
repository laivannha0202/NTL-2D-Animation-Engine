// How a picture is made, apart from what happens in it. "2d" draws films exactly as they were
// approved; "2.5d" adds depth: dolly parallax, a floor that recedes, shadows cast on the ground,
// shade where things touch, focus, haze and one wind. Positions, timing and sound events never
// depend on the mode, so both show the same performance.
export const RENDER_VERSION = 1;
export const MODES = ["2d", "2.5d"];

// buffer: size of the soft-focus buffer, mask: size of silhouettes, both as a share of the output.
const BASE = {
  parallax: 0.4, // share of a true dolly when the camera zooms (0: flat)
  ground: 1, // how much the floor recedes under a moving camera
  shadows: true, // silhouettes cast on the floor
  contact: true, // shade under feet and props
  occlusion: true, // shade under furniture and in corners
  light: true, // window light, beams and bounce
  rim: 0, // light on the edge toward the sun
  focus: 1, // depth of field
  haze: true, // far things fade into the air
  air: 1, // wind in plants, cloth and hair
  particles: 1, // leaves, pollen, butterflies
  reflections: true, // wet or polished floors
  mask: 0.25, buffer: 0.5,
};
export const QUALITY = {
  preview: { ...BASE, focus: 0, rim: 0, particles: 0.4, reflections: false, mask: 0.2 },
  balanced: { ...BASE, rim: 0.55 },
  high: { ...BASE, rim: 0.65, particles: 1.4, mask: 0.4, buffer: 0.7 },
};
export const FEATURES = Object.keys(BASE);

/**
 * Settings for one render, or undefined for "2d". `spec`: a mode name, or { mode, quality,
 * version, ...features } as in episode.json `render`.
 */
export function resolveRender(spec, override = {}) {
  const asked = { ...(typeof spec === "string" ? { mode: spec } : spec), ...Object.fromEntries(Object.entries(override).filter(([, v]) => v !== undefined)) };
  const { mode = "2d", quality = "balanced", version = RENDER_VERSION, ...features } = asked;
  if (!MODES.includes(mode)) throw new Error(`unknown render mode "${mode}" (${MODES.join(", ")})`);
  if (!QUALITY[quality]) throw new Error(`unknown quality "${quality}" (${Object.keys(QUALITY).join(", ")})`);
  if (version > RENDER_VERSION) throw new Error(`render settings are version ${version}; this engine reads up to ${RENDER_VERSION}`);
  const unknown = Object.keys(features).filter((k) => !FEATURES.includes(k) && k !== "debug");
  if (unknown.length) throw new Error(`unknown render feature "${unknown}" (${FEATURES.join(", ")})`);
  return mode === "2d" ? undefined : { version: RENDER_VERSION, mode, quality, ...QUALITY[quality], ...features };
}
