import { DRUM_IDS, MAX_BARS, STEPS_PER_BAR, TRACK_IDS, type DrumId, type Note, type Project, type TrackId, type TrackMix } from "./types";
import { BASS_RANGE, MELODY_RANGE, snapToScale } from "./scales";

export const emptySteps = (bars: number) => new Array<boolean>(bars * STEPS_PER_BAR).fill(false);
export const emptyDrums = (bars: number): Record<DrumId, boolean[]> =>
  Object.fromEntries(DRUM_IDS.map((d) => [d, emptySteps(bars)])) as Record<DrumId, boolean[]>;
export const defaultMix = (): Record<TrackId, TrackMix> =>
  Object.fromEntries(TRACK_IDS.map((t) => [t, { volume: t === "bass" ? 0.85 : t === "melody" ? 0.7 : t.startsWith("hat") ? 0.6 : 0.85, mute: false, solo: false }])) as Record<TrackId, TrackMix>;

export function toggleDrumStep(p: Project, drum: DrumId, step: number): Project {
  if (step < 0 || step >= p.bars * STEPS_PER_BAR) return p;
  const row = p.drums[drum].slice();
  row[step] = !row[step];
  return { ...p, drums: { ...p.drums, [drum]: row }, genre: p.genre };
}

export function setDrumStep(p: Project, drum: DrumId, step: number, on: boolean): Project {
  if (step < 0 || step >= p.bars * STEPS_PER_BAR || p.drums[drum][step] === on) return p;
  const row = p.drums[drum].slice();
  row[step] = on;
  return { ...p, drums: { ...p.drums, [drum]: row } };
}

const clampNote = (n: Note, total: number): Note | null => {
  if (n.step < 0 || n.step >= total) return null;
  return { ...n, len: Math.max(1, Math.min(n.len, total - n.step)) };
};

/** Notes whose range covers (step, pitch), including ones that start earlier. */
export const noteAt = (notes: Note[], step: number, pitch: number) => notes.find((n) => n.pitch === pitch && step >= n.step && step < n.step + n.len);

/**
 * Click behaviour of the piano roll: clicking an existing note removes it; clicking empty space adds a note of `len` steps.
 * `mono` (bass) removes any other note starting on that step so the line stays a single voice.
 */
export function toggleNote(p: Project, track: "bass" | "melody", step: number, pitch: number, len: number, mono = track === "bass"): Project {
  const total = p.bars * STEPS_PER_BAR;
  const notes = p[track];
  const hit = noteAt(notes, step, pitch);
  let next: Note[];
  if (hit) next = notes.filter((n) => n !== hit);
  else {
    const added = clampNote({ step, pitch, len }, total);
    if (!added) return p;
    next = notes.filter((n) => !(mono && n.step === step)).concat(added).sort((a, b) => a.step - b.step || a.pitch - b.pitch);
  }
  return { ...p, [track]: next };
}

export function resizeBars(p: Project, bars: 1 | 2 | 4): Project {
  if (bars === p.bars) return p;
  const total = bars * STEPS_PER_BAR;
  const drums = Object.fromEntries(DRUM_IDS.map((d) => {
    const row = p.drums[d].slice(0, total);
    while (row.length < total) row.push(false);
    return [d, row];
  })) as Record<DrumId, boolean[]>;
  const fit = (ns: Note[]) => ns.map((n) => clampNote(n, total)).filter((n): n is Note => n !== null);
  return { ...p, bars, drums, bass: fit(p.bass), melody: fit(p.melody) };
}

/** Doubles the pattern: bar 1..N is copied into the following bars (max 4 bars). Returns the same project if already at max. */
export function duplicatePattern(p: Project): Project {
  if (p.bars >= MAX_BARS) return p;
  const bars = (p.bars * 2) as 2 | 4;
  const len = p.bars * STEPS_PER_BAR;
  const drums = Object.fromEntries(DRUM_IDS.map((d) => [d, [...p.drums[d], ...p.drums[d]]])) as Record<DrumId, boolean[]>;
  const dup = (ns: Note[]) => [...ns, ...ns.map((n) => ({ ...n, step: n.step + len }))];
  return { ...p, bars, drums, bass: dup(p.bass), melody: dup(p.melody) };
}

export function clearAll(p: Project): Project {
  return { ...p, drums: emptyDrums(p.bars), bass: [], melody: [] };
}
export function clearTrack(p: Project, t: TrackId): Project {
  if (t === "bass" || t === "melody") return { ...p, [t]: [] };
  return { ...p, drums: { ...p.drums, [t]: emptySteps(p.bars) } };
}

/** Moves every note to the nearest in-scale pitch. Used when the scale changes. */
export function snapNotesToScale(p: Project): Project {
  const snap = (ns: Note[], range: { lo: number; hi: number }) => {
    const seen = new Set<string>();
    const out: Note[] = [];
    for (const n of ns) {
      let pitch = snapToScale(p.scale, n.pitch);
      if (pitch > range.hi) pitch -= 12;
      if (pitch < range.lo) pitch += 12;
      const k = `${n.step}:${pitch}`;
      if (!seen.has(k)) { seen.add(k); out.push({ ...n, pitch }); }
    }
    return out;
  };
  return { ...p, bass: snap(p.bass, BASS_RANGE), melody: snap(p.melody, MELODY_RANGE) };
}

export const countActive = (p: Project) => DRUM_IDS.reduce((s, d) => s + p.drums[d].filter(Boolean).length, 0) + p.bass.length + p.melody.length;
