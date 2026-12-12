import { describe, expect, it } from "vitest";
import { clearAll, clearTrack, countActive, duplicatePattern, emptyDrums, noteAt, resizeBars, setDrumStep, snapNotesToScale, toggleDrumStep, toggleNote } from "@/lib/music/pattern";
import { GENRES, applyGenre, makeProject, makeStarter } from "@/lib/music/presets";
import { DRUM_IDS, GENRE_IDS, STEPS_PER_BAR, type Project } from "@/lib/music/types";
import { BASS_RANGE, MELODY_RANGE, SCALES, isInScale, midiToName, pitchRows, snapToScale } from "@/lib/music/scales";
import { randomizeProject } from "@/lib/music/random";

const empty = (): Project => ({ ...makeProject("hiphop"), drums: emptyDrums(1), bass: [], melody: [] });

describe("pattern creation", () => {
  it("empty drums: 6 tracks x 16 steps, all off", () => {
    const d = emptyDrums(1);
    expect(Object.keys(d)).toEqual([...DRUM_IDS]);
    for (const id of DRUM_IDS) { expect(d[id]).toHaveLength(16); expect(d[id].every((x) => !x)).toBe(true); }
  });
  it("multi-bar patterns are 16 steps per bar", () => expect(emptyDrums(4).kick).toHaveLength(4 * STEPS_PER_BAR));
});

describe("pattern editing", () => {
  it("toggles a step on and off without mutating the original", () => {
    const p = empty(); const on = toggleDrumStep(p, "kick", 3);
    expect(on.drums.kick[3]).toBe(true); expect(p.drums.kick[3]).toBe(false);
    expect(toggleDrumStep(on, "kick", 3).drums.kick[3]).toBe(false);
  });
  it("ignores out-of-range steps", () => { const p = empty(); expect(toggleDrumStep(p, "kick", 16)).toBe(p); expect(toggleDrumStep(p, "kick", -1)).toBe(p); });
  it("setDrumStep is idempotent", () => { const p = setDrumStep(empty(), "snare", 4, true); expect(setDrumStep(p, "snare", 4, true)).toBe(p); });
  it("adds, removes and replaces notes", () => {
    let p = empty();
    p = toggleNote(p, "melody", 2, 60, 2);
    expect(p.melody).toEqual([{ step: 2, pitch: 60, len: 2 }]);
    expect(noteAt(p.melody, 3, 60)).toBeTruthy(); // clicking the tail of a note hits it
    p = toggleNote(p, "melody", 3, 60, 2);
    expect(p.melody).toHaveLength(0);
  });
  it("bass is monophonic, melody is polyphonic", () => {
    let b = toggleNote(empty(), "bass", 0, 36, 1); b = toggleNote(b, "bass", 0, 38, 1);
    expect(b.bass).toEqual([{ step: 0, pitch: 38, len: 1 }]);
    let m = toggleNote(empty(), "melody", 0, 60, 1); m = toggleNote(m, "melody", 0, 64, 1);
    expect(m.melody).toHaveLength(2);
  });
  it("note length is clipped to the pattern end", () => expect(toggleNote(empty(), "melody", 15, 60, 4).melody[0].len).toBe(1));
  it("clear all / clear track", () => {
    const p = makeStarter();
    expect(countActive(clearAll(p))).toBe(0);
    const c = clearTrack(p, "kick");
    expect(c.drums.kick.some(Boolean)).toBe(false); expect(c.drums.snare).toEqual(p.drums.snare);
    expect(clearTrack(p, "bass").bass).toEqual([]);
  });
  it("resizing bars keeps content and clips notes", () => {
    const p = makeStarter();
    const two = resizeBars(p, 2);
    expect(two.drums.kick).toHaveLength(32); expect(two.drums.kick.slice(0, 16)).toEqual(p.drums.kick); expect(two.drums.kick.slice(16).some(Boolean)).toBe(false);
    const back = resizeBars(duplicatePattern(p), 1);
    expect(back.drums.kick).toEqual(p.drums.kick);
    expect(back.bass.every((n) => n.step + n.len <= 16)).toBe(true);
  });
  it("duplicate pattern copies bar 1 into bar 2, then 4 bars, then stops", () => {
    const p = makeStarter(); const d2 = duplicatePattern(p);
    expect(d2.bars).toBe(2); expect(d2.drums.kick.slice(16)).toEqual(p.drums.kick);
    expect(d2.bass).toHaveLength(p.bass.length * 2); expect(d2.bass.some((n) => n.step >= 16)).toBe(true);
    const d4 = duplicatePattern(d2); expect(d4.bars).toBe(4);
    expect(duplicatePattern(d4)).toBe(d4);
  });
});

