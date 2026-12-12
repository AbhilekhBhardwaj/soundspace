import { beforeEach, describe, expect, it } from "vitest";
import { HISTORY_LIMIT, clampBpm, useStudio } from "@/store/studio";
import { makeStarter } from "@/lib/music/presets";

const s = () => useStudio.getState();
beforeEach(() => useStudio.setState({ project: makeStarter(), past: [], future: [], lastKey: null, savedId: null, dirty: false }));

describe("BPM", () => {
  it("clamps to 60..200 and rounds", () => { s().setBpm(500); expect(s().project.bpm).toBe(200); s().setBpm(10); expect(s().project.bpm).toBe(60); s().setBpm(97.6); expect(s().project.bpm).toBe(98); expect(clampBpm(NaN)).toBe(120); expect(clampBpm(Infinity)).toBe(120); });
  it("changing BPM leaves the pattern alone", () => { const before = s().project.drums; s().setBpm(130); expect(s().project.drums).toBe(before); });
  it("swing and master are clamped to 0..1", () => { s().setSwing(5); expect(s().project.swing).toBe(1); s().setMaster(-2); expect(s().project.masterVolume).toBe(0); });
});

describe("editing marks the project dirty and is undoable", () => {
  it("toggle step then undo restores it", () => {
    const was = s().project.drums.clap[2];
    s().toggleStep("clap", 2);
    expect(s().project.drums.clap[2]).toBe(!was); expect(s().dirty).toBe(true);
    s().undo(); expect(s().project.drums.clap[2]).toBe(was);
  });
  it("redo re-applies, a new edit clears redo", () => {
    s().toggleStep("clap", 2); s().undo();
    expect(s().future).toHaveLength(1);
    s().redo(); expect(s().future).toHaveLength(0);
    s().undo(); s().toggleStep("perc", 0); expect(s().future).toHaveLength(0);
  });
  it("undo/redo with empty stacks is a no-op", () => { const p = s().project; s().undo(); s().redo(); expect(s().project).toBe(p); });
  it("multiple undos walk back through every edit in order", () => {
    const start = s().project;
    s().toggleStep("clap", 1); s().toggleStep("clap", 2); s().toggleMute("kick");
    s().undo(); s().undo(); s().undo();
    expect(s().project).toBe(start); expect(s().past).toHaveLength(0);
    s().redo(); s().redo(); s().redo();
    expect(s().project.drums.clap[1] && s().project.drums.clap[2] && s().project.mix.kick.mute).toBe(true);
  });
  it("a no-op edit is not recorded", () => { s().setBpm(s().project.bpm); expect(s().past).toHaveLength(0); });
  it("history is capped", () => { for (let i = 0; i < HISTORY_LIMIT + 20; i++) s().toggleStep("perc", i % 16); expect(s().past.length).toBe(HISTORY_LIMIT); });
  it("slider drags merge into one undo step, separate gestures do not", () => {
    const e = s().edit;
    e((p) => ({ ...p, bpm: 91 }), "bpm", 1000); e((p) => ({ ...p, bpm: 92 }), "bpm", 1100); e((p) => ({ ...p, bpm: 93 }), "bpm", 1200);
    expect(s().past).toHaveLength(1);
    e((p) => ({ ...p, bpm: 100 }), "bpm", 5000);
    expect(s().past).toHaveLength(2);
    s().undo(); expect(s().project.bpm).toBe(93);
    s().undo(); expect(s().project.bpm).toBe(90);
  });
  it("drag-painting a stroke is one undo step", () => {
    const k = "paint:kick:1";
    s().setStep("kick", 1, true, k); s().setStep("kick", 2, true, k); s().setStep("kick", 3, true, k);
    expect(s().past).toHaveLength(1);
    s().undo(); expect(s().project.drums.kick.slice(1, 4)).toEqual(makeStarter().drums.kick.slice(1, 4));
  });
});

describe("actions", () => {
  it("genre load, randomize, clear, reset are each undoable", () => {
    s().loadGenre("techno"); expect(s().project.genre).toBe("techno"); expect(s().project.bpm).toBe(134);
    s().randomize(42); s().clear();
    expect(s().project.bass).toHaveLength(0);
    s().undo(); expect(s().project.bass.length).toBeGreaterThan(0);
    s().resetStarter(); expect(s().project.genre).toBe("hiphop");
    s().undo(); s().undo(); s().undo(); expect(s().project.genre).toBe("hiphop"); expect(s().project.bpm).toBe(90);
  });
  it("mute and solo toggle and persist in the project", () => {
    s().toggleMute("snare"); s().toggleSolo("bass");
    expect(s().project.mix.snare.mute).toBe(true); expect(s().project.mix.bass.solo).toBe(true);
    s().toggleMute("snare"); expect(s().project.mix.snare.mute).toBe(false);
  });
  it("track volume is clamped", () => { s().setMix("kick", { volume: 4 }); expect(s().project.mix.kick.volume).toBe(1); });
  it("scale change snaps notes into the new scale", () => { s().toggleNote("melody", 15, 61); s().setScale("pentatonic"); for (const n of s().project.melody) expect([9, 0, 2, 4, 7]).toContain(n.pitch % 12); });
  it("note placement uses the selected length", () => { useStudio.setState({ noteLen: 4 }); s().toggleNote("melody", 0, 60); expect(s().project.melody.find((n) => n.pitch === 60 && n.step === 0)?.len).toBe(4); });
  it("loadProject resets history and dirty flag", () => { s().toggleStep("kick", 5); s().loadProject(makeStarter(), "abc"); expect(s().past).toHaveLength(0); expect(s().dirty).toBe(false); expect(s().savedId).toBe("abc"); });
  it("rename trims to 60 characters", () => { s().rename("x".repeat(100)); expect(s().project.name).toHaveLength(60); });
});
