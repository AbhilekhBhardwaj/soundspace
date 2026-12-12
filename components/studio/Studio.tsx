"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AudioLines, Download, FolderOpen, HelpCircle, Save, Settings as SettingsIcon, SlidersHorizontal, Drum, Piano, Music2 } from "lucide-react";
import { useStudio, type View } from "@/store/studio";
import { DEFAULT_SETTINGS, deleteProject, duplicateProject, loadLibrary, loadSettings, renameProject, saveProject, saveSettings, type SavedProject, type Settings } from "@/lib/storage/library";
import type { Project } from "@/lib/music/types";
import { DrumGrid } from "./DrumGrid";
import { PianoRoll } from "./PianoRoll";
import { Transport } from "./Transport";
import { Visualizer } from "./Visualizer";
import { PresetPanel } from "./PresetPanel";
import { ProjectsDialog } from "./ProjectsDialog";
import { ExportDialog } from "./ExportDialog";
import { SettingsDialog } from "./SettingsDialog";
import { Onboarding } from "./Onboarding";
import { IconButton, Toasts } from "./ui";
import { disposeEngine, getEngine } from "./engine";

const ls = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

const NAV: { id: View; label: string; icon: typeof Drum }[] = [
  { id: "drums", label: "Drums", icon: Drum }, { id: "bass", label: "Bass", icon: AudioLines }, { id: "melody", label: "Melody", icon: Piano }, { id: "mix", label: "Presets", icon: SlidersHorizontal },
];

