// 48 kHz mono s16 WAV, the only audio format of the narration.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

export function readWav(file) {
  const data = readFileSync(file);
  if (data.length < 44 || data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WAVE") throw new Error(`Không phải tệp WAV: ${file}`);
  let format, samples;
  for (let at = 12; at + 8 <= data.length; ) {
    const id = data.toString("ascii", at, at + 4), size = data.readUInt32LE(at + 4), body = at + 8;
    if (id === "fmt ") format = { code: data.readUInt16LE(body), channels: data.readUInt16LE(body + 2), rate: data.readUInt32LE(body + 4), bits: data.readUInt16LE(body + 14) };
    if (id === "data") {
      if (body + size > data.length) throw new Error(`WAV bị cắt cụt: ${file}`);
      samples = new Int16Array(size >> 1);
      for (let i = 0; i < samples.length; i++) samples[i] = data.readInt16LE(body + i * 2);
    }
    at = body + size + (size & 1);
  }
  if (!format || !samples || format.code !== 1 || format.bits !== 16 || format.channels !== 1) throw new Error(`Cần WAV mono s16: ${file}`);
  return { rate: format.rate, samples };
}

export function writeWav(file, samples, rate = 48000) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write("RIFF", 0); data.writeUInt32LE(36 + samples.length * 2, 4); data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write("data", 36);
  data.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(samples[i], 44 + i * 2);
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}

/** RMS of windows `window` samples wide every `hop` samples, centred on each hop position. */
export function envelope(samples, hop, window) {
  const sum = new Float64Array(samples.length + 1);
  for (let i = 0; i < samples.length; i++) sum[i + 1] = sum[i] + (samples[i] / 32768) ** 2;
  const out = new Float64Array(Math.ceil(samples.length / hop));
  for (let k = 0; k < out.length; k++) {
    const a = Math.max(0, k * hop - (window >> 1)), b = Math.min(samples.length, k * hop + (window >> 1));
    out[k] = Math.sqrt((sum[b] - sum[a]) / Math.max(1, b - a));
  }
  return out;
}