describe("scales", () => {
  it("C major has no black keys", () => { for (let m = 60; m < 72; m++) expect(isInScale("c-major", m)).toBe([0, 2, 4, 5, 7, 9, 11].includes(m % 12)); });
  it("A minor shares the notes of C major", () => { for (let m = 40; m < 90; m++) expect(isInScale("a-minor", m)).toBe(isInScale("c-major", m)); });
  it("pentatonic has exactly 5 pitch classes: A C D E G", () => expect([...SCALES.pentatonic.pitchClasses].sort((a, b) => a - b)).toEqual([0, 2, 4, 7, 9]));
  it("scale-only rows are all in scale, descending, and fewer than chromatic rows", () => {
    for (const id of ["c-major", "a-minor", "pentatonic"] as const) {
      const rows = pitchRows(MELODY_RANGE, id, true);
      expect(rows.every((m) => isInScale(id, m))).toBe(true);
      expect([...rows].sort((a, b) => b - a)).toEqual(rows);
      expect(rows.length).toBeLessThan(pitchRows(MELODY_RANGE, id, false).length);
    }
  });
  it("snapToScale always lands in scale within 1-2 semitones", () => {
    for (const id of ["c-major", "a-minor", "pentatonic"] as const) for (let m = 36; m < 90; m++) { const s = snapToScale(id, m); expect(isInScale(id, s)).toBe(true); expect(Math.abs(s - m)).toBeLessThanOrEqual(2); }
  });
  it("changing scale moves existing notes into the new scale", () => {
    const p = { ...empty(), scale: "pentatonic" as const, melody: [{ step: 0, pitch: 59, len: 1 }, { step: 1, pitch: 65, len: 1 }], bass: [{ step: 0, pitch: 35, len: 1 }] };
    const s = snapNotesToScale(p);
    for (const n of [...s.melody, ...s.bass]) expect(isInScale("pentatonic", n.pitch)).toBe(true);
  });
  it("midiToName", () => { expect(midiToName(69)).toBe("A4"); expect(midiToName(60)).toBe("C4"); expect(midiToName(33)).toBe("A1"); });
});

describe("genre presets", () => {
  it.each([...GENRE_IDS])("%s is a real working pattern inside its scale and ranges", (g) => {
    const p = makeProject(g);
    expect(countActive(p)).toBeGreaterThan(12);
    expect(p.drums.kick.some(Boolean)).toBe(true);
    expect(p.bass.length).toBeGreaterThan(0); expect(p.melody.length).toBeGreaterThan(0);
    for (const n of p.bass) { expect(isInScale(p.scale, n.pitch)).toBe(true); expect(n.pitch).toBeGreaterThanOrEqual(BASS_RANGE.lo); expect(n.pitch).toBeLessThanOrEqual(BASS_RANGE.hi); }
    for (const n of p.melody) { expect(isInScale(p.scale, n.pitch)).toBe(true); expect(n.pitch).toBeGreaterThanOrEqual(MELODY_RANGE.lo); expect(n.pitch).toBeLessThanOrEqual(MELODY_RANGE.hi); }
    for (const n of [...p.bass, ...p.melody]) expect(n.step + n.len).toBeLessThanOrEqual(16);
    for (const d of DRUM_IDS) expect(p.drums[d]).toHaveLength(16);
  });
  it("presets differ from each other (not just labels)", () => {
    const sigs = new Set(GENRE_IDS.map((g) => JSON.stringify([makeProject(g).drums, makeProject(g).bass, makeProject(g).bpm])));
    expect(sigs.size).toBe(GENRE_IDS.length);
  });
  it("tempo ranges are genre-appropriate", () => { expect(GENRES.lofi.bpm).toBeLessThan(GENRES.hiphop.bpm); expect(GENRES.techno.bpm).toBeGreaterThan(GENRES.house.bpm - 1); expect(GENRES.trap.bpm).toBeGreaterThanOrEqual(130); });
  it("loading a genre replaces patterns, keeps name and master volume, and stays editable", () => {
    const cur = { ...makeStarter(), name: "Mine", masterVolume: 0.3 };
    const t = applyGenre(cur, "techno");
    expect(t.name).toBe("Mine"); expect(t.masterVolume).toBe(0.3); expect(t.genre).toBe("techno"); expect(t.bpm).toBe(GENRES.techno.bpm);
    expect(toggleDrumStep(t, "kick", 1).drums.kick[1]).toBe(!t.drums.kick[1]);
  });
});

describe("randomizer", () => {
  it("is deterministic for a seed and different across seeds", () => {
    const p = makeStarter();
    expect(randomizeProject(p, 7)).toEqual(randomizeProject(p, 7));
    expect(randomizeProject(p, 7).drums).not.toEqual(randomizeProject(p, 8).drums);
  });
  it.each([...GENRE_IDS])("%s: usable and consonant for 50 seeds", (g) => {
    const base = makeProject(g);
    for (let seed = 1; seed <= 50; seed++) {
      const r = randomizeProject(base, seed);
      expect(r.drums.kick[0]).toBeTruthy(); // the downbeat is always anchored
      expect(r.bpm).toBe(base.bpm); expect(r.kit).toBe(base.kit);
      expect(countActive(r)).toBeGreaterThan(10); expect(countActive(r)).toBeLessThan(110);
      for (const n of [...r.bass, ...r.melody]) { expect(isInScale(r.scale, n.pitch)).toBe(true); expect(n.step + n.len).toBeLessThanOrEqual(16); }
      expect(r.melody.length).toBeGreaterThan(0);
    }
  });
});
