"use client";
import { memo, useEffect, useId, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

export function Slider({ value, onChange, min = 0, max = 1, step = 0.01, label, color = "var(--cyan)", className = "", disabled }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; color?: string; className?: string; disabled?: boolean }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <input type="range" aria-label={label} title={label} min={min} max={max} step={step} value={value} disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))} className={className} style={{ ["--c" as string]: color, ["--p" as string]: `${pct}%` }} />
  );
}

export const IconButton = memo(function IconButton({ label, onClick, children, active, disabled, className = "", tone }: { label: string; onClick?: () => void; children: React.ReactNode; active?: boolean; disabled?: boolean; className?: string; tone?: string }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} onClick={onClick} disabled={disabled}
      className={`inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm transition disabled:opacity-35 ${active ? "border-cyan/60 bg-cyan/15 text-cyan" : "border-line2 bg-white/[0.03] text-fg/90 hover:border-white/30 hover:bg-white/[0.07]"} ${className}`}
      style={tone ? { color: tone } : undefined}>{children}</button>
  );
});

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); prev?.focus?.(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-line2 bg-panel p-5 shadow-2xl outline-none sm:rounded-2xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
            <div className="mb-4 flex items-center justify-between"><h2 id={id} className="text-lg font-semibold">{title}</h2><IconButton label="Close" onClick={onClose}><X size={16} /></IconButton></div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toasts({ items }: { items: { id: number; text: string; tone?: "ok" | "err" }[] }) {
  return (
    <div className="pointer-events-none fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 md:bottom-6" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div key={t.id} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className={`rounded-full border px-4 py-2 text-sm shadow-xl ${t.tone === "err" ? "border-red-400/40 bg-red-950/90 text-red-200" : "border-line2 bg-panel2 text-fg"}`}>{t.text}</motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
