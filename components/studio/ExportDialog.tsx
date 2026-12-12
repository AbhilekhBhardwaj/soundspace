"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Loader2 } from "lucide-react";
import { Dialog } from "./ui";
import { useStudio } from "@/store/studio";
import { EXPORT_TAIL_SECONDS, exportDuration, renderProjectToWav, safeFileName, type ExportStage } from "@/lib/audio/render";
import { inspectWav, type WavInfo } from "@/lib/audio/wav";
import { getEngine } from "./engine";

const STAGE_TEXT: Record<ExportStage, string> = { preparing: "Preparing…", rendering: "Rendering audio…", encoding: "Encoding WAV…", done: "Done" };

export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const project = useStudio((s) => s.project);
  const [loops, setLoops] = useState(2);
  const [stage, setStage] = useState<ExportStage | null>(null);
  const [frac, setFrac] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ info: WavInfo; name: string; bytes: number; url: string } | null>(null);
  const urlRef = useRef<string | null>(null);
  const busy = stage !== null && stage !== "done";
  const seconds = exportDuration(project, loops);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const run = async () => {
    setError(null); setResult(null); setStage("preparing"); setFrac(0);
    // Offline rendering temporarily swaps Tone's global context, so live playback is stopped first.
    getEngine().stop();
    try {
      const { wav } = await renderProjectToWav(project, loops, (s, f) => { setStage(s); if (f !== undefined) setFrac(f); });
      const info = inspectWav(wav);
      if (!info.valid) throw new Error(info.error ?? "The rendered file is not a valid WAV.");
      const blob = new Blob([wav], { type: "audio/wav" });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(blob); urlRef.current = url;
      const name = `${safeFileName(project.name)}-${project.bpm}bpm.wav`;
      const a = document.createElement("a"); a.href = url; a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setResult({ info, name, bytes: wav.byteLength, url });
      setStage("done");
    } catch (e) {
      setStage(null);
      setError(e instanceof Error ? e.message : "Export failed. Please try again.");
    }
  };
  const silent = result && result.info.rms < 0.0005;
  return (
    <Dialog open={open} onClose={() => { if (!busy) onClose(); }} title="Export WAV">
      <p className="text-sm text-muted">Renders your composition exactly as it sounds: all tracks, volumes, mute/solo, swing and master level. The metronome is not included.</p>
      <div className="mt-4" role="group" aria-label="Number of loops">
        <div className="mb-1.5 text-xs text-muted">Repeat the pattern</div>
        <div className="flex gap-1.5">
          {[1, 2, 4, 8].map((n) => <button key={n} disabled={busy} onClick={() => setLoops(n)} aria-pressed={loops === n} className={`flex-1 rounded-lg border py-2 text-sm ${loops === n ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line2 text-muted hover:text-fg"}`}>{n}×</button>)}
        </div>
        <p className="mt-2 text-xs text-muted" data-testid="export-estimate">{project.bars} bar{project.bars > 1 ? "s" : ""} × {loops} at {project.bpm} BPM ≈ {seconds.toFixed(1)} s including a {EXPORT_TAIL_SECONDS} s tail · stereo 44.1 kHz 16-bit · about {((seconds * 44100 * 4) / 1048576).toFixed(1)} MB</p>
      </div>
      {busy && (
        <div className="mt-4" role="status" aria-live="polite" data-testid="export-progress">
          <div className="mb-1 flex items-center gap-2 text-sm"><Loader2 size={14} className="animate-spin" />{STAGE_TEXT[stage!]}</div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan to-magenta transition-all" style={{ width: `${Math.round(frac * 100)}%` }} /></div>
        </div>
      )}
      {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-sm text-red-200"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{error}</p>}
      {result && (
        <div className="mt-4 rounded-lg border border-cyan/30 bg-cyan/[0.06] px-3 py-3 text-sm" data-testid="export-result">
          <div className="flex items-center gap-2 font-medium text-cyan"><CheckCircle2 size={16} /> Exported {result.name}</div>
          <p className="mt-1 text-xs text-muted">Verified valid WAV: {result.info.channels} ch · {result.info.sampleRate} Hz · {result.info.bitsPerSample}-bit · {result.info.durationSec.toFixed(2)} s · {(result.bytes / 1048576).toFixed(2)} MB · peak {(20 * Math.log10(Math.max(result.info.peak, 1e-6))).toFixed(1)} dBFS</p>
          {silent && <p className="mt-1 text-xs text-amber-300">This file is silent. Check that no tracks are muted and that at least one note or step is on.</p>}
          <a href={result.url} download={result.name} className="mt-2 inline-flex items-center gap-1.5 text-xs text-cyan underline">Download again</a>
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} disabled={busy} className="rounded-lg border border-line2 px-4 py-2 text-sm disabled:opacity-40">Close</button>
        <button onClick={run} disabled={busy} data-testid="export-run" className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-cyan to-violet px-4 py-2 text-sm font-semibold text-black disabled:opacity-60"><Download size={15} /> {result ? "Export again" : "Export WAV"}</button>
      </div>
    </Dialog>
  );
}
