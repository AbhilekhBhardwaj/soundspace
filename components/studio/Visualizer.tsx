"use client";
import { useEffect, useRef } from "react";
import { AudioWaveform, BarChart3 } from "lucide-react";
import { getEngine } from "./engine";
import { useTransportState } from "./playhead";

export type VizMode = "bars" | "wave";
const BANDS = 56;

/** Draws REAL analyser data from the master output (FFT or waveform). When nothing plays it shows a flat idle line, never fake motion. */
export function Visualizer({ mode, onMode, className = "" }: { mode: VizMode; onMode: (m: VizMode) => void; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const state = useTransportState();
  useEffect(() => { modeRef.current = mode; }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const levels = new Float32Array(BANDS);
    const peaks = new Float32Array(BANDS);
    let w = 0, h = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const engine = getEngine();
      ctx.clearRect(0, 0, w, h);
      const fft = engine.getFft();
      const wave = engine.getWaveform();
      const db = engine.getLevelDb();
      canvas.dataset.level = Number.isFinite(db) ? db.toFixed(1) : "-inf";
      const grad = ctx.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, "#22d3ee"); grad.addColorStop(0.55, "#8b7bff"); grad.addColorStop(1, "#e879f9");
      if (modeRef.current === "bars") {
        const bw = w / BANDS;
        for (let i = 0; i < BANDS; i++) {
          let v = 0;
          if (fft) {
            // log-spaced bands from ~40 Hz to ~14 kHz over the 1024 FFT bins (0..22 kHz)
            const lo = Math.floor(Math.pow(1024, (i / BANDS) * 0.93 + 0.07) * 0.9);
            const hi = Math.max(lo + 1, Math.floor(Math.pow(1024, ((i + 1) / BANDS) * 0.93 + 0.07) * 0.9));
            let m = -140;
            for (let k = lo; k < Math.min(hi, fft.length); k++) if (fft[k] > m) m = fft[k];
            v = Math.max(0, Math.min(1, (m + 95) / 70));
          }
          levels[i] = v > levels[i] ? v : levels[i] * 0.88 + v * 0.12;
          peaks[i] = Math.max(levels[i], peaks[i] - 0.012);
          const bh = Math.max(2, levels[i] * (h - 6));
          ctx.fillStyle = grad;
          ctx.globalAlpha = 0.35 + levels[i] * 0.65;
          ctx.beginPath(); ctx.roundRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh, 2); ctx.fill();
          ctx.globalAlpha = 0.9; ctx.fillStyle = "#fff";
          if (peaks[i] > 0.04) ctx.fillRect(i * bw + 1, h - peaks[i] * (h - 6) - 3, Math.max(1, bw - 2), 1.5);
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.lineWidth = 2; ctx.strokeStyle = grad; ctx.shadowColor = "#22d3ee"; ctx.shadowBlur = 8;
        ctx.beginPath();
        const n = wave ? wave.length : 0;
        if (!wave || n === 0) { ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); }
        else for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * w; const y = h / 2 - wave[i] * (h / 2 - 4); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.stroke(); ctx.shadowBlur = 0;
      }
    };
    draw();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <section className={`overflow-hidden rounded-xl border border-line bg-panel ${className}`} aria-label="Audio visualizer">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className={`h-2 w-2 rounded-full ${state === "playing" ? "bg-cyan pulse" : "bg-white/20"}`} aria-hidden="true" />
          <span data-testid="viz-state">{state === "playing" ? "LIVE" : state === "paused" ? "PAUSED" : "IDLE"}</span>
        </div>
        <div className="flex rounded-md border border-line2 p-0.5" role="group" aria-label="Visualizer mode">
          <button onClick={() => onMode("bars")} aria-pressed={mode === "bars"} title="Frequency spectrum" aria-label="Frequency spectrum" className={`grid h-6 w-7 place-items-center rounded ${mode === "bars" ? "bg-white/15" : "text-muted"}`}><BarChart3 size={14} /></button>
          <button onClick={() => onMode("wave")} aria-pressed={mode === "wave"} title="Waveform" aria-label="Waveform" className={`grid h-6 w-7 place-items-center rounded ${mode === "wave" ? "bg-white/15" : "text-muted"}`}><AudioWaveform size={14} /></button>
        </div>
      </div>
      <canvas ref={canvasRef} data-testid="visualizer" className="block h-36 w-full lg:h-44" role="img" aria-label={`${mode === "bars" ? "Frequency spectrum" : "Waveform"} of the audio output`} />
    </section>
  );
}
