import { DRUM_IDS, TRACK_IDS, totalSteps, type DrumId, type Project, type TrackId } from "./types";

/**
 * Audio scheduling logic that is independent of any audio API. Both the live engine (Tone.Transport)
 * and the offline WAV renderer call these same functions, which is what guarantees the export matches playback.
 */
export interface TriggerEvent {
  track: TrackId;
  /** MIDI pitch for bass/melody. */
  pitch?: number;
  /** Note length in 16th steps for bass/melody. */
  lenSteps?: number;
}

export const stepDuration = (bpm: number) => 60 / bpm / 4;

/** Seconds by which an off-beat 16th is delayed. Swing 0 = straight, 1 = delayed by half a step (heavy shuffle). */
export function swingOffset(step: number, bpm: number, swing: number): number {
  return step % 2 === 1 ? Math.max(0, Math.min(1, swing)) * 0.5 * stepDuration(bpm) : 0;
}
/** Absolute time of a step, measured from the start of the loop. */
export const stepTime = (step: number, bpm: number, swing: number) => step * stepDuration(bpm) + swingOffset(step, bpm, swing);

/** A track is audible if no track is soloed and it is not muted, or if it is soloed. */
export function audibleTracks(p: Pick<Project, "mix">): Set<TrackId> {
  const anySolo = TRACK_IDS.some((t) => p.mix[t].solo);
  return new Set(TRACK_IDS.filter((t) => (anySolo ? p.mix[t].solo : !p.mix[t].mute)));
}

export const volumeToGain = (v: number) => Math.max(0, Math.min(1, v)) ** 2;

export function eventsForStep(p: Project, step: number): TriggerEvent[] {
  const total = totalSteps(p);
  const s = ((step % total) + total) % total;
  const audible = audibleTracks(p);
  const out: TriggerEvent[] = [];
  for (const d of DRUM_IDS as readonly DrumId[]) if (audible.has(d) && p.drums[d][s]) out.push({ track: d });
  if (audible.has("bass")) for (const n of p.bass) if (n.step === s) out.push({ track: "bass", pitch: n.pitch, lenSteps: n.len });
  if (audible.has("melody")) for (const n of p.melody) if (n.step === s) out.push({ track: "melody", pitch: n.pitch, lenSteps: n.len });
  return out;
}

/** Length of one loop of the project in seconds (without the swing offset of the final step). */
export const loopSeconds = (p: Pick<Project, "bpm" | "bars">) => totalSteps(p) * stepDuration(p.bpm);
