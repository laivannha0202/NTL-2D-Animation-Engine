// Configuration and tool discovery.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { register, sweep } from "./files.mjs";
import { spawn, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const config = JSON.parse(readFileSync(join(ROOT, "config", "render.json"), "utf8"));

const exe = (n) => (process.platform === "win32" ? `${n}.exe` : n);

function findFfTool(name) {
  if (config.ffmpeg !== "auto") return join(dirname(config.ffmpeg), exe(name));
  const dirs = (process.env.PATH ?? "").split(process.platform === "win32" ? ";" : ":").filter(Boolean);
  const tools = join(process.env.LOCALAPPDATA ?? "", "VideoTools");
  if (existsSync(tools)) for (const d of readdirSync(tools)) dirs.push(join(tools, d, "bin"));
  const hit = dirs.map((d) => join(d, exe(name))).find(existsSync);
  if (!hit) throw new Error(`${name} not found; set "ffmpeg" in config/render.json`);
  return hit;
}

// Where Chrome may be on each system, most likely first.
export function chromeCandidates(platform = process.platform, env = process.env) {
  if (platform === "win32") return [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean).map((d) => join(d, "Google", "Chrome", "Application", "chrome.exe"));
  if (platform === "darwin") return ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"];
  const names = ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser", "chrome", "brave-browser", "brave"];
  const dirs = [...(env.PATH ?? "").split(":").filter(Boolean), "/usr/bin", "/usr/local/bin", "/opt/google/chrome", "/snap/bin", "/opt/brave.com/brave"];
  return names.flatMap((name) => dirs.map((d) => `${d}/${name}`));
}

function findChrome() {
  if (config.chrome !== "auto") return config.chrome;
  const hit = chromeCandidates().find(existsSync);
  if (!hit) throw new Error('Chrome not found; set "chrome" in config/render.json');
  return hit;
}

const isAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === "EPERM"; } };
export { isAlive };
/** A folder under cache/<kind>/ that only this run uses; what dead runs left there is removed. */
export function workFolder(kind, name) {
  const base = join(ROOT, "cache", kind);
  mkdirSync(base, { recursive: true });
  sweep(base, (d) => /\.(r[0-9a-f]{12}|\d+)\.[^.]+$/.test(d));
  return mkdtempSync(join(base, `${name}.${register()}.`));
}

let cached;
export const tools = () => (cached ??= { ffmpeg: findFfTool("ffmpeg"), ffprobe: findFfTool("ffprobe"), chrome: findChrome() });

// Every running helper process and temporary folder. Whatever ends this process (a finished
// job, an error, Ctrl+C), none of them outlives it.
const running = new Set(), scratch = new Set();
export const liveChildren = () => running.size;
export const track = (folder) => { scratch.add(folder); return () => scratch.delete(folder); };
process.on("exit", () => {
  for (const child of running) child.kill("SIGKILL");
  for (const folder of scratch) try { rmSync(folder, { recursive: true, force: true }); } catch { /* still held by a dying browser */ }
});
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]]) process.on(signal, () => process.exit(code));

// Keep the desktop responsive while rendering. Children inherit this priority on Windows.
export function lowPriority(child) {
  running.add(child);
  child.once("close", () => running.delete(child));
  child.once("error", () => { if (child.pid === undefined) running.delete(child); });
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* process already exited */ }
  return child;
}

export function run(cmd, args, options = {}) {
  return new Promise((ok, fail) => {
    const child = lowPriority(spawn(cmd, args, { windowsHide: true, ...options }));
    let out = "", err = "";
    child.stdout?.on("data", (d) => (out += d));
    child.stderr?.on("data", (d) => (err += d));
    child.on("error", fail);
    child.on("close", (code) => (code === 0 ? ok({ out, err }) : fail(new Error(`${cmd} exited ${code}: ${err.slice(-1500)}`))));
  });
}

// Hardware first, software last: the order in which encoders are tried.
export const ENCODERS = ["h264_qsv", "h264_nvenc", "libx264"];

export function encoderArgs(encoder, fps, { fast = false } = {}) {
  const q = config.quality[encoder];
  if (!ENCODERS.includes(encoder)) throw new Error(`unknown encoder "${encoder}" (${ENCODERS.join(", ")})`);
  const color = ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"];
  const pix = encoder === "h264_qsv" ? "nv12" : "yuv420p";
  const codec = {
    // Intel's free Linux driver has only the low-power encoder, and that one only constant quantisers.
    h264_qsv: process.platform === "linux" ? ["-c:v", "h264_qsv", "-low_power", "1", "-preset", fast ? "veryfast" : "medium", "-q:v", String(q)] : ["-c:v", "h264_qsv", "-preset", fast ? "veryfast" : "medium", "-global_quality", String(q)],
    h264_nvenc: ["-c:v", "h264_nvenc", "-preset", fast ? "p2" : "p5", "-rc", "vbr", "-cq", String(q), "-b:v", "0"],
    libx264: ["-c:v", "libx264", "-preset", fast ? "veryfast" : "medium", "-crf", String(q)],
  }[encoder];
  // The JPEG feed is tagged full-range BT.601, and frame tags override the output options:
  // convert the matrix and range, then label the frames themselves. Canvas pixels are sRGB,
  // which shares BT.709 primaries; they are labelled bt709 transfer, the usual web delivery.
  const vf = `scale=out_color_matrix=bt709:out_range=tv,format=${pix},setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709`;
  return ["-vf", vf, ...codec, "-g", String(fps * 2), ...color];
}

// Being listed by FFmpeg proves nothing: encode a few frames and say why it failed.
const probes = new Map();
export function encoderStatus(encoder) {
  if (!probes.has(encoder)) {
    const r = spawnSync(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=s=640x360:d=0.2", ...encoderArgs(encoder, 30), "-f", "null", "-"], { windowsHide: true, encoding: "utf8", timeout: 30000 });
    probes.set(encoder, { ok: r.status === 0, reason: r.status === 0 ? "" : (r.stderr || r.error?.message || "no output").trim().split("\n").slice(0, 3).map((l) => l.replace(/^\[[^\]]*\]\s*/, "")).join("; ").slice(0, 300) });
  }
  return probes.get(encoder);
}
export const encoderWorks = (encoder) => encoderStatus(encoder).ok;

export function pickEncoder(requested = config.encoder) {
  if (requested !== "auto") return requested;
  return ENCODERS.find(encoderWorks) ?? "libx264";
}
