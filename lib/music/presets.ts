import { DRUM_IDS, GENRE_IDS, type BassPreset, type DrumId, type GenreId, type KitId, type LeadPreset, type Note, type Project, type ScaleId } from "./types";
import { defaultMix, emptyDrums } from "./pattern";

const parseSteps = (s: string): boolean[] => s.replace(/\s/g, "").split("").map((c) => c === "x");
const N: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "A1" -> MIDI 33. Only natural notes are needed by the presets. */
export const noteNum = (name: string) => N[name[0]] + (Number(name.slice(1)) + 1) * 12;
type NoteSpec = [step: number, name: string, len: number];
const notes = (specs: NoteSpec[]): Note[] => specs.map(([step, name, len]) => ({ step, pitch: noteNum(name), len })).sort((a, b) => a.step - b.step || a.pitch - b.pitch);

export interface GenrePreset {
  id: Exclude<GenreId, "custom">;
  label: string;
  blurb: string;
  bpm: number;
  swing: number;
  scale: ScaleId;
  kit: KitId;
  bassPreset: BassPreset;
  leadPreset: LeadPreset;
  drums: Record<DrumId, string>;
  bass: NoteSpec[];
  melody: NoteSpec[];
}

export const GENRES: Record<Exclude<GenreId, "custom">, GenrePreset> = {
  hiphop: {
    id: "hiphop", label: "Hip-hop", blurb: "Boom-bap swing", bpm: 90, swing: 0.2, scale: "a-minor", kit: "808", bassPreset: "sub", leadPreset: "keys",
    drums: { kick: "x.....x.x.x.....", snare: "....x.......x...", hatC: "x.x.x.x.x.x.x.x.", hatO: "......x.......x.", clap: "................", perc: "..x.....x..x...." },
    bass: [[0, "A1", 3], [6, "A1", 2], [8, "C2", 2], [10, "E2", 2], [14, "G1", 2]],
    melody: [[0, "C5", 2], [3, "E5", 1], [6, "D5", 2], [8, "C5", 2], [11, "A4", 3]],
  },
  lofi: {
    id: "lofi", label: "Lo-fi", blurb: "Dusty and relaxed", bpm: 74, swing: 0.4, scale: "c-major", kit: "dusty", bassPreset: "sub", leadPreset: "keys",
    drums: { kick: "x.....x..x......", snare: "....x.......x...", hatC: "x.x.x.x.x.x.x.x.", hatO: "...............x", clap: "................", perc: "...x.....x......" },
    bass: [[0, "C2", 5], [6, "A1", 2], [8, "D2", 5], [14, "G1", 2]],
    melody: [[0, "E4", 6], [0, "G4", 6], [0, "B4", 6], [8, "F4", 6], [8, "A4", 6], [8, "C5", 6]],
  },
  house: {
    id: "house", label: "House", blurb: "Four on the floor", bpm: 124, swing: 0, scale: "a-minor", kit: "tech", bassPreset: "pluck", leadPreset: "pluck",
    drums: { kick: "x...x...x...x...", snare: "................", hatC: "x.x.x.x.x.x.x.x.", hatO: "..x...x...x...x.", clap: "....x.......x...", perc: ".x..x..x.x..x.x." },
    bass: [[2, "A1", 1], [6, "A1", 1], [10, "C2", 1], [14, "G1", 1], [3, "A2", 1], [11, "E2", 1]],
    melody: [[3, "A4", 1], [3, "C5", 1], [3, "E5", 1], [6, "G4", 1], [6, "B4", 1], [6, "D5", 1], [11, "A4", 1], [11, "C5", 1], [11, "E5", 1]],
  },
  techno: {
    id: "techno", label: "Techno", blurb: "Driving and dark", bpm: 134, swing: 0, scale: "a-minor", kit: "tech", bassPreset: "acid", leadPreset: "lead",
    drums: { kick: "x...x...x...x...", snare: "................", hatC: "x.x.x.x.x.x.x.x.", hatO: "..x...x...x...x.", clap: "....x.......x...", perc: "..x..x..x..x...." },
    bass: [[1, "A1", 1], [2, "A1", 1], [5, "A1", 1], [6, "C2", 1], [9, "A1", 1], [10, "A1", 1], [13, "G1", 1], [14, "A1", 1]],
    melody: [[0, "A4", 2], [6, "E5", 2], [10, "D5", 2], [14, "C5", 1]],
  },
  trap: {
    id: "trap", label: "Trap", blurb: "Half-time hats and 808s", bpm: 140, swing: 0, scale: "a-minor", kit: "808", bassPreset: "sub", leadPreset: "lead",
    drums: { kick: "x..x...x..x.....", snare: "........x.......", hatC: "x.x.x.xxx.x.x.xx", hatO: "......x.........", clap: "........x.......", perc: "..............x." },
    bass: [[0, "A1", 6], [7, "A1", 2], [10, "C2", 3], [14, "G1", 2]],
    melody: [[2, "E5", 1], [3, "E5", 1], [6, "D5", 2], [10, "C5", 2], [13, "A4", 2]],
  },
};

export function makeProject(genre: Exclude<GenreId, "custom">, name?: string): Project {
  const g = GENRES[genre];
  const drums = emptyDrums(1);
  for (const d of DRUM_IDS) drums[d] = parseSteps(g.drums[d]);
  return {
    version: 1, name: name ?? `${g.label} beat`, bpm: g.bpm, swing: g.swing, masterVolume: 0.8, bars: 1, genre, kit: g.kit, scale: g.scale,
    bassPreset: g.bassPreset, leadPreset: g.leadPreset, drums, bass: notes(g.bass), melody: notes(g.melody), mix: defaultMix(),
  };
}

export const STARTER_GENRE = "hiphop" as const;
export const makeStarter = (): Project => makeProject(STARTER_GENRE, "My first beat");
export const GENRE_LIST = GENRE_IDS.map((id) => GENRES[id]);

/** Loads a genre into an existing project: replaces patterns, tempo, scale and sounds, keeps the name and master volume. */
export function applyGenre(current: Project, genre: Exclude<GenreId, "custom">): Project {
  const fresh = makeProject(genre, current.name);
  return { ...fresh, masterVolume: current.masterVolume };
}
