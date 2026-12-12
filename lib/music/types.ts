export const DRUM_IDS = ["kick", "snare", "hatC", "hatO", "clap", "perc"] as const;
export type DrumId = (typeof DRUM_IDS)[number];
export const TRACK_IDS = [...DRUM_IDS, "bass", "melody"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export const STEPS_PER_BAR = 16;
export const BAR_OPTIONS = [1, 2, 4] as const;
export const MAX_BARS = 4;
export const MIN_BPM = 60;
export const MAX_BPM = 200;

export const SCALE_IDS = ["c-major", "a-minor", "pentatonic"] as const;
export type ScaleId = (typeof SCALE_IDS)[number];
export const GENRE_IDS = ["hiphop", "lofi", "house", "techno", "trap"] as const;
export type GenreId = (typeof GENRE_IDS)[number] | "custom";
export const KIT_IDS = ["808", "dusty", "tech"] as const;
export type KitId = (typeof KIT_IDS)[number];
export const BASS_PRESETS = ["sub", "pluck", "acid"] as const;
export type BassPreset = (typeof BASS_PRESETS)[number];
export const LEAD_PRESETS = ["keys", "pluck", "lead", "pad"] as const;
export type LeadPreset = (typeof LEAD_PRESETS)[number];

/** A note in the piano roll. `step` is the start (0-based), `len` the length in 16th steps, `pitch` a MIDI number. */
export interface Note { step: number; pitch: number; len: number }
export interface TrackMix { volume: number; mute: boolean; solo: boolean }

export interface Project {
  version: 1;
  name: string;
  bpm: number;
  swing: number; // 0..1
  masterVolume: number; // 0..1
  bars: 1 | 2 | 4;
  genre: GenreId;
  kit: KitId;
  scale: ScaleId;
  bassPreset: BassPreset;
  leadPreset: LeadPreset;
  drums: Record<DrumId, boolean[]>;
  bass: Note[];
  melody: Note[];
  mix: Record<TrackId, TrackMix>;
}

export const TRACK_META: Record<TrackId, { label: string; short: string; color: string }> = {
  kick: { label: "Kick", short: "KCK", color: "#22d3ee" },
  snare: { label: "Snare", short: "SNR", color: "#8b7bff" },
  hatC: { label: "Closed hat", short: "CH", color: "#60a5fa" },
  hatO: { label: "Open hat", short: "OH", color: "#a78bfa" },
  clap: { label: "Clap", short: "CLP", color: "#e879f9" },
  perc: { label: "Percussion", short: "PRC", color: "#f472b6" },
  bass: { label: "Bass", short: "BAS", color: "#2dd4bf" },
  melody: { label: "Melody", short: "MEL", color: "#fbbf24" },
};

export const totalSteps = (p: Pick<Project, "bars">) => p.bars * STEPS_PER_BAR;
