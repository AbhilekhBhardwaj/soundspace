import { z } from "zod";
import type { Project } from "@/lib/music/types";
import { parseProject } from "@/lib/music/validate";
import { GENRE_LIST, makeProject } from "@/lib/music/presets";

export const LIBRARY_KEY = "soundspace:library:v1";
export const SETTINGS_KEY = "soundspace:settings:v1";
export const MAX_SAVED = 50;

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface SavedProject { id: string; name: string; savedAt: string; project: Project }

const entrySchema = z.object({ id: z.string().min(1).max(80), name: z.string().catch("Untitled"), savedAt: z.string().catch(""), project: z.unknown() });

/** Reads the library defensively: corrupt JSON gives []; invalid entries are dropped, repairable ones are repaired. */
export function parseLibrary(raw: string | null): SavedProject[] {
  if (!raw) return [];
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  const out: SavedProject[] = [];
  for (const item of data) {
    const e = entrySchema.safeParse(item);
    if (!e.success || seen.has(e.data.id)) continue;
    const project = parseProject(e.data.project);
    if (!project) continue;
    seen.add(e.data.id);
    out.push({ id: e.data.id, name: (e.data.name.trim() || project.name).slice(0, 60), savedAt: e.data.savedAt, project: { ...project, name: (e.data.name.trim() || project.name).slice(0, 60) } });
  }
  return out.sort((a, b) => b.savedAt.localeCompare(a.savedAt)).slice(0, MAX_SAVED);
}

export function loadLibrary(storage: StorageLike | null): SavedProject[] {
  try { return storage ? parseLibrary(storage.getItem(LIBRARY_KEY)) : []; } catch { return []; }
}
function write(storage: StorageLike | null, list: SavedProject[]): boolean {
  if (!storage) return false;
  try { storage.setItem(LIBRARY_KEY, JSON.stringify(list.slice(0, MAX_SAVED))); return true; } catch { return false; }
}
export const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

/** Saves (or overwrites when `id` is given and exists). Returns the id and whether persisting worked. */
export function saveProject(storage: StorageLike | null, project: Project, id?: string | null, now = new Date()): { id: string; ok: boolean } {
  const list = loadLibrary(storage);
  const useId = id && list.some((p) => p.id === id) ? id : newId();
  const entry: SavedProject = { id: useId, name: project.name, savedAt: now.toISOString(), project };
  const ok = write(storage, [entry, ...list.filter((p) => p.id !== useId)]);
  return { id: useId, ok };
}
export function renameProject(storage: StorageLike | null, id: string, name: string): boolean {
  const n = name.trim().slice(0, 60);
  if (!n) return false;
  return write(storage, loadLibrary(storage).map((p) => (p.id === id ? { ...p, name: n, project: { ...p.project, name: n } } : p)));
}
export function duplicateProject(storage: StorageLike | null, id: string, now = new Date()): string | null {
  const list = loadLibrary(storage);
  const src = list.find((p) => p.id === id);
  if (!src) return null;
  const copyId = newId();
  const name = `${src.name} (copy)`.slice(0, 60);
  return write(storage, [{ id: copyId, name, savedAt: now.toISOString(), project: { ...src.project, name } }, ...list]) ? copyId : null;
}
export function deleteProject(storage: StorageLike | null, id: string): boolean {
  return write(storage, loadLibrary(storage).filter((p) => p.id !== id));
}

/** Built-in examples: one real, working composition per genre. Never stored, never deletable. */
export const EXAMPLES = GENRE_LIST.map((g) => ({ id: `example-${g.id}`, name: `${g.label}: ${g.blurb}`, project: makeProject(g.id, `${g.label} example`) }));

export interface Settings { onboarded: boolean; metronomeVolume: number; visualizer: "bars" | "wave" }
export const DEFAULT_SETTINGS: Settings = { onboarded: false, metronomeVolume: 0.5, visualizer: "bars" };
export function loadSettings(storage: StorageLike | null): Settings {
  try {
    const raw = storage?.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = z.object({ onboarded: z.boolean().catch(false), metronomeVolume: z.number().min(0).max(1).catch(0.5), visualizer: z.enum(["bars", "wave"]).catch("bars") }).safeParse(JSON.parse(raw));
    return p.success ? p.data : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}
export function saveSettings(storage: StorageLike | null, s: Settings) { try { storage?.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
