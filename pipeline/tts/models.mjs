// Every model file the narration needs, at pinned revisions. Only prepare() downloads; speaking
// only checks that the files are there.
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { modelsDir, repoDir } from "./home.mjs";

export const MODELS = {
  tts: {
    repo: "pnnbao-ump/VieNeu-TTS-v3-Turbo", revision: "b5daee790bf7f94da74232259b4d8388dd2b80a7", licence: "Apache-2.0",
    files: ["LICENSE", "NOTICE", "README.md", "config.json", ...["vieneu_prefill.onnx", "vieneu_decode_step.onnx", "vieneu_acoustic_cached.onnx", "vieneu_backbone_shared.data", "vieneu_v3_heads.npz", "config.json", "tokenizer.json"].map((f) => `onnx_update/${f}`)],
  },
  codec: {
    repo: "OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX", revision: "ceff0d0749bfb3fa2d61149794ec6feef0d1e1ae", licence: "Apache-2.0",
    files: ["README.md", "codec_browser_onnx_meta.json", "moss_audio_tokenizer_decode_full.onnx", "moss_audio_tokenizer_decode_shared.data", "moss_audio_tokenizer_decode_step.onnx", "moss_audio_tokenizer_encode.onnx", "moss_audio_tokenizer_encode.data"],
  },
  asr: {
    repo: "deepdml/faster-whisper-large-v3-turbo-ct2", revision: "4df90f75321148c3a29a9e2351b7ddf8f5b115a8", licence: "MIT (chuyển đổi CTranslate2 của openai/whisper-large-v3-turbo, MIT)",
    files: ["README.md", "config.json", "model.bin", "preprocessor_config.json", "tokenizer.json", "vocabulary.json"],
  },
};

export const manifestFile = () => join(modelsDir(), "manifest.json");
export const snapshotDir = (name) => join(repoDir(MODELS[name].repo), "snapshots", MODELS[name].revision);

export function sha256File(file) {
  return new Promise((ok, fail) => {
    const hash = createHash("sha256");
    createReadStream(file).on("error", fail).on("data", (d) => hash.update(d)).on("end", () => ok(hash.digest("hex")));
  });
}

export const missingError = (what) => Object.assign(new Error(`Chưa có ${what}. Chạy một lần khi có mạng: npm run v4:tts:prepare`), { code: "MODEL_MISSING" });

/**
 * Throw when a model of `names` is not completely installed. Sizes are compared with what prepare
 * recorded; `deep` also re-hashes every file.
 */
export async function checkModels(names, { deep = false } = {}) {
  if (!existsSync(manifestFile())) throw missingError(`model TTS trong ${modelsDir()}`);
  const manifest = JSON.parse(readFileSync(manifestFile(), "utf8"));
  const out = {};
  for (const name of names) {
    const entry = manifest[name];
    if (entry?.revision !== MODELS[name].revision) throw missingError(`model "${name}" đúng phiên bản ${MODELS[name].revision.slice(0, 8)}`);
    for (const path of MODELS[name].files) {
      const file = join(snapshotDir(name), path);
      const expected = entry.files[path];
      if (!expected || !existsSync(file) || statSync(file).size !== expected.size) throw missingError(`tệp ${path} của model "${name}"`);
      if (deep && (await sha256File(file)) !== expected.sha256) throw Object.assign(new Error(`Tệp model hỏng: ${file}. Xóa nó rồi chạy lại lệnh chuẩn bị TTS.`), { code: "MODEL_DAMAGED" });
    }
    out[name] = entry;
  }
  return out;
}
