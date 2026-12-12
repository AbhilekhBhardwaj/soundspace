/** Minimal 16-bit PCM WAV encoder/validator. No dependencies. */
export function encodeWav(channels: Float32Array[], sampleRate: number): ArrayBuffer {
  if (!channels.length) throw new Error("No audio channels to encode.");
  const frames = channels[0].length;
  const nch = channels.length;
  const bytesPerSample = 2;
  const dataSize = frames * nch * bytesPerSample;
  const buf = new ArrayBuffer(44 + dataSize);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + dataSize, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * nch * bytesPerSample, true); v.setUint16(32, nch * bytesPerSample, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, dataSize, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < nch; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i] || 0));
      v.setInt16(o, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
      o += 2;
    }
  }
  return buf;
}

export interface WavInfo { valid: boolean; channels: number; sampleRate: number; bitsPerSample: number; frames: number; durationSec: number; peak: number; rms: number; error?: string }

/** Parses and sanity-checks a WAV file (used by the export UI and the tests). */
export function inspectWav(buf: ArrayBuffer): WavInfo {
  const bad = (error: string): WavInfo => ({ valid: false, channels: 0, sampleRate: 0, bitsPerSample: 0, frames: 0, durationSec: 0, peak: 0, rms: 0, error });
  if (buf.byteLength < 44) return bad("File is too small to be a WAV.");
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return bad("Missing RIFF/WAVE header.");
  if (tag(12) !== "fmt ") return bad("Missing fmt chunk.");
  const format = v.getUint16(20, true), channels = v.getUint16(22, true), sampleRate = v.getUint32(24, true), bits = v.getUint16(34, true);
  if (format !== 1 || bits !== 16) return bad("Not 16-bit PCM.");
  if (tag(36) !== "data") return bad("Missing data chunk.");
  const dataSize = v.getUint32(40, true);
  if (dataSize + 44 > buf.byteLength || v.getUint32(4, true) !== 36 + dataSize) return bad("Chunk sizes do not match the file length.");
  const frames = dataSize / (channels * 2);
  let peak = 0, sum = 0;
  const n = dataSize / 2;
  for (let i = 0; i < n; i++) { const s = v.getInt16(44 + i * 2, true) / 32768; const a = Math.abs(s); if (a > peak) peak = a; sum += s * s; }
  return { valid: true, channels, sampleRate, bitsPerSample: bits, frames, durationSec: frames / sampleRate, peak, rms: Math.sqrt(sum / Math.max(1, n)) };
}
