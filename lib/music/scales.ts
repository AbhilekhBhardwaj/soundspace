import type { ScaleId } from "./types";

export interface ScaleDef { id: ScaleId; label: string; blurb: string; pitchClasses: number[]; rootPc: number }

export const SCALES: Record<ScaleId, ScaleDef> = {
  "c-major": { id: "c-major", label: "C major", blurb: "Bright and happy", pitchClasses: [0, 2, 4, 5, 7, 9, 11], rootPc: 0 },
  "a-minor": { id: "a-minor", label: "A minor", blurb: "Moody and emotional", pitchClasses: [9, 11, 0, 2, 4, 5, 7], rootPc: 9 },
  pentatonic: { id: "pentatonic", label: "Pentatonic (A minor)", blurb: "Can't hit a wrong note", pitchClasses: [9, 0, 2, 4, 7], rootPc: 9 },
};

export const BASS_RANGE = { lo: 31, hi: 55 } as const; // G1..G3
export const MELODY_RANGE = { lo: 57, hi: 83 } as const; // A3..B5

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const midiToName = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
export const isBlackKey = (m: number) => NAMES[((m % 12) + 12) % 12].includes("#");
export const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export const isInScale = (scale: ScaleId, midi: number) => SCALES[scale].pitchClasses.includes(((midi % 12) + 12) % 12);
export const isRoot = (scale: ScaleId, midi: number) => (((midi % 12) + 12) % 12) === SCALES[scale].rootPc;

/** All MIDI pitches in the range, high to low (piano-roll order). With `scaleOnly` only notes of the scale are returned. */
export function pitchRows(range: { lo: number; hi: number }, scale: ScaleId, scaleOnly: boolean): number[] {
  const rows: number[] = [];
  for (let m = range.hi; m >= range.lo; m--) if (!scaleOnly || isInScale(scale, m)) rows.push(m);
  return rows;
}

/** Nearest in-scale pitch (ties resolve downward). Used when the scale changes so no existing note ends up dissonant. */
export function snapToScale(scale: ScaleId, midi: number): number {
  if (isInScale(scale, midi)) return midi;
  for (let d = 1; d <= 6; d++) {
    if (isInScale(scale, midi - d)) return midi - d;
    if (isInScale(scale, midi + d)) return midi + d;
  }
  return midi;
}

/** In-scale pitches in the range, low to high. Handy for generators. */
export const scalePitches = (range: { lo: number; hi: number }, scale: ScaleId) => pitchRows(range, scale, true).reverse();
