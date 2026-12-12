"use client";
import { useState } from "react";
import { Dices, Download, MousePointerClick, Play } from "lucide-react";
import { Dialog } from "./ui";

const STEPS = [
  { icon: Play, title: "Press play", body: "A starter beat is already loaded. Hit the big play button (or Space) and you're making music." },
  { icon: MousePointerClick, title: "Click the squares", body: "Each square is a moment in the beat. Click to turn it on or off. Pick a genre preset on the right, or press Randomize for an instant new idea." },
  { icon: Dices, title: "Add bass and melody", body: "Switch to Bass or Melody and click the grid. Scale lock keeps every note in key, so nothing can sound wrong." },
  { icon: Download, title: "Save and export", body: "Save keeps your work in this browser. Export renders a real WAV file you can use anywhere." },
];

export function Onboarding({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Dialog open={open} onClose={onClose} title="Welcome to SOUNDSPACE">
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan/25 to-magenta/25 text-cyan"><s.icon size={26} /></div>
        <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{s.body}</p>
        <div className="mt-5 flex justify-center gap-1.5" aria-hidden="true">{STEPS.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-cyan" : "w-1.5 bg-white/20"}`} />)}</div>
      </div>
      <div className="mt-6 flex justify-between">
        <button onClick={() => { setI(0); onClose(); }} className="px-3 py-2 text-sm text-muted hover:text-fg">Skip</button>
        <button data-testid="tour-next" onClick={() => { if (last) { setI(0); onClose(); } else setI(i + 1); }} className="rounded-lg bg-gradient-to-r from-cyan to-violet px-5 py-2 text-sm font-semibold text-black">{last ? "Start making music" : "Next"}</button>
      </div>
    </Dialog>
  );
}
