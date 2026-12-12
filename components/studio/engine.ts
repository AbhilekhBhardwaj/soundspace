import { StudioEngine } from "@/lib/audio/engine";
import { useStudio } from "@/store/studio";

let engine: StudioEngine | null = null;

/** The one engine for the studio. Created lazily; recreated if it was disposed (React StrictMode remounts). */
export function getEngine(): StudioEngine {
  if (!engine || engine.isDisposed) {
    engine = new StudioEngine(useStudio.getState().project);
    engine.setMetronome(useStudio.getState().metronome);
  }
  return engine;
}
export function disposeEngine() { engine?.dispose(); engine = null; }
