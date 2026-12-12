import { create } from "zustand";
import { MAX_BPM, MIN_BPM, type BassPreset, type DrumId, type GenreId, type KitId, type LeadPreset, type Project, type ScaleId, type TrackId, type TrackMix } from "@/lib/music/types";
import { clearAll, clearTrack, duplicatePattern, resizeBars, setDrumStep, snapNotesToScale, toggleDrumStep, toggleNote } from "@/lib/music/pattern";
import { applyGenre, makeStarter } from "@/lib/music/presets";
import { randomizeProject } from "@/lib/music/random";

export const HISTORY_LIMIT = 100;
const COALESCE_MS = 800;

export type View = "drums" | "bass" | "melody" | "mix";

export interface StudioState {
  project: Project;
  past: Project[];
  future: Project[];
  lastKey: { key: string; at: number } | null;
  savedId: string | null;
  dirty: boolean;
  view: View;
  noteLen: number;
  scaleLock: boolean;
  metronome: boolean;

  /** Applies an edit to the project and records it for undo. Edits sharing a `key` within 800 ms are merged into one undo step. */
  edit: (fn: (p: Project) => Project, key?: string, now?: number) => void;
  undo: () => void;
  redo: () => void;

  toggleStep: (d: DrumId, step: number, key?: string) => void;
  setStep: (d: DrumId, step: number, on: boolean, key: string) => void;
  toggleNote: (track: "bass" | "melody", step: number, pitch: number) => void;
  setBpm: (bpm: number) => void;
  setSwing: (v: number) => void;
  setMaster: (v: number) => void;
  setMix: (t: TrackId, patch: Partial<TrackMix>) => void;
  toggleMute: (t: TrackId) => void;
  toggleSolo: (t: TrackId) => void;
  setBars: (b: 1 | 2 | 4) => void;
  duplicate: () => void;
  clear: () => void;
  clearTrack: (t: TrackId) => void;
  randomize: (seed?: number) => void;
  loadGenre: (g: Exclude<GenreId, "custom">) => void;
  resetStarter: () => void;
  setScale: (s: ScaleId) => void;
  setKit: (k: KitId) => void;
  setBassPreset: (b: BassPreset) => void;
  setLeadPreset: (l: LeadPreset) => void;
  rename: (name: string) => void;
  loadProject: (p: Project, savedId: string | null) => void;
  markSaved: (id: string) => void;

  setView: (v: View) => void;
  setNoteLen: (n: number) => void;
  setScaleLock: (b: boolean) => void;
  setMetronome: (b: boolean) => void;
}

export const clampBpm = (n: number) => (Number.isFinite(n) ? Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(n))) : 120);

export const useStudio = create<StudioState>((set, get) => ({
  project: makeStarter(),
  past: [],
  future: [],
  lastKey: null,
  savedId: null,
  dirty: false,
  view: "drums",
  noteLen: 2,
  scaleLock: true,
  metronome: false,

  edit: (fn, key, now = Date.now()) => {
    const { project, past, lastKey } = get();
    const next = fn(project);
    if (next === project) return;
    const merge = !!key && lastKey?.key === key && now - lastKey.at < COALESCE_MS;
    set({
      project: next,
      past: merge ? past : [...past, project].slice(-HISTORY_LIMIT),
      future: [],
      lastKey: key ? { key, at: now } : null,
      dirty: true,
    });
  },
  undo: () => {
    const { past, future, project } = get();
    if (!past.length) return;
    set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future], lastKey: null, dirty: true });
  },
  redo: () => {
    const { past, future, project } = get();
    if (!future.length) return;
    set({ project: future[0], future: future.slice(1), past: [...past, project], lastKey: null, dirty: true });
  },

  toggleStep: (d, step, key) => get().edit((p) => toggleDrumStep(p, d, step), key),
  setStep: (d, step, on, key) => get().edit((p) => setDrumStep(p, d, step, on), key),
  toggleNote: (track, step, pitch) => get().edit((p) => toggleNote(p, track, step, pitch, get().noteLen)),
  setBpm: (bpm) => get().edit((p) => (p.bpm === clampBpm(bpm) ? p : { ...p, bpm: clampBpm(bpm) }), "bpm"),
  setSwing: (v) => get().edit((p) => { const s = Math.min(1, Math.max(0, v)); return p.swing === s ? p : { ...p, swing: s }; }, "swing"),
  setMaster: (v) => get().edit((p) => { const m = Math.min(1, Math.max(0, v)); return p.masterVolume === m ? p : { ...p, masterVolume: m }; }, "master"),
  setMix: (t, patch) => get().edit((p) => ({ ...p, mix: { ...p.mix, [t]: { ...p.mix[t], ...patch, volume: Math.min(1, Math.max(0, patch.volume ?? p.mix[t].volume)) } } }), patch.volume !== undefined ? `vol:${t}` : undefined),
  toggleMute: (t) => get().edit((p) => ({ ...p, mix: { ...p.mix, [t]: { ...p.mix[t], mute: !p.mix[t].mute } } })),
  toggleSolo: (t) => get().edit((p) => ({ ...p, mix: { ...p.mix, [t]: { ...p.mix[t], solo: !p.mix[t].solo } } })),
  setBars: (b) => get().edit((p) => resizeBars(p, b)),
  duplicate: () => get().edit(duplicatePattern),
  clear: () => get().edit(clearAll),
  clearTrack: (t) => get().edit((p) => clearTrack(p, t)),
  randomize: (seed) => get().edit((p) => randomizeProject(p, seed)),
  loadGenre: (g) => get().edit((p) => applyGenre(p, g)),
  resetStarter: () => get().edit((p) => ({ ...makeStarter(), name: p.name, masterVolume: p.masterVolume })),
  setScale: (s) => get().edit((p) => (p.scale === s ? p : snapNotesToScale({ ...p, scale: s }))),
  setKit: (k) => get().edit((p) => (p.kit === k ? p : { ...p, kit: k })),
  setBassPreset: (b) => get().edit((p) => (p.bassPreset === b ? p : { ...p, bassPreset: b })),
  setLeadPreset: (l) => get().edit((p) => (p.leadPreset === l ? p : { ...p, leadPreset: l })),
  rename: (name) => get().edit((p) => { const n = name.slice(0, 60); return p.name === n ? p : { ...p, name: n }; }, "rename"),
  loadProject: (p, savedId) => set({ project: p, past: [], future: [], lastKey: null, savedId, dirty: false }),
  markSaved: (id) => set({ savedId: id, dirty: false }),

  setView: (view) => set({ view }),
  setNoteLen: (noteLen) => set({ noteLen }),
  setScaleLock: (scaleLock) => set({ scaleLock }),
  setMetronome: (metronome) => set({ metronome }),
}));