export function Studio() {
  const name = useStudio((s) => s.project.name);
  const dirty = useStudio((s) => s.dirty);
  const savedId = useStudio((s) => s.savedId);
  const view = useStudio((s) => s.view);
  const [library, setLibrary] = useState<SavedProject[]>(() => loadLibrary(ls()));
  const [settings, setSettings] = useState<Settings>(() => (typeof window === "undefined" ? DEFAULT_SETTINGS : loadSettings(ls())));
  const [dialog, setDialog] = useState<null | "projects" | "export" | "settings">(null);
  const [tour, setTour] = useState(() => (typeof window === "undefined" ? false : !loadSettings(ls()).onboarded));
  const [toasts, setToasts] = useState<{ id: number; text: string; tone?: "ok" | "err" }[]>([]);
  const toastId = useRef(0);
  const modalOpen = useRef(false);
  useEffect(() => { modalOpen.current = dialog !== null || tour; }, [dialog, tour]);

  const toast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // Keep the audio engine in sync with the project and clean it up on unmount.
  useEffect(() => {
    const unsub = useStudio.subscribe((s, prev) => {
      if (s.project !== prev.project) getEngine().setProject(s.project);
      if (s.metronome !== prev.metronome) getEngine().setMetronome(s.metronome);
    });
    return () => { unsub(); disposeEngine(); };
  }, []);
  useEffect(() => { getEngine().setClickVolume(settings.metronomeVolume); }, [settings.metronomeVolume]);

  const updateSettings = useCallback((s: Settings) => { setSettings(s); saveSettings(ls(), s); }, []);
  const closeTour = useCallback(() => { setTour(false); setSettings((s) => { const n = { ...s, onboarded: true }; saveSettings(ls(), n); return n; }); }, []);

  const save = useCallback(() => {
    const st = useStudio.getState();
    const r = saveProject(ls(), st.project, st.savedId);
    if (r.ok) { st.markSaved(r.id); setLibrary(loadLibrary(ls())); toast(`Saved "${st.project.name}"`); }
    else toast("Could not save: browser storage is unavailable or full.", "err");
  }, [toast]);

  const load = useCallback((p: Project, id: string | null) => {
    getEngine().stop();
    useStudio.getState().loadProject(p, id);
    getEngine().setProject(p);
    toast(`Loaded "${p.name}"`);
  }, [toast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      const typing = tag === "INPUT" && (t as HTMLInputElement).type !== "range" && (t as HTMLInputElement).type !== "checkbox" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable;
      const st = useStudio.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (modalOpen.current) return;
      if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); return; }
      if (typing) return;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) st.redo(); else st.undo(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); st.redo(); return; }
      if (mod || e.altKey) return;
      if (e.key === " " && t?.getAttribute("role") !== "application") {
        e.preventDefault();
        const en = getEngine();
        if (en.state === "playing") en.pause(); else void en.play().catch(() => toast("Audio could not start.", "err"));
      } else if (e.key === "Escape") getEngine().stop();
      else if (e.key.toLowerCase() === "m") st.setMetronome(!st.metronome);
      else if (e.key.toLowerCase() === "r") st.randomize();
      else if (e.key === "[" ) st.setBpm(st.project.bpm - (e.shiftKey ? 5 : 1));
      else if (e.key === "]") st.setBpm(st.project.bpm + (e.shiftKey ? 5 : 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, toast]);

  const rollTrack = view === "melody" ? "melody" : "bass";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-bg/85 px-3 py-2 backdrop-blur-md sm:gap-3">
        <div className="flex items-center gap-2 font-semibold tracking-[0.2em]" aria-label="SOUNDSPACE">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-cyan via-violet to-magenta text-black"><Music2 size={17} /></span>
          <span className="hidden text-[13px] sm:inline">SOUNDSPACE</span>
        </div>
        <div className="relative ml-1 min-w-0 flex-1 sm:max-w-xs">
          <input aria-label="Project name" data-testid="project-name" value={name} onChange={(e) => useStudio.getState().rename(e.target.value)} maxLength={60} spellCheck={false}
            className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line2 focus:border-cyan/60 focus:bg-black/30" />
          {dirty && <span className="absolute right-2 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-amber-300" title="Unsaved changes" aria-label="Unsaved changes" />}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <IconButton label="Save (Ctrl+S)" onClick={save}><Save size={16} /><span className="hidden md:inline">Save</span></IconButton>
          <IconButton label="Projects: load, rename, duplicate, delete" onClick={() => { setLibrary(loadLibrary(ls())); setDialog("projects"); }}><FolderOpen size={16} /><span className="hidden md:inline">Projects</span></IconButton>
          <IconButton label="Export WAV" onClick={() => setDialog("export")} className="border-magenta/40 text-magenta"><Download size={16} /><span className="hidden md:inline">Export</span></IconButton>
          <IconButton label="Settings and shortcuts" onClick={() => setDialog("settings")}><SettingsIcon size={16} /></IconButton>
          <IconButton label="Quick tour" onClick={() => setTour(true)} className="hidden sm:inline-flex"><HelpCircle size={16} /></IconButton>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-3 p-3 pb-24 md:pb-3">
        <Transport onError={(m) => toast(m, "err")} />
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0 space-y-3">
            <div className={view === "drums" ? "block" : "hidden lg:block"}><DrumGrid /></div>
            <div className={view === "bass" || view === "melody" ? "block" : "hidden lg:block"}><PianoRoll track={rollTrack} /></div>
          </div>
          <aside className={`min-w-0 space-y-3 ${view === "mix" ? "block" : "hidden lg:block"}`}>
            <Visualizer mode={settings.visualizer} onMode={(m) => updateSettings({ ...settings, visualizer: m })} />
            <PresetPanel />
          </aside>
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Studio sections">
        {NAV.map((n) => (
          <button key={n.id} onClick={() => useStudio.getState().setView(n.id)} aria-current={view === n.id ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] ${view === n.id ? "text-cyan" : "text-muted"}`}><n.icon size={19} />{n.label}</button>
        ))}
      </nav>

      <ProjectsDialog open={dialog === "projects"} onClose={() => setDialog(null)} items={library} currentId={savedId} dirty={dirty} onLoad={load}
        onRename={(id, n) => { renameProject(ls(), id, n); setLibrary(loadLibrary(ls())); if (useStudio.getState().savedId === id) useStudio.getState().rename(n.trim() || name); }}
        onDuplicate={(id) => { if (duplicateProject(ls(), id)) { setLibrary(loadLibrary(ls())); toast("Duplicated"); } else toast("Could not duplicate.", "err"); }}
        onDelete={(id) => { deleteProject(ls(), id); setLibrary(loadLibrary(ls())); if (useStudio.getState().savedId === id) useStudio.setState({ savedId: null, dirty: true }); toast("Deleted"); }} />
      <ExportDialog open={dialog === "export"} onClose={() => setDialog(null)} />
      <SettingsDialog open={dialog === "settings"} onClose={() => setDialog(null)} settings={settings} onChange={updateSettings} onTour={() => setTour(true)} />
      <Onboarding open={tour} onClose={closeTour} />
      <Toasts items={toasts} />
    </div>
  );
}
