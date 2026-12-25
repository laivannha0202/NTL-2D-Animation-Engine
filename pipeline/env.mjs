// Configuration and tool discovery.
import { existsSync, readFileSync, readdirSync } from "node:fs";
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

function findChrome() {
  if (config.chrome !== "auto") return config.chrome;
  const hit = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
    .filter(Boolean)
    .map((d) => join(d, "Google", "Chrome", "Application", "chrome.exe"))
    .find(existsSync);
  if (!hit) throw new Error('Chrome not found; set "chrome" in config/render.json');
  return hit;
}

let cached;
export const tools = () => (cached ??= { ffmpeg: findFfTool("ffmpeg"), ffprobe: findFfTool("ffprobe"), chrome: findChrome() });

// Keep the desktop responsive while rendering. Children inherit this priority on Windows.
export function lowPriority(child) {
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

export function encoderArgs(encoder, fps, { fast = false } = {}) {
  const q = config.quality[encoder];
  const color = ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv"];
  const pix = encoder === "h264_qsv" ? "nv12" : "yuv420p";
  const codec = encoder === "h264_qsv"
    ? ["-c:v", "h264_qsv", "-preset", fast ? "veryfast" : "medium", "-global_quality", String(q)]
    : ["-c:v", "libx264", "-preset", fast ? "veryfast" : "medium", "-crf", String(q)];
  // The JPEG feed is tagged full-range BT.601, and frame tags override the output options:
  // convert the matrix and range, then label the frames themselves. Canvas pixels are sRGB,
  // which shares BT.709 primaries; they are labelled bt709 transfer, the usual web delivery.
  const vf = `scale=out_color_matrix=bt709:out_range=tv,format=${pix},setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709`;
  return ["-vf", vf, ...codec, "-g", String(fps * 2), ...color];
}

export function encoderWorks(encoder) {
  const r = spawnSync(tools().ffmpeg, ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=s=640x360:d=0.2", ...encoderArgs(encoder, 30), "-f", "null", "-"], { windowsHide: true });
  return r.status === 0;
}

export function pickEncoder(requested = config.encoder) {
  if (requested !== "auto") return requested;
  return encoderWorks("h264_qsv") ? "h264_qsv" : "libx264";
}
