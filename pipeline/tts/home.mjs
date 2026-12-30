// Where the heavy things live: models and Python environments stay in the user's tool home,
// never in the repository, so both operating systems of a dual-boot machine keep their own.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function toolHome(env = process.env, platform = process.platform) {
  if (env.NTL_STUDIO_HOME) return env.NTL_STUDIO_HOME;
  if (platform === "win32") return join(env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "ntl-studio");
  return join(env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "ntl-studio");
}

export const modelsDir = (env = process.env) => join(toolHome(env), "models");
/** Hugging Face cache layout inside the models folder; refs/main is pinned by prepare. */
export const hubDir = (env = process.env) => join(modelsDir(env), "hub");
export const repoDir = (repo, env) => join(hubDir(env), `models--${repo.replaceAll("/", "--")}`);
export const pythonOf = (venv, platform = process.platform) =>
  join(toolHome(), venv, ...(platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]));
export const hasPython = (venv) => existsSync(pythonOf(venv));

/** Environment of a worker. Offline is the normal state: a missing file must fail, not download. */
export const workerEnv = (offline) => ({
  ...process.env,
  HF_HUB_CACHE: hubDir(),
  HF_HUB_DISABLE_TELEMETRY: "1",
  PYTHONIOENCODING: "utf-8",
  PYTHONUTF8: "1",
  ...(offline ? { HF_HUB_OFFLINE: "1", TRANSFORMERS_OFFLINE: "1", HF_DATASETS_OFFLINE: "1", NTL_OFFLINE: "1" } : { HF_HUB_OFFLINE: "0", NTL_OFFLINE: "0" }),
});
