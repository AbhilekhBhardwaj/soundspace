import * as Tone from "tone";
import type { Project } from "@/lib/music/types";
import { totalSteps } from "@/lib/music/types";
import { eventsForStep, stepDuration, stepTime } from "@/lib/music/schedule";
import { createGraph } from "./graph";
import { encodeWav } from "./wav";

export type ExportStage = "preparing" | "rendering" | "encoding" | "done";
export const EXPORT_TAIL_SECONDS = 2;

/** Seconds of audio the export will contain for the given number of loops. */
export const exportDuration = (p: Project, loops: number) => totalSteps(p) * stepDuration(p.bpm) * loops + EXPORT_TAIL_SECONDS;

/**
 * Renders the project offline with the SAME graph and the SAME scheduling functions used for live playback.
 * Per-track volume, mute/solo, swing and master volume therefore match what is heard. The metronome is never exported.
 */
export async function renderProjectToWav(project: Project, loops: number, onStage: (s: ExportStage, fraction?: number) => void = () => {}): Promise<{ wav: ArrayBuffer; seconds: number; sampleRate: number }> {
  onStage("preparing", 0);
  const total = totalSteps(project);
  const sd = stepDuration(project.bpm);
  const seconds = exportDuration(project, loops);
  onStage("rendering", 0.1);
  const buffer = await Tone.Offline(() => {
    const graph = createGraph(project);
    for (let l = 0; l < loops; l++) {
      for (let s = 0; s < total; s++) {
        const t = l * total * sd + stepTime(s, project.bpm, project.swing) + 0.01; // 10 ms lead-in so first hits aren't clipped
        for (const ev of eventsForStep(project, s)) graph.trigger(ev, t, sd);
      }
    }
  }, seconds, 2, 44100);
  onStage("encoding", 0.8);
  const ab = buffer.get() as AudioBuffer;
  const channels = [ab.getChannelData(0), ab.numberOfChannels > 1 ? ab.getChannelData(1) : ab.getChannelData(0)];
  const wav = encodeWav(channels, ab.sampleRate);
  onStage("done", 1);
  return { wav, seconds: ab.duration, sampleRate: ab.sampleRate };
}

export function safeFileName(name: string) {
  return (name.trim().replace(/[^a-z0-9-_ ]/gi, "").replace(/\s+/g, "-").slice(0, 60) || "soundspace-track").toLowerCase();
}
