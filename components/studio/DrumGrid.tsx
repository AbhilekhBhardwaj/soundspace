"use client";
import { memo, useCallback, useEffect, useRef } from "react";
import { Eraser } from "lucide-react";
import { DRUM_IDS, STEPS_PER_BAR, TRACK_META, type DrumId, type TrackMix } from "@/lib/music/types";
import { useStudio } from "@/store/studio";
import { Slider } from "./ui";
import { useStepCallback } from "./playhead";

export const Playhead = memo(function Playhead({ total, color = "rgba(255,255,255,0.10)" }: { total: number; color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useCallback((step: number) => {
    const el = ref.current;
    if (!el) return;
    if (step < 0) { el.style.opacity = "0"; return; }
    el.style.opacity = "1";
    el.style.transform = `translateX(${step * 100}%)`;
  }, []);
  useStepCallback(cb);
  return <div ref={ref} aria-hidden="true" data-testid="playhead" className="pointer-events-none absolute inset-y-0 left-0 z-10 opacity-0" style={{ width: `${100 / total}%`, background: color, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18)" }} />;
});

const Cell = memo(function Cell({ on, step, color, label }: { on: boolean; step: number; color: string; label: string }) {
  const beat = Math.floor((step % STEPS_PER_BAR) / 4) % 2 === 0;
  return (
    <div className="flex-1 p-[1.5px]" style={{ flexBasis: 0 }}>
      <button type="button" data-step={step} aria-pressed={on} aria-label={label}
        className={`h-full min-h-9 w-full rounded-[5px] border transition-[background,box-shadow,transform] duration-75 active:scale-95 ${on ? "border-transparent" : beat ? "border-white/[0.07] bg-white/[0.045] hover:bg-white/10" : "border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.08]"}`}
        style={on ? { background: color, boxShadow: `0 0 14px -2px ${color}99, inset 0 1px 0 rgba(255,255,255,.35)` } : undefined} />
    </div>
  );
});

const DrumRow = memo(function DrumRow({ id, steps, mix, anySolo }: { id: DrumId; steps: boolean[]; mix: TrackMix; anySolo: boolean }) {
  const meta = TRACK_META[id];
  const toggle = useStudio((s) => s.toggleStep);
  const setStep = useStudio((s) => s.setStep);
  const toggleMute = useStudio((s) => s.toggleMute);
  const toggleSolo = useStudio((s) => s.toggleSolo);
  const setMix = useStudio((s) => s.setMix);
  const clearTrack = useStudio((s) => s.clearTrack);
  const paint = useRef<{ on: boolean; key: string } | null>(null);
  const silenced = anySolo ? !mix.solo : mix.mute;

  useEffect(() => {
    const up = () => { paint.current = null; };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, []);

  const stepOf = (t: EventTarget | null) => { const b = (t as HTMLElement | null)?.closest?.("[data-step]") as HTMLElement | null; return b ? Number(b.dataset.step) : null; };
  return (
    <div className="flex items-stretch gap-0">
      <div className="sticky left-0 z-20 flex w-[9.5rem] shrink-0 items-center gap-1.5 border-r border-line bg-panel py-1 pl-2 pr-2 sm:w-52">
        <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: meta.color, opacity: silenced ? 0.3 : 1 }} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className={`truncate text-[13px] font-medium ${silenced ? "text-muted" : ""}`}>{meta.label}</div>
          <Slider label={`${meta.label} volume`} value={mix.volume} onChange={(v) => setMix(id, { volume: v })} color={meta.color} className="w-full" />
        </div>
        <button type="button" onClick={() => toggleMute(id)} aria-pressed={mix.mute} title={`Mute ${meta.label}`} aria-label={`Mute ${meta.label}`} className={`grid h-7 w-7 place-items-center rounded-md border text-[11px] font-bold ${mix.mute ? "border-amber-400/70 bg-amber-400/20 text-amber-300" : "border-line2 text-muted hover:text-fg"}`}>M</button>
        <button type="button" onClick={() => toggleSolo(id)} aria-pressed={mix.solo} title={`Solo ${meta.label}`} aria-label={`Solo ${meta.label}`} className={`grid h-7 w-7 place-items-center rounded-md border text-[11px] font-bold ${mix.solo ? "border-cyan/70 bg-cyan/20 text-cyan" : "border-line2 text-muted hover:text-fg"}`}>S</button>
        <button type="button" onClick={() => clearTrack(id)} title={`Clear ${meta.label}`} aria-label={`Clear ${meta.label}`} className="hidden h-7 w-7 place-items-center rounded-md text-muted hover:text-fg lg:grid"><Eraser size={13} /></button>
      </div>
      <div className={`flex flex-1 py-1 pl-2 pr-2 ${silenced ? "opacity-45" : ""}`} style={{ minWidth: `${steps.length * 34}px` }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          const s = stepOf(e.target); if (s === null) return;
          const on = !steps[s]; paint.current = { on, key: `paint:${id}:${e.timeStamp}` };
          setStep(id, s, on, paint.current.key);
        }}
        onPointerOver={(e) => {
          if (!paint.current || e.pointerType !== "mouse") return;
          const s = stepOf(e.target); if (s !== null) setStep(id, s, paint.current.on, paint.current.key);
        }}
        onClick={(e) => {
          // Mouse is handled on pointerdown (to support drag-painting); touch and keyboard toggle here.
          if ((e.nativeEvent as PointerEvent).pointerType === "mouse") return;
          const s = stepOf(e.target); if (s !== null) toggle(id, s);
        }}>
        {steps.map((on, i) => <Cell key={i} on={on} step={i} color={meta.color} label={`${meta.label} step ${i + 1}${on ? " on" : " off"}`} />)}
      </div>
    </div>
  );
});

export function DrumGrid() {
  const drums = useStudio((s) => s.project.drums);
  const mix = useStudio((s) => s.project.mix);
  const bars = useStudio((s) => s.project.bars);
  const total = bars * STEPS_PER_BAR;
  const anySolo = Object.values(mix).some((m) => m.solo);
  return (
    <div className="scroll-thin no-select overflow-x-auto rounded-xl border border-line bg-panel" role="group" aria-label="Drum step sequencer" data-testid="drum-grid">
      <div className="relative" style={{ minWidth: `calc(9.5rem + ${total * 34}px)` }}>
        <div className="flex border-b border-line text-[10px] text-muted">
          <div className="sticky left-0 z-20 w-[9.5rem] shrink-0 border-r border-line bg-panel px-3 py-1.5 sm:w-52">DRUMS</div>
          <div className="relative flex flex-1 pl-2 pr-2">
            {Array.from({ length: total }, (_, i) => <div key={i} className={`flex-1 py-1.5 text-center font-mono ${i % STEPS_PER_BAR === 0 ? "text-fg/80" : ""}`}>{i % 4 === 0 ? (i % STEPS_PER_BAR === 0 ? `${i / STEPS_PER_BAR + 1}` : `${(i % STEPS_PER_BAR) / 4 + 1}`) : "·"}</div>)}
          </div>
        </div>
        <div className="relative">
          {DRUM_IDS.map((id) => <DrumRow key={id} id={id} steps={drums[id]} mix={mix[id]} anySolo={anySolo} />)}
          {/* The playhead sits over the step area only (right of the sticky 9.5rem/13rem header, inside the 0.5rem padding). */}
          <div className="pointer-events-none absolute inset-y-0 left-[10rem] right-2 z-10 sm:left-[13.5rem]"><div className="relative h-full w-full"><Playhead total={total} /></div></div>
        </div>
      </div>
    </div>
  );
}
