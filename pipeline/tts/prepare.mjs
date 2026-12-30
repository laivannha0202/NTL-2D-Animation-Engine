// The one step that uses the network: Python environments and models into the tool home.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeJson } from "../learning/history.mjs";
import { hasPython, modelsDir, pythonOf, repoDir, toolHome, workerEnv } from "./home.mjs";
import { manifestFile, MODELS, sha256File, snapshotDir } from "./models.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REQUIREMENTS = { "tts-venv": join(HERE, "requirements.txt"), "asr-venv": join(HERE, "..", "alignment", "requirements.txt") };

function sh(cmd, args, options = {}) {
  const out = spawnSync(cmd, args, { stdio: "inherit", windowsHide: true, ...options });
  if (out.status !== 0) throw new Error(`Lệnh thất bại (${out.error?.message ?? out.status}): ${cmd} ${args.join(" ")}`);
}

function ensureVenv(name, log) {
  const uv = [join(toolHome(), process.platform === "win32" ? "uv.exe" : "uv"), "uv"].find((c) => spawnSync(c, ["--version"], { windowsHide: true }).status === 0);
  if (!uv) throw new Error(`Cần uv để tạo môi trường Python: đặt uv vào ${toolHome()} hoặc cài uv vào PATH.`);
  if (!hasPython(name)) {
    log(`Tạo môi trường Python ${name}…`);
    sh(uv, ["venv", join(toolHome(), name), "--python", "3.12"]);
  }
  sh(uv, ["pip", "install", "--python", pythonOf(name), "-r", REQUIREMENTS[name]]);
}

// Files come from one revision; refs/main is then set to it, because the libraries ask for "main".
const DOWNLOAD = "import sys\nfrom huggingface_hub import hf_hub_download\nrepo, rev = sys.argv[1:3]\nfor path in sys.argv[3:]:\n    hf_hub_download(repo, path, revision=rev)\n";

export async function prepare({ asr = true, venvs = true, log = console.log } = {}) {
  mkdirSync(modelsDir(), { recursive: true });
  if (venvs) for (const name of asr ? ["tts-venv", "asr-venv"] : ["tts-venv"]) ensureVenv(name, log);
  const manifest = existsSync(manifestFile()) ? JSON.parse(readFileSync(manifestFile(), "utf8")) : {};
  const pinned = JSON.parse(readFileSync(join(HERE, "..", "..", "config", "voices", "narrator-vi-v1.json"), "utf8"));
  for (const name of asr ? ["tts", "codec", "asr"] : ["tts", "codec"]) {
    const { repo, revision, files, licence } = MODELS[name];
    log(`Tải ${name}: ${repo}@${revision.slice(0, 8)} (${licence})`);
    sh(pythonOf("tts-venv"), ["-c", DOWNLOAD, repo, revision, ...files], { env: workerEnv(false) });
    mkdirSync(join(repoDir(repo), "refs"), { recursive: true });
    writeFileSync(join(repoDir(repo), "refs", "main"), revision);
    const recorded = {};
    for (const path of files) {
      const file = join(snapshotDir(name), path);
      const sha256 = await sha256File(file);
      const want = pinned.checksums?.[`${name}/${path}`];
      if (want && want !== sha256) throw new Error(`Sai checksum ${name}/${path}: ${sha256}, hồ sơ giọng ghi ${want}.`);
      recorded[path] = { sha256, size: statSync(file).size };
    }
    manifest[name] = { repo, revision, licence, files: recorded };
    writeJson(manifestFile(), manifest);
  }
  log(`Xong. Model ở ${modelsDir()}`);
  return { dir: modelsDir(), manifest };
}
