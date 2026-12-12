import { z } from "zod";
import { BASS_PRESETS, DRUM_IDS, GENRE_IDS, KIT_IDS, LEAD_PRESETS, MAX_BPM, MIN_BPM, SCALE_IDS, STEPS_PER_BAR, TRACK_IDS, type DrumId, type Note, type Project, type TrackId, type TrackMix } from "./types";
import { defaultMix, emptyDrums } from "./pattern";

const num = (min: number, max: number, fallback: number) => z.number().finite().catch(fallback).transform((n) => Math.min(max, Math.max(min, n)));
const noteSchema = z.object({ step: z.number().int(), pitch: z.number().int(), len: z.number().int() });
const mixSchema = z.object({ volume: num(0, 1, 0.8), mute: z.boolean().catch(false), solo: z.boolean().catch(false) });

const projectSchema = z.object({
  version: z.literal(1),
  name: z.string().catch("Untitled").transform((s) => s.trim().slice(0, 60) || "Untitled"),
  bpm: num(MIN_BPM, MAX_BPM, 120).transform(Math.round),
  swing: num(0, 1, 0),
  masterVolume: num(0, 1, 0.8),
  bars: z.union([z.literal(1), z.literal(2), z.literal(4)]).catch(1),
  genre: z.enum([...GENRE_IDS, "custom"]).catch("custom"),
  kit: z.enum(KIT_IDS).catch("808"),
  scale: z.enum(SCALE_IDS).catch("a-minor"),
  bassPreset: z.enum(BASS_PRESETS).catch("sub"),
  leadPreset: z.enum(LEAD_PRESETS).catch("keys"),
  drums: z.record(z.string(), z.array(z.unknown())).catch({}),
  bass: z.array(z.unknown()).catch([]),
  melody: z.array(z.unknown()).catch([]),
  mix: z.record(z.string(), z.unknown()).catch({}),
});

function cleanNotes(raw: unknown[], total: number, lo: number, hi: number): Note[] {
  const seen = new Set<string>();
  const out: Note[] = [];
  for (const r of raw) {
    const p = noteSchema.safeParse(r);
    if (!p.success) continue;
    const { step, pitch, len } = p.data;
    if (step < 0 || step >= total || pitch < lo || pitch > hi || len < 1) continue;
    const key = `${step}:${pitch}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ step, pitch, len: Math.min(len, total - step, 64) });
  }
  return out.sort((a, b) => a.step - b.step || a.pitch - b.pitch);
}

/**
 * Validates untrusted data (localStorage, imported files) and repairs what can be repaired.
 * Returns null when the value is not a usable project at all.
 */
export function parseProject(input: unknown): Project | null {
  const r = projectSchema.safeParse(input);
  if (!r.success) return null;
  const d = r.data;
  const total = d.bars * STEPS_PER_BAR;
  const drums = emptyDrums(d.bars);
  for (const id of DRUM_IDS as readonly DrumId[]) {
    const row = d.drums[id];
    if (Array.isArray(row)) for (let i = 0; i < total; i++) drums[id][i] = row[i] === true;
  }
  const mix = defaultMix();
  for (const t of TRACK_IDS as readonly TrackId[]) {
    const m = mixSchema.safeParse(d.mix[t]);
    if (m.success) mix[t] = m.data as TrackMix;
  }
  return {
    version: 1, name: d.name, bpm: d.bpm, swing: d.swing, masterVolume: d.masterVolume, bars: d.bars, genre: d.genre, kit: d.kit, scale: d.scale,
    bassPreset: d.bassPreset, leadPreset: d.leadPreset, drums, mix,
    bass: cleanNotes(d.bass, total, 24, 72), melody: cleanNotes(d.melody, total, 36, 96),
  };
}
