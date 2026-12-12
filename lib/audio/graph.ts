import * as Tone from "tone";
import { DRUM_IDS, TRACK_IDS, type DrumId, type Project, type TrackId } from "@/lib/music/types";
import { midiToFreq } from "@/lib/music/scales";
import { audibleTracks, stepDuration, volumeToGain, type TriggerEvent } from "@/lib/music/schedule";
import { BASS_SOUNDS, KITS, LEAD_SOUNDS } from "./sounds";

/**
 * The synth graph. It is created once per audio context and reused: edits only change parameters.
 * The very same graph builder is used for live playback and for offline WAV rendering.
 *
 *   drum voices -> drum bus (lowpass) -> track gain -+
 *   bass -> track gain ------------------------------+-> master gain -> limiter -> destination
 *   melody -> track gain -> (dry + feedback delay) ---+
 */
export interface Graph {
  trigger(ev: TriggerEvent, time: number, stepDur: number): void;
  click(time: number, accent: boolean): void;
  setClickVolume(v: number): void;
  apply(p: Project, immediate?: boolean): void;
  /** Node to tap for analysis/metering (post-limiter). */
  output: Tone.ToneAudioNode;
  dispose(): void;
}

export function createGraph(initial: Project): Graph {
  const master = new Tone.Gain(0.8);
  const limiter = new Tone.Limiter(-1).toDestination();
  master.connect(limiter);

  const gains = Object.fromEntries(TRACK_IDS.map((t) => [t, new Tone.Gain(0)])) as Record<TrackId, Tone.Gain>;
  const drumBus = new Tone.Filter({ type: "lowpass", frequency: 20000, rolloff: -12 });
  for (const d of DRUM_IDS) gains[d].connect(drumBus);
  drumBus.connect(master);
  gains.bass.connect(master);
  const delay = new Tone.FeedbackDelay({ delayTime: 0.25, feedback: 0.28, wet: 0.22 });
  gains.melody.connect(master);
  gains.melody.connect(delay);
  delay.connect(master);

  // Drum voices
  const kick = new Tone.MembraneSynth({ envelope: { attack: 0.001, sustain: 0, release: 0.1 } }).connect(gains.kick);
  const snareNoiseHp = new Tone.Filter({ type: "highpass", frequency: 1800 }).connect(gains.snare);
  const snareNoise = new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, sustain: 0, release: 0.05 } }).connect(snareNoiseHp);
  const snareBody = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.001, sustain: 0, release: 0.05 } }).connect(gains.snare);
  const hatCHp = new Tone.Filter({ type: "highpass", frequency: 8000 }).connect(gains.hatC);
  const hatC = new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, sustain: 0, release: 0.01 } }).connect(hatCHp);
  const hatOHp = new Tone.Filter({ type: "highpass", frequency: 8000 }).connect(gains.hatO);
  const hatO = new Tone.NoiseSynth({ noise: { type: "white" }, envelope: { attack: 0.001, sustain: 0, release: 0.05 } }).connect(hatOHp);
  const clapBp = new Tone.Filter({ type: "bandpass", frequency: 1600, Q: 1.2 }).connect(gains.clap);
  const clap = new Tone.NoiseSynth({ noise: { type: "pink" }, envelope: { attack: 0.001, sustain: 0, release: 0.02 } }).connect(clapBp);
  const perc = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 2.5, envelope: { attack: 0.001, sustain: 0, release: 0.05 } }).connect(gains.perc);

  const bass = new Tone.MonoSynth({ portamento: 0 }).connect(gains.bass);
  const lead = new Tone.PolySynth(Tone.Synth).connect(gains.melody);
  lead.maxPolyphony = 8;
  const metro = new Tone.Synth({ oscillator: { type: "sine" }, envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.01 } }).connect(master);
  metro.volume.value = -10;

  // Remember what is applied so repeated apply() calls are cheap and never rebuild anything.
  let kitApplied: string | null = null, bassApplied: string | null = null, leadApplied: string | null = null, bpmApplied = 0;

  function applyKit(id: keyof typeof KITS) {
    const k = KITS[id];
    kick.set({ pitchDecay: k.kick.pitchDecay, octaves: k.kick.octaves, envelope: { decay: k.kick.decay } });
    kick.volume.value = k.kick.volume;
    snareNoise.set({ envelope: { decay: k.snare.noiseDecay } });
    snareNoiseHp.frequency.value = k.snare.hp;
    snareNoise.volume.value = k.snare.volume;
    snareBody.set({ envelope: { decay: k.snare.bodyDecay } });
    snareBody.volume.value = k.snare.volume - 3;
    hatC.set({ envelope: { decay: k.hat.closed } });
    hatO.set({ envelope: { decay: k.hat.open } });
    hatCHp.frequency.value = k.hat.hp;
    hatOHp.frequency.value = k.hat.hp;
    hatC.volume.value = k.hat.volume;
    hatO.volume.value = k.hat.volume;
    clap.set({ envelope: { decay: k.clap.decay } });
    clapBp.frequency.value = k.clap.bp;
    clap.volume.value = k.clap.volume;
    perc.set({ envelope: { decay: k.perc.decay } });
    perc.volume.value = k.perc.volume;
    drumBus.frequency.value = k.busLp;
  }

  const graph: Graph = {
    output: limiter,
    apply(p, immediate = false) {
      if (kitApplied !== p.kit) { applyKit(p.kit); kitApplied = p.kit; }
      if (bassApplied !== p.bassPreset) { const b = BASS_SOUNDS[p.bassPreset]; bass.set({ oscillator: b.oscillator, envelope: b.envelope, filter: b.filter, filterEnvelope: b.filterEnvelope }); bassApplied = p.bassPreset; }
      if (leadApplied !== p.leadPreset) { const l = LEAD_SOUNDS[p.leadPreset]; lead.set({ oscillator: l.oscillator, envelope: l.envelope }); lead.volume.value = l.volume; leadApplied = p.leadPreset; }
      if (bpmApplied !== p.bpm) { delay.delayTime.value = (60 / p.bpm) * 0.75; bpmApplied = p.bpm; }
      const audible = audibleTracks(p);
      for (const t of TRACK_IDS) {
        const target = audible.has(t) ? volumeToGain(p.mix[t].volume) : 0;
        if (immediate) gains[t].gain.value = target; else gains[t].gain.rampTo(target, 0.03);
      }
      const m = volumeToGain(p.masterVolume);
      if (immediate) master.gain.value = m; else master.gain.rampTo(m, 0.03);
    },
    trigger(ev, time, stepDur) {
      switch (ev.track) {
        case "kick": kick.triggerAttackRelease(KITS[kitApplied as keyof typeof KITS]?.kick.note ?? "C1", 0.4, time, 1); break;
        case "snare": {
          const k = KITS[kitApplied as keyof typeof KITS];
          snareNoise.triggerAttackRelease(0.1, time, 0.9);
          snareBody.triggerAttackRelease(k ? k.snare.body : 190, 0.08, time, 0.8);
          break;
        }
        case "hatC": hatO.triggerRelease(time); hatC.triggerAttackRelease(0.03, time, 0.8); break; // a closed hat chokes an open one
        case "hatO": hatO.triggerAttackRelease(0.2, time, 0.8); break;
        case "clap": clap.triggerAttackRelease(0.02, time, 0.9); clap.triggerAttackRelease(0.02, time + 0.011, 0.8); clap.triggerAttackRelease(0.05, time + 0.024, 0.9); break;
        case "perc": perc.triggerAttackRelease(KITS[kitApplied as keyof typeof KITS]?.perc.note ?? "G3", 0.1, time, 0.9); break;
        case "bass": if (ev.pitch !== undefined) bass.triggerAttackRelease(midiToFreq(ev.pitch), Math.max(0.05, (ev.lenSteps ?? 1) * stepDur * 0.95), time, 0.95); break;
        case "melody": if (ev.pitch !== undefined) lead.triggerAttackRelease(midiToFreq(ev.pitch), Math.max(0.05, (ev.lenSteps ?? 1) * stepDur * 0.95), time, 0.8); break;
      }
    },
    setClickVolume(v) { metro.volume.value = v <= 0 ? -Infinity : -26 + v * 22; },
    click(time, accent) { metro.triggerAttackRelease(accent ? 1760 : 1175, 0.03, time, accent ? 0.9 : 0.6); },
    dispose() {
      [kick, snareNoise, snareBody, hatC, hatO, clap, perc, bass, lead, metro, snareNoiseHp, hatCHp, hatOHp, clapBp, drumBus, delay, master, limiter, ...Object.values(gains)].forEach((n) => { try { n.dispose(); } catch { /* already disposed */ } });
    },
  };
  graph.apply(initial, true);
  return graph;
}

export { stepDuration };
export type { DrumId };
