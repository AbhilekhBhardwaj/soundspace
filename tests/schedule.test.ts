import { describe, expect, it } from "vitest";
import { audibleTracks, eventsForStep, loopSeconds, stepDuration, stepTime, swingOffset, volumeToGain } from "@/lib/music/schedule";
import { makeProject, makeStarter } from "@/lib/music/presets";
import { toggleDrumStep, resizeBars, duplicatePattern, emptyDrums } from "@/lib/music/pattern";
import { TRACK_IDS, type Project } from "@/lib/music/types";

const blank = (): Project => ({ ...makeStarter(), drums: emptyDrums(1), bass: [], melody: [] });

describe("tempo maths", () => {
  it("a 16th note at 120 BPM is 125 ms", () => expect(stepDuration(120)).toBeCloseTo(0.125, 10));
  it.each([60, 90, 120, 140, 200])("16 steps at %i BPM take exactly 4 beats", (bpm) => expect(loopSeconds({ bpm, bars: 1 })).toBeCloseTo((60 / bpm) * 4, 10));
  it("bars scale the loop length", () => expect(loopSeconds({ bpm: 120, bars: 4 })).toBeCloseTo(8, 10));
  it("changing BPM changes step timing proportionally", () => expect(stepTime(8, 60, 0)).toBeCloseTo(2 * stepTime(8, 120, 0), 10));
});

describe("swing", () => {
  it("only delays odd (off-beat) 16ths", () => { for (let s = 0; s < 16; s += 2) expect(swingOffset(s, 120, 1)).toBe(0); for (let s = 1; s < 16; s += 2) expect(swingOffset(s, 120, 1)).toBeGreaterThan(0); });
  it("zero swing is perfectly straight", () => { for (let s = 0; s < 16; s++) expect(stepTime(s, 100, 0)).toBeCloseTo(s * stepDuration(100), 12); });
  it("scales with amount and is capped at half a step", () => { expect(swingOffset(1, 120, 0.5)).toBeCloseTo(0.5 * 0.5 * 0.125, 10); expect(swingOffset(1, 120, 1)).toBeCloseTo(0.0625, 10); expect(swingOffset(1, 120, 9)).toBeCloseTo(0.0625, 10); });
  it("never reorders steps (times strictly increase even at max swing)", () => { for (let s = 1; s < 64; s++) expect(stepTime(s, 140, 1)).toBeGreaterThan(stepTime(s - 1, 140, 1)); });
});

describe("events for a step", () => {
  it("returns drum hits for active steps only", () => {
    const p = toggleDrumStep(toggleDrumStep(blank(), "kick", 0), "snare", 0);
    expect(eventsForStep(p, 0).map((e) => e.track).sort()).toEqual(["kick", "snare"]);
    expect(eventsForStep(p, 1)).toEqual([]);
  });
  it("returns notes at their start step with pitch and length", () => {
    const p = { ...blank(), bass: [{ step: 4, pitch: 33, len: 3 }], melody: [{ step: 4, pitch: 60, len: 1 }, { step: 4, pitch: 64, len: 1 }] };
    expect(eventsForStep(p, 4)).toEqual([{ track: "bass", pitch: 33, lenSteps: 3 }, { track: "melody", pitch: 60, lenSteps: 1 }, { track: "melody", pitch: 64, lenSteps: 1 }]);
    expect(eventsForStep(p, 5)).toEqual([]); // a held note does not retrigger
  });
  it("wraps around the loop and across multiple bars", () => {
    const p = resizeBars(toggleDrumStep(blank(), "kick", 0), 2);
    expect(eventsForStep(p, 32).map((e) => e.track)).toEqual(["kick"]);
    expect(eventsForStep(p, 16)).toEqual([]);
    const d = duplicatePattern(toggleDrumStep(blank(), "kick", 3));
    expect(eventsForStep(d, 3 + 16).map((e) => e.track)).toEqual(["kick"]);
  });
  it("every preset produces events on step 0 of every loop", () => { for (const g of ["hiphop", "lofi", "house", "techno", "trap"] as const) expect(eventsForStep(makeProject(g), 0).length).toBeGreaterThan(0); });
});

describe("mute and solo", () => {
  const p = { ...makeStarter() };
  it("all tracks audible by default", () => expect(audibleTracks(p).size).toBe(TRACK_IDS.length));
  it("mute removes a track from the schedule", () => {
    const m = { ...p, mix: { ...p.mix, kick: { ...p.mix.kick, mute: true } } };
    expect(audibleTracks(m).has("kick")).toBe(false);
    expect(eventsForStep(m, 0).some((e) => e.track === "kick")).toBe(false);
    expect(eventsForStep(m, 0).some((e) => e.track === "bass")).toBe(true);
  });
  it("solo silences everything else", () => {
    const s = { ...p, mix: { ...p.mix, bass: { ...p.mix.bass, solo: true } } };
    expect([...audibleTracks(s)]).toEqual(["bass"]);
    expect(eventsForStep(s, 0).every((e) => e.track === "bass")).toBe(true);
  });
  it("multiple solos play together; solo wins over mute on the same track", () => {
    const s = { ...p, mix: { ...p.mix, kick: { ...p.mix.kick, solo: true }, snare: { ...p.mix.snare, solo: true, mute: true } } };
    expect([...audibleTracks(s)].sort()).toEqual(["kick", "snare"]);
  });
});

describe("volume curve", () => {
  it("maps 0..1 to 0..1 monotonically and clamps", () => { expect(volumeToGain(0)).toBe(0); expect(volumeToGain(1)).toBe(1); expect(volumeToGain(2)).toBe(1); expect(volumeToGain(-1)).toBe(0); expect(volumeToGain(0.5)).toBeLessThan(0.5); expect(volumeToGain(0.6)).toBeGreaterThan(volumeToGain(0.5)); });
});
