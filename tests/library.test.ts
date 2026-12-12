import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, EXAMPLES, LIBRARY_KEY, MAX_SAVED, SETTINGS_KEY, deleteProject, duplicateProject, loadLibrary, loadSettings, parseLibrary, renameProject, saveProject, saveSettings, type StorageLike } from "@/lib/storage/library";
import { parseProject } from "@/lib/music/validate";
import { makeProject, makeStarter } from "@/lib/music/presets";
import { toggleNote } from "@/lib/music/pattern";

class Mem implements StorageLike {
  m = new Map<string, string>(); quota = Infinity;
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (v.length > this.quota) throw new DOMException("full", "QuotaExceededError"); this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe("save / load round-trip", () => {
  it("persists everything: bpm, swing, patterns, notes, instruments, volumes, mute/solo, genre", () => {
    const s = new Mem();
    let p = makeProject("techno", "Night drive");
    p = toggleNote(p, "melody", 7, 72, 3);
    p = { ...p, bpm: 141, swing: 0.37, masterVolume: 0.55, kit: "dusty", bassPreset: "pluck", leadPreset: "pad", scale: "pentatonic", mix: { ...p.mix, kick: { volume: 0.33, mute: true, solo: false }, hatC: { volume: 0.9, mute: false, solo: true } } };
    const { id, ok } = saveProject(s, p);
    expect(ok).toBe(true);
    const [back] = loadLibrary(s);
    expect(back.id).toBe(id); expect(back.project).toEqual(p);
  });
  it("saving with an existing id overwrites, otherwise creates", () => {
    const s = new Mem(); const a = saveProject(s, makeStarter()); const b = saveProject(s, { ...makeStarter(), bpm: 111 }, a.id);
    expect(b.id).toBe(a.id); expect(loadLibrary(s)).toHaveLength(1); expect(loadLibrary(s)[0].project.bpm).toBe(111);
    saveProject(s, makeStarter()); expect(loadLibrary(s)).toHaveLength(2);
  });
  it("rename, duplicate and delete", () => {
    const s = new Mem(); const { id } = saveProject(s, makeStarter());
    expect(renameProject(s, id, "  Renamed  ")).toBe(true); expect(loadLibrary(s)[0].name).toBe("Renamed"); expect(loadLibrary(s)[0].project.name).toBe("Renamed");
    expect(renameProject(s, id, "   ")).toBe(false);
    const copy = duplicateProject(s, id)!; expect(loadLibrary(s)).toHaveLength(2);
    expect(loadLibrary(s).find((x) => x.id === copy)!.name).toBe("Renamed (copy)");
    expect(deleteProject(s, id)).toBe(true); expect(loadLibrary(s).map((x) => x.id)).toEqual([copy]);
    expect(duplicateProject(s, "nope")).toBeNull();
  });
  it(`keeps at most ${MAX_SAVED} projects`, () => { const s = new Mem(); for (let i = 0; i < MAX_SAVED + 5; i++) saveProject(s, makeStarter(), null, new Date(2026, 0, 1, 0, i)); expect(loadLibrary(s)).toHaveLength(MAX_SAVED); });
  it("most recently saved is first", () => { const s = new Mem(); saveProject(s, { ...makeStarter(), name: "old" }, null, new Date(2026, 0, 1)); saveProject(s, { ...makeStarter(), name: "new" }, null, new Date(2026, 5, 1)); expect(loadLibrary(s)[0].name).toBe("new"); });
});

describe("corrupt or hostile storage", () => {
  it.each([[null], [""], ["{nope"], ["null"], ["42"], ['"str"'], ["{}"], ["[]"], ["[1,2]"], ["[null]"], ['[{"id":"a"}]'], ['[{"id":"a","name":"x","savedAt":"","project":{"version":2}}]']])("parseLibrary(%j) => []", (raw) => expect(parseLibrary(raw)).toEqual([]));
  it("keeps good entries and drops bad ones", () => {
    const good = { id: "g", name: "good", savedAt: "2026-01-01T00:00:00Z", project: makeStarter() };
    expect(parseLibrary(JSON.stringify([good, { id: "bad" }, null, 5])).map((x) => x.id)).toEqual(["g"]);
  });
  it("drops duplicate ids", () => { const g = { id: "g", name: "g", savedAt: "", project: makeStarter() }; expect(parseLibrary(JSON.stringify([g, g]))).toHaveLength(1); });
  it("a corrupted store does not block saving", () => { const s = new Mem(); s.setItem(LIBRARY_KEY, "{{{"); expect(saveProject(s, makeStarter()).ok).toBe(true); expect(loadLibrary(s)).toHaveLength(1); });
  it("storage that throws is handled everywhere", () => {
    const bad: StorageLike = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); }, removeItem() { throw new Error("denied"); } };
    expect(loadLibrary(bad)).toEqual([]); expect(saveProject(bad, makeStarter()).ok).toBe(false); expect(deleteProject(bad, "x")).toBe(false); expect(loadSettings(bad)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(bad, DEFAULT_SETTINGS)).not.toThrow();
  });
  it("unavailable storage (null) is handled", () => { expect(loadLibrary(null)).toEqual([]); expect(saveProject(null, makeStarter()).ok).toBe(false); });
  it("quota exceeded returns ok:false instead of throwing", () => { const s = new Mem(); s.quota = 10; expect(saveProject(s, makeStarter()).ok).toBe(false); });
  it("settings: corrupt data falls back to defaults, partial data is repaired", () => {
    const s = new Mem(); s.setItem(SETTINGS_KEY, "garbage"); expect(loadSettings(s)).toEqual(DEFAULT_SETTINGS);
    s.setItem(SETTINGS_KEY, JSON.stringify({ onboarded: true, metronomeVolume: 7, visualizer: "nope" }));
    expect(loadSettings(s)).toEqual({ onboarded: true, metronomeVolume: 0.5, visualizer: "bars" });
    saveSettings(s, { onboarded: true, metronomeVolume: 0.2, visualizer: "wave" }); expect(loadSettings(s)).toEqual({ onboarded: true, metronomeVolume: 0.2, visualizer: "wave" });
  });
});

