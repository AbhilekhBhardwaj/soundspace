"use client";
import { useEffect, useRef, useState } from "react";
import { Metronome, Minus, Pause, Play, Plus, Redo2, Square, Undo2 } from "lucide-react";
import { MAX_BPM, MIN_BPM, STEPS_PER_BAR } from "@/lib/music/types";
import { useStudio, clampBpm } from "@/store/studio";
import { IconButton, Slider } from "./ui";
import { getEngine } from "./engine";
import { useStep, useTransportState } from "./playhead";

export const BPM_PRESETS = [70, 90, 110, 124, 128, 140, 160, 174];

function Position() {
  const step = useStep();
  const state = useTransportState();
  const s = state === "stopped" || step < 0 ? 0 : step;
  const bar = Math.floor(s / STEPS_PER_BAR) + 1, beat = Math.floor((s % STEPS_PER_BAR) / 4) + 1, sub = (s % 4) + 1;
  return <div className="rounded-lg border border-line2 bg-black/30 px-3 py-1 text-center font-mono" title="Position: bar · beat · step" data-testid="position"><div className="text-[9px] leading-none text-muted">BAR · BEAT · STEP</div><div className="text-base leading-tight tabular-nums">{bar}·{beat}·{sub}</div></div>;
}

function LevelMeter() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = ref.current; if (!el) return;
      const db = getEngine().getLevelDb();
      const f = Number.isFinite(db) ? Math.max(0, Math.min(1, (db + 60) / 60)) : 0;
      el.style.width = `${f * 100}%`;
      el.dataset.db = Number.isFinite(db) ? db.toFixed(1) : "-inf";
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="hidden w-24 sm:block" title="Output level" aria-label="Output level meter" role="img">
      <div className="text-[9px] leading-none text-muted">LEVEL</div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10"><div ref={ref} data-testid="level" className="h-full rounded-full bg-gradient-to-r from-cyan via-violet to-magenta" style={{ width: 0 }} /></div>
    </div>
  );
}

export function Transport({ onError }: { onError: (m: string) => void }) {
  const bpm = useStudio((s) => s.project.bpm);
  const swing = useStudio((s) => s.project.swing);
  const master = useStudio((s) => s.project.masterVolume);
  const metronome = useStudio((s) => s.metronome);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const { setBpm, setSwing, setMaster, setMetronome, undo, redo } = useStudio.getState();
  const state = useTransportState();
  const [draft, setDraft] = useState<string | null>(null);
  const taps = useRef<number[]>([]);

  const toggle = async () => {
    try { const e = getEngine(); if (e.state === "playing") e.pause(); else await e.play(); }
    catch { onError("Audio could not start. Check that your browser allows sound for this page."); }
  };
  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    if (taps.current.length >= 3) { const t = taps.current; const avg = (t[t.length - 1] - t[0]) / (t.length - 1); setBpm(60000 / avg); }
  };
  const commit = () => { if (draft !== null) { const n = Number(draft); if (Number.isFinite(n) && draft.trim() !== "") setBpm(clampBpm(n)); setDraft(null); } };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-panel px-3 py-2.5" role="toolbar" aria-label="Transport">
      <div className="flex items-center gap-2">
        <button type="button" onClick={toggle} data-testid="play" aria-label={state === "playing" ? "Pause" : "Play"} title={state === "playing" ? "Pause (Space)" : "Play (Space)"}
          className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-cyan to-violet text-black shadow-[0_0_24px_-4px_var(--cyan)] transition hover:brightness-110 active:scale-95">
          {state === "playing" ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
        </button>
        <IconButton label="Stop (Esc)" onClick={() => getEngine().stop()} disabled={state === "stopped"} className="h-11 w-11"><Square size={16} fill="currentColor" /></IconButton>
        <Position />
      </div>

      <div className="flex items-center gap-1.5" role="group" aria-label="Tempo">
        <IconButton label="Decrease BPM ([)" onClick={() => setBpm(bpm - 1)}><Minus size={14} /></IconButton>
        <div className="text-center">
          <input aria-label="BPM" data-testid="bpm" inputMode="numeric" value={draft ?? String(bpm)} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(null); }}
            className="w-14 rounded-md border border-line2 bg-black/30 py-1 text-center font-mono text-lg tabular-nums" />
          <div className="text-[9px] leading-none text-muted">BPM {MIN_BPM}-{MAX_BPM}</div>
        </div>
        <IconButton label="Increase BPM (])" onClick={() => setBpm(bpm + 1)}><Plus size={14} /></IconButton>
        <select aria-label="BPM presets" title="Tempo presets" value="" onChange={(e) => { if (e.target.value) setBpm(Number(e.target.value)); }} className="h-9 rounded-lg border border-line2 bg-panel2 px-1.5 text-xs text-muted">
          <option value="">Presets</option>{BPM_PRESETS.map((b) => <option key={b} value={b}>{b} BPM</option>)}
        </select>
        <IconButton label="Tap tempo: tap 3 or more times" onClick={tap} className="hidden sm:inline-flex"><span className="text-xs">Tap</span></IconButton>
      </div>

      <label className="flex items-center gap-2 text-xs text-muted" title="Swing delays every second 16th note for a shuffled groove">
        <span className="w-9">Swing</span><Slider label="Swing" value={swing} onChange={setSwing} color="var(--violet)" className="w-20" /><span className="w-8 font-mono tabular-nums text-fg/80">{Math.round(swing * 100)}%</span>
      </label>
      <label className="flex items-center gap-2 text-xs text-muted">
        <span className="w-9">Master</span><Slider label="Master volume" value={master} onChange={setMaster} className="w-24" /><span className="w-8 font-mono tabular-nums text-fg/80">{Math.round(master * 100)}</span>
      </label>
      <LevelMeter />
      <div className="ml-auto flex items-center gap-1.5">
        <IconButton label="Metronome (M)" active={metronome} onClick={() => setMetronome(!metronome)}><Metronome size={16} /></IconButton>
        <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}><Undo2 size={16} /></IconButton>
        <IconButton label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}><Redo2 size={16} /></IconButton>
      </div>
    </div>
  );
}
