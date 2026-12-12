import type { BassPreset, KitId, LeadPreset } from "@/lib/music/types";

/** Sound design tables. Everything is synthesised; there are no samples. */
export interface KitParams {
  kick: { note: string; pitchDecay: number; octaves: number; decay: number; volume: number };
  snare: { noiseDecay: number; hp: number; body: number; bodyDecay: number; volume: number };
  hat: { hp: number; closed: number; open: number; volume: number };
  clap: { bp: number; decay: number; volume: number };
  perc: { note: string; decay: number; volume: number };
  busLp: number;
}
export const KITS: Record<KitId, KitParams & { label: string }> = {
  "808": { label: "808", kick: { note: "C1", pitchDecay: 0.06, octaves: 5, decay: 0.55, volume: -3 }, snare: { noiseDecay: 0.2, hp: 1800, body: 190, bodyDecay: 0.12, volume: -8 }, hat: { hp: 8000, closed: 0.04, open: 0.28, volume: -17 }, clap: { bp: 1600, decay: 0.18, volume: -9 }, perc: { note: "G3", decay: 0.18, volume: -9 }, busLp: 20000 },
  dusty: { label: "Dusty", kick: { note: "D1", pitchDecay: 0.03, octaves: 4, decay: 0.32, volume: -4 }, snare: { noiseDecay: 0.24, hp: 1100, body: 170, bodyDecay: 0.1, volume: -9 }, hat: { hp: 6000, closed: 0.05, open: 0.2, volume: -20 }, clap: { bp: 1200, decay: 0.22, volume: -11 }, perc: { note: "E3", decay: 0.12, volume: -12 }, busLp: 6500 },
  tech: { label: "Tech", kick: { note: "C1", pitchDecay: 0.045, octaves: 7, decay: 0.38, volume: -2 }, snare: { noiseDecay: 0.14, hp: 2500, body: 220, bodyDecay: 0.08, volume: -9 }, hat: { hp: 9000, closed: 0.03, open: 0.22, volume: -16 }, clap: { bp: 2000, decay: 0.14, volume: -8 }, perc: { note: "C4", decay: 0.1, volume: -9 }, busLp: 20000 },
};

export const BASS_SOUNDS: Record<BassPreset, { label: string; oscillator: { type: "sine" | "square" | "sawtooth" | "triangle" }; envelope: { attack: number; decay: number; sustain: number; release: number }; filter: { Q: number; rolloff: -12 | -24 }; filterEnvelope: { attack: number; decay: number; sustain: number; release: number; baseFrequency: number; octaves: number } }> = {
  sub: { label: "Sub", oscillator: { type: "sine" }, envelope: { attack: 0.01, decay: 0.2, sustain: 0.85, release: 0.25 }, filter: { Q: 1, rolloff: -24 }, filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 1, release: 0.2, baseFrequency: 300, octaves: 2 } },
  pluck: { label: "Pluck", oscillator: { type: "square" }, envelope: { attack: 0.005, decay: 0.18, sustain: 0.25, release: 0.1 }, filter: { Q: 2, rolloff: -24 }, filterEnvelope: { attack: 0.005, decay: 0.16, sustain: 0.1, release: 0.1, baseFrequency: 120, octaves: 3.2 } },
  acid: { label: "Acid", oscillator: { type: "sawtooth" }, envelope: { attack: 0.005, decay: 0.2, sustain: 0.5, release: 0.08 }, filter: { Q: 9, rolloff: -24 }, filterEnvelope: { attack: 0.003, decay: 0.2, sustain: 0.05, release: 0.08, baseFrequency: 160, octaves: 3.8 } },
};

export const LEAD_SOUNDS: Record<LeadPreset, { label: string; oscillator: { type: "sine" | "square" | "sawtooth" | "triangle" }; envelope: { attack: number; decay: number; sustain: number; release: number }; volume: number }> = {
  keys: { label: "Soft keys", oscillator: { type: "triangle" }, envelope: { attack: 0.01, decay: 0.4, sustain: 0.3, release: 0.8 }, volume: -8 },
  pluck: { label: "Pluck", oscillator: { type: "square" }, envelope: { attack: 0.005, decay: 0.15, sustain: 0.05, release: 0.15 }, volume: -16 },
  lead: { label: "Lead", oscillator: { type: "sawtooth" }, envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.25 }, volume: -17 },
  pad: { label: "Pad", oscillator: { type: "sine" }, envelope: { attack: 0.35, decay: 0.4, sustain: 0.7, release: 1.2 }, volume: -9 },
};
