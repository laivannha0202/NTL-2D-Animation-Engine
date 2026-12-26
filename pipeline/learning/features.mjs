// The circumstances of a fault, in words that also fit another film: what learning compares.

const shotOf = (scene, t) => (scene.shots ?? []).findLast((s) => s.t <= t + 1e-6) ?? {};

/** { category, severity, format, setting, camera, motion, depth, material, sound } of an issue. */
export function featuresOf(entry, found) {
  const { scene } = entry, t = found.sceneTime ?? 0, portrait = found.autoFix?.portrait ?? found.profile === "portrait", shot = shotOf(scene, t), own = portrait ? { ...shot, ...shot.v } : shot;
  const who = scene.actors?.find((a) => a.id === (found.character ?? found.prop) && t >= a.from && t < a.to) ?? scene.actors?.find((a) => t >= a.from && t < a.to), state = who && scene.actor(who.id, t);
  const prop = scene.props?.find((p) => p.id === found.prop);
  return {
    category: found.category, severity: found.severity, format: portrait ? "portrait" : "landscape",
    setting: scene.outdoor ? "outdoor" : "indoor",
    camera: own.at ? "own" : own.follow ? "follow" : own.to ? "move" : "still",
    motion: state?.support ?? "none", depth: state && state.k !== 1 ? "deep" : "flat",
    material: prop?.material ?? "none", sound: found.autoFix?.key?.split("@")[0] ?? "none",
  };
}