describe("project validation and repair", () => {
  it("accepts a valid project unchanged", () => { const p = makeStarter(); expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual(p); });
  it.each([[null], [undefined], [5], ["x"], [[]], [{}], [{ version: 2 }]])("rejects %j", (x) => expect(parseProject(x)).toBeNull());
  it("clamps tempo/volumes and repairs bad enums", () => {
    const p = parseProject({ ...makeStarter(), bpm: 9999, swing: -3, masterVolume: 12, kit: "???", scale: 5, bassPreset: null, genre: "metal", bars: 3 })!;
    expect(p.bpm).toBe(200); expect(p.swing).toBe(0); expect(p.masterVolume).toBe(1); expect(p.kit).toBe("808"); expect(p.scale).toBe("a-minor"); expect(p.bassPreset).toBe("sub"); expect(p.genre).toBe("custom"); expect(p.bars).toBe(1);
  });
  it("fixes pattern length and drops invalid notes", () => {
    const src = makeStarter();
    const p = parseProject({ ...src, drums: { ...src.drums, kick: [true, true] }, bass: [{ step: 0, pitch: 40, len: 2 }, { step: 99, pitch: 40, len: 1 }, { step: 0, pitch: 3, len: 1 }, { step: 1, pitch: 40.5, len: 1 }, "x", null, { step: 0, pitch: 40, len: 2 }, { step: 15, pitch: 41, len: 50 }] })!;
    expect(p.drums.kick).toHaveLength(16); expect(p.drums.kick.slice(0, 3)).toEqual([true, true, false]); expect(p.drums.snare).toHaveLength(16);
    expect(p.bass).toEqual([{ step: 0, pitch: 40, len: 2 }, { step: 15, pitch: 41, len: 1 }]);
  });
  it("fills in missing mix entries", () => { const p = parseProject({ ...makeStarter(), mix: { kick: { volume: 5, mute: "yes" } } })!; expect(p.mix.kick).toEqual({ volume: 1, mute: false, solo: false }); expect(p.mix.bass.volume).toBeGreaterThan(0); });
  it("truncates absurd names", () => expect(parseProject({ ...makeStarter(), name: "y".repeat(500) })!.name).toHaveLength(60));
});

describe("built-in examples", () => { it("one real project per genre, all valid", () => { expect(EXAMPLES).toHaveLength(5); for (const e of EXAMPLES) expect(parseProject(e.project)).toEqual(e.project); }); });
