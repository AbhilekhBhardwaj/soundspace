import type { GenreId, Note, Project } from "./types";
import { BASS_RANGE, MELODY_RANGE, SCALES, scalePitches } from "./scales";
import { emptyDrums } from "./pattern";

/** Small deterministic PRNG (mulberry32) so generation is reproducible in tests. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Profile { kick: number[]; snareSteps: number[]; hat: number; open: number; clap: number; perc: number; bassDensity: number; melodyDensity: number }
const PROFILES: Record<string, Profile> = {
  hiphop: { kick: [0, 6, 8, 10], snareSteps: [4, 12], hat: 0.7, open: 0.15, clap: 0.2, perc: 0.2, bassDensity: 0.4, melodyDensity: 0.35 },
  lofi: { kick: [0, 6, 9], snareSteps: [4, 12], hat: 0.6, open: 0.1, clap: 0.1, perc: 0.2, bassDensity: 0.3, melodyDensity: 0.3 },
  house: { kick: [0, 4, 8, 12], snareSteps: [], hat: 0.8, open: 0.4, clap: 0.5, perc: 0.4, bassDensity: 0.45, melodyDensity: 0.3 },
  techno: { kick: [0, 4, 8, 12], snareSteps: [], hat: 0.8, open: 0.35, clap: 0.3, perc: 0.4, bassDensity: 0.55, melodyDensity: 0.25 },
  trap: { kick: [0, 3, 7, 10], snareSteps: [8], hat: 0.9, open: 0.15, clap: 0.2, perc: 0.1, bassDensity: 0.3, melodyDensity: 0.3 },
};

/**
 * Builds a musically usable pattern for the project's genre: anchored kick and backbeat, probabilistic hats,
 * a bassline that favours root and fifth, and a melody that walks stepwise through the selected scale.
 * Tempo, sounds and scale are kept so the result always sounds consistent with the current setup.
 */
export function randomizeProject(p: Project, seed: number = Date.now()): Project {
  const r = rng(seed);
  const prof = PROFILES[p.genre as GenreId] ?? PROFILES.hiphop;
  const total = p.bars * 16;
  const drums = emptyDrums(p.bars);
  for (let s = 0; s < total; s++) {
    const pos = s % 16;
    const downbeat = pos % 4 === 0;
    const off = pos % 4 === 2;
    drums.kick[s] = pos === 0 || (prof.kick.includes(pos) ? r() < 0.92 : !downbeat && r() < 0.06);
    drums.snare[s] = prof.snareSteps.includes(pos);
    drums.clap[s] = !prof.snareSteps.includes(pos) && (pos === 4 || pos === 12) ? r() < prof.clap + 0.3 : r() < prof.clap * 0.1;
    drums.hatC[s] = r() < (off ? prof.hat : downbeat ? prof.hat * 0.9 : prof.hat * 0.35);
    drums.hatO[s] = off && r() < prof.open;
    drums.perc[s] = !downbeat && r() < prof.perc * 0.5;
    if (drums.hatO[s]) drums.hatC[s] = false;
  }
  const bassPitches = scalePitches(BASS_RANGE, p.scale);
  const root = SCALES[p.scale].rootPc;
  const rootIdx = Math.max(0, bassPitches.findIndex((m) => m % 12 === root));
  const fifthIdx = Math.max(0, bassPitches.findIndex((m) => m % 12 === (root + 7) % 12));
  const choices = [rootIdx, rootIdx, rootIdx, fifthIdx, Math.min(bassPitches.length - 1, rootIdx + 2)];
  const bass: Note[] = [];
  for (let s = 0; s < total; s++) {
    const pos = s % 16;
    if (pos === 0 || r() < prof.bassDensity * (pos % 2 === 0 ? 1 : 0.5)) {
      const next = (() => { for (let k = s + 1; k < total; k++) if (r() < 0.2 || k % 4 === 0) return k; return total; })();
      bass.push({ step: s, pitch: bassPitches[choices[Math.floor(r() * choices.length)]], len: Math.max(1, Math.min(next - s, 1 + Math.floor(r() * 3))) });
    }
  }
  const mel = scalePitches(MELODY_RANGE, p.scale);
  let idx = Math.floor(mel.length / 2);
  const melody: Note[] = [];
  for (let s = 0; s < total; s++) {
    if (r() < prof.melodyDensity * (s % 2 === 0 ? 1.3 : 0.4)) {
      const move = [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)];
      idx = Math.max(0, Math.min(mel.length - 1, idx + move));
      const len = [1, 2, 2, 3][Math.floor(r() * 4)];
      const end = Math.min(total, s + len);
      melody.push({ step: s, pitch: mel[idx], len: end - s });
      s += len - 1; // keep the melody monophonic so it reads as a tune
    }
  }
  if (!melody.length) melody.push({ step: 0, pitch: mel[idx], len: 2 });
  return { ...p, drums, bass, melody };
}
