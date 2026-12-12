"use client";
import { useState } from "react";
import { Copy, FolderOpen, Pencil, Trash2, Check } from "lucide-react";
import { Dialog, IconButton } from "./ui";
import { EXAMPLES, type SavedProject } from "@/lib/storage/library";
import type { Project } from "@/lib/music/types";

export function ProjectsDialog({ open, onClose, items, currentId, dirty, onLoad, onRename, onDuplicate, onDelete }: {
  open: boolean; onClose: () => void; items: SavedProject[]; currentId: string | null; dirty: boolean;
  onLoad: (p: Project, id: string | null) => void; onRename: (id: string, name: string) => void; onDuplicate: (id: string) => void; onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  return (
    <Dialog open={open} onClose={onClose} title="Projects" wide>
      {dirty && <p className="mb-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">You have unsaved changes. Loading a project replaces the current one.</p>}
      <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted">Saved on this device ({items.length})</h3>
      {items.length === 0 ? <p className="mb-4 rounded-lg border border-dashed border-line2 px-3 py-4 text-sm text-muted">Nothing saved yet. Press Save to keep your music in this browser.</p> : (
        <ul className="mb-5 divide-y divide-line overflow-hidden rounded-xl border border-line" data-testid="saved-list">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-2 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                {editing === it.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); onRename(it.id, name); setEditing(null); }} className="flex gap-1.5">
                    <input autoFocus aria-label="Project name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="min-w-0 flex-1 rounded-md border border-line2 bg-black/30 px-2 py-1 text-sm" />
                    <IconButton label="Save name" onClick={() => { onRename(it.id, name); setEditing(null); }}><Check size={14} /></IconButton>
                  </form>
                ) : (<>
                  <div className="truncate text-sm font-medium">{it.name}{it.id === currentId && <span className="ml-2 rounded bg-cyan/15 px-1.5 py-0.5 text-[10px] text-cyan">OPEN</span>}</div>
                  <div className="text-xs text-muted">{it.project.bpm} BPM · {new Date(it.savedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</div>
                </>)}
              </div>
              <IconButton label={`Load ${it.name}`} onClick={() => { onLoad(it.project, it.id); onClose(); }}><FolderOpen size={15} /><span className="hidden text-xs sm:inline">Load</span></IconButton>
              <IconButton label={`Rename ${it.name}`} onClick={() => { setEditing(it.id); setName(it.name); }}><Pencil size={14} /></IconButton>
              <IconButton label={`Duplicate ${it.name}`} onClick={() => onDuplicate(it.id)}><Copy size={14} /></IconButton>
              {confirmDel === it.id
                ? <IconButton label={`Confirm delete ${it.name}`} onClick={() => { onDelete(it.id); setConfirmDel(null); }} className="border-red-400/60 bg-red-500/20 text-red-300"><span className="text-xs">Delete?</span></IconButton>
                : <IconButton label={`Delete ${it.name}`} onClick={() => setConfirmDel(it.id)}><Trash2 size={14} /></IconButton>}
            </li>
          ))}
        </ul>
      )}
      <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted">Example compositions</h3>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {EXAMPLES.map((ex) => (
          <li key={ex.id}><button onClick={() => { onLoad(ex.project, null); onClose(); }} className="w-full rounded-lg border border-line2 px-3 py-2 text-left transition hover:border-white/30 hover:bg-white/[0.05]"><div className="text-sm font-medium">{ex.name}</div><div className="text-xs text-muted">{ex.project.bpm} BPM</div></button></li>
        ))}
      </ul>
    </Dialog>
  );
}
