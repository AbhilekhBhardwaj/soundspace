import { describe, expect, it } from "vitest";
import { encodeWav, inspectWav } from "@/lib/audio/wav";
import { exportDuration, safeFileName } from "@/lib/audio/render";
import { makeStarter } from "@/lib/music/presets";

const sine = (n: number, sr = 44100, f = 440, a = 0.5) => Float32Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / sr));

describe("WAV encoding", () => {
  it("writes a valid 16-bit stereo PCM header", () => {
    const buf = encodeWav([sine(44100), sine(44100)], 44100);
    const v = new DataView(buf);
    expect(String.fromCharCode(...new Uint8Array(buf, 0, 4))).toBe("RIFF"); expect(String.fromCharCode(...new Uint8Array(buf, 8, 4))).toBe("WAVE");
    expect(buf.byteLength).toBe(44 + 44100 * 2 * 2);
    expect(v.getUint32(4, true)).toBe(buf.byteLength - 8); expect(v.getUint16(22, true)).toBe(2); expect(v.getUint32(24, true)).toBe(44100); expect(v.getUint16(34, true)).toBe(16);
  });
  it("round-trips through the inspector with correct duration and level", () => {
    const info = inspectWav(encodeWav([sine(22050, 44100, 440, 0.5), sine(22050, 44100, 440, 0.5)], 44100));
    expect(info.valid).toBe(true); expect(info.durationSec).toBeCloseTo(0.5, 5); expect(info.channels).toBe(2);
    expect(info.peak).toBeCloseTo(0.5, 2); expect(info.rms).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });
  it("silence is reported as silence", () => expect(inspectWav(encodeWav([new Float32Array(1000), new Float32Array(1000)], 44100)).rms).toBe(0));
  it("clips out-of-range samples instead of wrapping", () => { const info = inspectWav(encodeWav([Float32Array.of(5, -5, 0.2)], 8000)); expect(info.peak).toBeCloseTo(1, 3); });
  it("interleaves channels L,R,L,R", () => {
    const v = new DataView(encodeWav([Float32Array.of(1, 0), Float32Array.of(-1, 0.5)], 8000));
    expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true), v.getInt16(50, true)]).toEqual([32767, -32768, 0, 16384]);
  });
  it("rejects empty input", () => expect(() => encodeWav([], 44100)).toThrow());
});

describe("WAV validation", () => {
  it.each([[new ArrayBuffer(10)], [new ArrayBuffer(100)]])("rejects garbage", (b) => expect(inspectWav(b).valid).toBe(false));
  it("rejects a truncated file", () => { const b = encodeWav([sine(1000)], 8000); expect(inspectWav(b.slice(0, b.byteLength - 10)).valid).toBe(false); });
  it("rejects non-PCM16", () => { const b = encodeWav([sine(100)], 8000); new DataView(b).setUint16(34, 24, true); expect(inspectWav(b).valid).toBe(false); });
});

describe("export length and naming", () => {
  it("length = loops x pattern + tail, scaling with tempo and bars", () => {
    const p = makeStarter(); // 90 BPM, 1 bar = 2.6667 s
    expect(exportDuration(p, 1)).toBeCloseTo(4 * (60 / 90) + 2, 6);
    expect(exportDuration(p, 4)).toBeCloseTo(16 * (60 / 90) + 2, 6);
    expect(exportDuration({ ...p, bars: 2 }, 1)).toBeCloseTo(8 * (60 / 90) + 2, 6);
    expect(exportDuration({ ...p, bpm: 180 }, 1)).toBeCloseTo(4 * (60 / 180) + 2, 6);
  });
  it("makes safe file names", () => { expect(safeFileName("My Beat #1!")).toBe("my-beat-1"); expect(safeFileName("   ")).toBe("soundspace-track"); expect(safeFileName("../../etc/passwd")).toBe("etcpasswd"); expect(safeFileName("x".repeat(200)).length).toBeLessThanOrEqual(60); });
});
