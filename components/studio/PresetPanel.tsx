"use client";
import { Copy, Dices, Eraser, RotateCcw } from "lucide-react";
import { BAR_OPTIONS, KIT_IDS, MAX_BARS } from "@/lib/music/types";
import { GENRE_LIST } from "@/lib/music/presets";
import { KITS } from "@/lib/audio/sounds";
import { useStudio } from "@/store/studio";

export function PresetPanel() {
  const genre = useStudio((s) => s.project.genre);
  const kit = useStudio((s) => s.project.kit);
  const bars = useStudio((s) => s.project.bars);
  const { loadGenre, setKit, randomize, resetStarter, clear, duplicate, setBars } = useStudio.getState();
  return (
    <section className="rounded-xl border border-line bg-panel p-3" aria-label="Presets and tools">
      <h2 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted">Genre presets</h2>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Genre presets">
        {GENRE_LIST.map((g) => (
          <button key={g.id} onClick={() => loadGenre(g.id)} aria-pressed={genre === g.id} title={`${g.label}: ${g.blurb}. Loads a full pattern at ${g.bpm} BPM. You can edit everything afterwards.`}
            className={`rounded-lg border px-3 py-2 text-left transition ${genre === g.id ? "border-cyan/60 bg-cyan/10" : "border-line2 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.06]"}`}>
            <div className="text-sm font-medium">{g.label}</div>
            <div className="text-[11px] text-muted">{g.bpm} BPM · {g.blurb}</div>
          </button>
        ))}
        <button onClick={() => randomize()} title="Generate a new random pattern that fits the current genre, tempo and scale (R)" className="flex items-center justify-center gap-2 rounded-lg border border-magenta/50 bg-magenta/10 px-3 py-2 text-sm font-medium text-magenta transition hover:bg-magenta/20"><Dices size={16} /> Randomize</button>
      </div>

      <h2 className="mb-2 mt-4 text-xs font-medium uppercase tracking-[0.14em] text-muted">Drum kit</h2>
      <div className="flex gap-1.5" role="group" aria-label="Drum kit">
        {KIT_IDS.map((k) => <button key={k} onClick={() => setKit(k)} aria-pressed={kit === k} className={`flex-1 rounded-lg border px-2 py-1.5 text-sm ${kit === k ? "border-violet/70 bg-violet/20 text-violet" : "border-line2 text-muted hover:text-fg"}`}>{KITS[k].label}</button>)}
      </div>

      <h2 className="mb-2 mt-4 text-xs font-medium uppercase tracking-[0.14em] text-muted">Pattern</h2>
      <div className="flex items-center gap-1.5" role="group" aria-label="Pattern length in bars">
        <span className="text-xs text-muted">Length</span>
        {BAR_OPTIONS.map((b) => <button key={b} onClick={() => setBars(b)} aria-pressed={bars === b} className={`rounded-md border px-2.5 py-1 font-mono text-xs ${bars === b ? "border-white/60 bg-white/15" : "border-line2 text-muted hover:text-fg"}`}>{b} bar{b > 1 ? "s" : ""}</button>)}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        <button onClick={duplicate} disabled={bars >= MAX_BARS} title="Copy the pattern into new bars (doubles the length, up to 4 bars)" className="flex flex-col items-center gap-1 rounded-lg border border-line2 py-2 text-xs transition hover:bg-white/[0.06] disabled:opacity-35"><Copy size={15} />Duplicate</button>
        <button onClick={clear} title="Remove every drum hit and note" className="flex flex-col items-center gap-1 rounded-lg border border-line2 py-2 text-xs transition hover:bg-white/[0.06]"><Eraser size={15} />Clear all</button>
        <button onClick={resetStarter} title="Go back to the starter beat" className="flex flex-col items-center gap-1 rounded-lg border border-line2 py-2 text-xs transition hover:bg-white/[0.06]"><RotateCcw size={15} />Reset</button>
      </div>
    </section>
  );
}
