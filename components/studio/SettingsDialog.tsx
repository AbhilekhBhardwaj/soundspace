"use client";
import { Dialog, Slider } from "./ui";
import type { Settings } from "@/lib/storage/library";

export const SHORTCUTS: [string, string][] = [
  ["Space", "Play / pause"], ["Esc", "Stop"], ["Ctrl/Cmd + Z", "Undo"], ["Ctrl/Cmd + Shift + Z or Ctrl + Y", "Redo"], ["Ctrl/Cmd + S", "Save"],
  ["M", "Metronome on/off"], ["R", "Randomize pattern"], ["[  and  ]", "BPM -1 / +1 (hold Shift for 5)"], ["Arrow keys + Enter", "Move and place notes in the piano roll"],
];

export function SettingsDialog({ open, onClose, settings, onChange, onTour }: { open: boolean; onClose: () => void; settings: Settings; onChange: (s: Settings) => void; onTour: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Settings">
      <div className="space-y-5 text-sm">
        <label className="block"><div className="mb-1 flex justify-between"><span>Metronome volume</span><span className="font-mono text-muted">{Math.round(settings.metronomeVolume * 100)}</span></div>
          <Slider label="Metronome volume" value={settings.metronomeVolume} onChange={(v) => onChange({ ...settings, metronomeVolume: v })} className="w-full" /></label>
        <div><div className="mb-1.5">Visualizer</div>
          <div className="flex gap-1.5">{(["bars", "wave"] as const).map((m) => <button key={m} onClick={() => onChange({ ...settings, visualizer: m })} aria-pressed={settings.visualizer === m} className={`flex-1 rounded-lg border py-2 ${settings.visualizer === m ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line2 text-muted"}`}>{m === "bars" ? "Spectrum bars" : "Waveform"}</button>)}</div></div>
        <button onClick={() => { onClose(); onTour(); }} className="w-full rounded-lg border border-line2 py-2 hover:bg-white/5">Show the quick tour again</button>
        <div><div className="mb-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted">Keyboard shortcuts</div>
          <dl className="divide-y divide-line rounded-lg border border-line">{SHORTCUTS.map(([k, d]) => <div key={k} className="flex items-center justify-between gap-3 px-3 py-1.5"><dt className="font-mono text-xs text-cyan">{k}</dt><dd className="text-right text-muted">{d}</dd></div>)}</dl></div>
      </div>
    </Dialog>
  );
}
