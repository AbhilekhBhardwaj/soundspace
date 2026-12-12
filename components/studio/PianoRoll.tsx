"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Lock, LockOpen } from "lucide-react";
import { BASS_PRESETS, LEAD_PRESETS, SCALE_IDS, STEPS_PER_BAR, TRACK_META, type Note } from "@/lib/music/types";
import { BASS_RANGE, MELODY_RANGE, SCALES, isBlackKey, isInScale, isRoot, midiToName, pitchRows } from "@/lib/music/scales";
import { BASS_SOUNDS, LEAD_SOUNDS } from "@/lib/audio/sounds";
import { noteAt } from "@/lib/music/pattern";
import { useStudio } from "@/store/studio";
import { Slider } from "./ui";
import { Playhead } from "./DrumGrid";
import { getEngine } from "./engine";

const ROW_H = 24;
const COL_W = 34;
const KEYS_W = 56;

const NoteBlock = memo(function NoteBlock({ n, row, total, color }: { n: Note; row: number; total: number; color: string }) {
  return (
    <div className="pointer-events-none absolute z-[5] rounded-[4px]" data-testid="note"
      style={{ left: `${(n.step / total) * 100}%`, width: `${(n.len / total) * 100}%`, top: row * ROW_H + 2, height: ROW_H - 4, padding: "0 1px" }}>
      <div className="h-full w-full rounded-[4px]" style={{ background: color, boxShadow: `0 0 12px -2px ${color}aa, inset 0 1px 0 rgba(255,255,255,.4)` }} />
    </div>
  );
});

const LENGTHS = [{ v: 1, label: "1/16" }, { v: 2, label: "1/8" }, { v: 4, label: "1/4" }, { v: 8, label: "1/2" }];

