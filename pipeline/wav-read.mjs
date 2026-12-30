// 16-bit PCM WAV of any number of channels → one Float32Array per channel.
import { readFileSync } from "node:fs";

export const RATE = 48000;
export function readWav(file) {
  const b = readFileSync(file);
  if (b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WAVE") throw new Error(`${file} không phải WAV`);
  let at = 12, channels = 0;
  while (at + 8 <= b.length) {
    const id = b.toString("latin1", at, at + 4), size = b.readUInt32LE(at + 4), body = at + 8;
    if (id === "fmt ") { channels = b.readUInt16LE(body + 2); if (b.readUInt16LE(body + 14) !== 16 || b.readUInt32LE(body + 4) !== RATE) throw new Error(`${file}: cần PCM 16 bit, 48 kHz`); }
    if (id === "data") {
      const n = Math.floor(Math.min(size, b.length - body) / 2 / channels), out = Array.from({ length: channels }, () => new Float32Array(n));
      for (let i = 0; i < n; i++) for (let c = 0; c < channels; c++) out[c][i] = b.readInt16LE(body + 2 * (i * channels + c)) / 32768;
      return out;
    }
    at = body + size + (size & 1);
  }
  throw new Error(`${file} không có âm thanh`);
}