export function PianoRoll({ track }: { track: "bass" | "melody" }) {
  const meta = TRACK_META[track];
  const project = useStudio((s) => s.project);
  const notes = project[track];
  const mix = project.mix[track];
  const scale = project.scale;
  const total = project.bars * STEPS_PER_BAR;
  const scaleLock = useStudio((s) => s.scaleLock);
  const noteLen = useStudio((s) => s.noteLen);
  const setView = useStudio((s) => s.setView);
  const toggleNote = useStudio((s) => s.toggleNote);
  const setScale = useStudio((s) => s.setScale);
  const setScaleLock = useStudio((s) => s.setScaleLock);
  const setNoteLen = useStudio((s) => s.setNoteLen);
  const setMix = useStudio((s) => s.setMix);
  const toggleMute = useStudio((s) => s.toggleMute);
  const toggleSolo = useStudio((s) => s.toggleSolo);
  const clearTrack = useStudio((s) => s.clearTrack);
  const setBassPreset = useStudio((s) => s.setBassPreset);
  const setLeadPreset = useStudio((s) => s.setLeadPreset);
  const range = track === "bass" ? BASS_RANGE : MELODY_RANGE;
  const rows = useMemo(() => pitchRows(range, scale, scaleLock), [range, scale, scaleLock]);
  const rowOf = useMemo(() => new Map(rows.map((m, i) => [m, i])), [rows]);
  const [cursor, setCursor] = useState<{ step: number; row: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ notes, rows });
  useEffect(() => { latest.current = { notes, rows }; });
  // When switching track, scroll the roll so the existing notes are in view.
  useEffect(() => {
    const { notes: ns, rows: rs } = latest.current;
    const el = scrollRef.current;
    if (!el) return;
    const idx = ns.length ? ns.map((n) => rs.indexOf(n.pitch)).filter((i) => i >= 0) : [Math.floor(rs.length / 2)];
    const mid = idx.length ? (Math.min(...idx) + Math.max(...idx)) / 2 : rs.length / 2;
    el.scrollTop = Math.max(0, mid * ROW_H - el.clientHeight / 2);
  }, [track]);
  const visibleNotes = notes.filter((n) => rowOf.has(n.pitch));
  const hidden = notes.length - visibleNotes.length;

  const place = (step: number, row: number) => {
    const pitch = rows[row];
    if (pitch === undefined || step < 0 || step >= total) return;
    const existing = noteAt(notes, step, pitch);
    toggleNote(track, step, pitch);
    if (!existing) void getEngine().audition(track, pitch).catch(() => {});
  };

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label={`${meta.label} piano roll`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2">
        <div role="tablist" aria-label="Instrument track" className="flex rounded-lg border border-line2 p-0.5">
          {(["bass", "melody"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={track === t} onClick={() => setView(t)} className={`rounded-md px-3 py-1 text-sm ${track === t ? "text-black" : "text-muted hover:text-fg"}`} style={track === t ? { background: TRACK_META[t].color } : undefined}>{TRACK_META[t].label}</button>
          ))}
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Scale">
          {SCALE_IDS.map((id) => (
            <button key={id} onClick={() => setScale(id)} aria-pressed={scale === id} title={`${SCALES[id].label}: ${SCALES[id].blurb}`} className={`rounded-md border px-2 py-1 text-xs ${scale === id ? "border-violet/70 bg-violet/20 text-violet" : "border-line2 text-muted hover:text-fg"}`}>{SCALES[id].label.replace(" (A minor)", "")}</button>
          ))}
          <button onClick={() => setScaleLock(!scaleLock)} aria-pressed={scaleLock} title={scaleLock ? "Scale lock on: only notes that fit the scale are shown, so everything sounds good" : "Scale lock off: all notes shown. Notes outside the scale may sound clashing"} className={`ml-1 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${scaleLock ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line2 text-muted"}`}>
            {scaleLock ? <Lock size={12} /> : <LockOpen size={12} />} Scale lock
          </button>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Note length">
          <span className="text-xs text-muted">Length</span>
          {LENGTHS.map((l) => <button key={l.v} onClick={() => setNoteLen(l.v)} aria-pressed={noteLen === l.v} title={`New notes last ${l.v} step${l.v > 1 ? "s" : ""}`} className={`rounded-md border px-2 py-1 font-mono text-xs ${noteLen === l.v ? "border-white/60 bg-white/15" : "border-line2 text-muted hover:text-fg"}`}>{l.label}</button>)}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-muted">Sound
          {track === "bass"
            ? <select value={project.bassPreset} onChange={(e) => setBassPreset(e.target.value as (typeof BASS_PRESETS)[number])} className="rounded-md border border-line2 bg-panel2 px-2 py-1 text-xs text-fg">{BASS_PRESETS.map((b) => <option key={b} value={b}>{BASS_SOUNDS[b].label}</option>)}</select>
            : <select value={project.leadPreset} onChange={(e) => setLeadPreset(e.target.value as (typeof LEAD_PRESETS)[number])} className="rounded-md border border-line2 bg-panel2 px-2 py-1 text-xs text-fg">{LEAD_PRESETS.map((b) => <option key={b} value={b}>{LEAD_SOUNDS[b].label}</option>)}</select>}
        </label>
        <div className="ml-auto flex items-center gap-1.5">
          <Slider label={`${meta.label} volume`} value={mix.volume} onChange={(v) => setMix(track, { volume: v })} color={meta.color} className="w-20" />
          <button onClick={() => toggleMute(track)} aria-pressed={mix.mute} aria-label={`Mute ${meta.label}`} title={`Mute ${meta.label}`} className={`grid h-7 w-7 place-items-center rounded-md border text-[11px] font-bold ${mix.mute ? "border-amber-400/70 bg-amber-400/20 text-amber-300" : "border-line2 text-muted hover:text-fg"}`}>M</button>
          <button onClick={() => toggleSolo(track)} aria-pressed={mix.solo} aria-label={`Solo ${meta.label}`} title={`Solo ${meta.label}`} className={`grid h-7 w-7 place-items-center rounded-md border text-[11px] font-bold ${mix.solo ? "border-cyan/70 bg-cyan/20 text-cyan" : "border-line2 text-muted hover:text-fg"}`}>S</button>
          <button onClick={() => clearTrack(track)} aria-label={`Clear ${meta.label} notes`} title={`Clear ${meta.label} notes`} className="grid h-7 w-7 place-items-center rounded-md border border-line2 text-muted hover:text-fg"><Eraser size={13} /></button>
        </div>
      </div>

      <div ref={scrollRef} className="scroll-thin no-select max-h-[22rem] overflow-auto" data-testid={`roll-${track}`}>
        <div className="relative flex" style={{ minWidth: KEYS_W + total * COL_W }}>
          <div className="sticky left-0 z-20 shrink-0 border-r border-line bg-panel" style={{ width: KEYS_W }} aria-hidden="true">
            {rows.map((m) => (
              <div key={m} className={`flex items-center justify-end border-b border-white/[0.04] pr-1.5 font-mono text-[10px] ${isRoot(scale, m) ? "text-fg" : isInScale(scale, m) ? "text-muted" : "text-muted/40"}`}
                style={{ height: ROW_H, background: isBlackKey(m) ? "rgba(0,0,0,.35)" : undefined }}>
                {isRoot(scale, m) && <span className="mr-1 h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} />}{midiToName(m)}
              </div>
            ))}
          </div>
          <div ref={gridRef} tabIndex={0} role="application" aria-label={`${meta.label} note grid. Arrow keys move, Enter places or removes a note.`} className="relative flex-1 cursor-crosshair outline-none"
            style={{ height: rows.length * ROW_H, backgroundImage: `repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 1px, transparent 1px calc(100%/${total} * 4)), repeating-linear-gradient(90deg, rgba(255,255,255,.025) 0 1px, transparent 1px calc(100%/${total}))` }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const step = Math.floor(((e.clientX - r.left) / r.width) * total);
              const row = Math.floor((e.clientY - r.top) / ROW_H);
              setCursor({ step, row });
              place(step, row);
            }}
            onBlur={() => setCursor(null)}
            onKeyDown={(e) => {
              const c = cursor ?? { step: 0, row: Math.floor(rows.length / 2) };
              const mv = (ds: number, dr: number) => { e.preventDefault(); setCursor({ step: Math.max(0, Math.min(total - 1, c.step + ds)), row: Math.max(0, Math.min(rows.length - 1, c.row + dr)) }); };
              if (e.key === "ArrowRight") mv(1, 0); else if (e.key === "ArrowLeft") mv(-1, 0); else if (e.key === "ArrowUp") mv(0, -1); else if (e.key === "ArrowDown") mv(0, 1);
              else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCursor(c); place(c.step, c.row); }
            }}>
            {rows.map((m, i) => (
              <div key={m} className="pointer-events-none absolute inset-x-0 border-b border-white/[0.04]" style={{ top: i * ROW_H, height: ROW_H, background: isRoot(scale, m) ? `${meta.color}1c` : isInScale(scale, m) ? (isBlackKey(m) ? "rgba(255,255,255,.012)" : "rgba(255,255,255,.035)") : "rgba(0,0,0,.35)" }} />
            ))}
            {visibleNotes.map((n) => <NoteBlock key={`${n.step}:${n.pitch}`} n={n} row={rowOf.get(n.pitch)!} total={total} color={meta.color} />)}
            {cursor && <div className="pointer-events-none absolute z-[6] rounded-[4px] border-2 border-white/80" style={{ left: `${(cursor.step / total) * 100}%`, width: `${100 / total}%`, top: cursor.row * ROW_H, height: ROW_H }} />}
            <Playhead total={total} color="rgba(255,255,255,0.07)" />
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-xs text-muted">
        <span>{scaleLock ? `Showing only ${SCALES[scale].label} notes, so any note you click will sound good.` : "Scale lock is off: darker rows are outside the scale."}</span>
        <span className="font-mono">{notes.length} note{notes.length === 1 ? "" : "s"}{hidden > 0 ? ` (${hidden} hidden)` : ""}</span>
      </div>
    </section>
  );
}
