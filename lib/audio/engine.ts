import * as Tone from "tone";
import { totalSteps, type Project } from "@/lib/music/types";
import { eventsForStep, stepDuration, swingOffset } from "@/lib/music/schedule";
import { createGraph, type Graph } from "./graph";

export type TransportState = "stopped" | "playing" | "paused";
type StepListener = (step: number) => void;
type StateListener = (s: TransportState) => void;

/**
 * Live playback engine. One instance per studio. It owns the synth graph and a SINGLE repeating transport event
 * that is scheduled once at init and never again, so loops can't be duplicated or overlap.
 * The Web Audio clock does the timing (Tone.Transport look-ahead scheduling); no setInterval is involved.
 */
export class StudioEngine {
  private graph: Graph | null = null;
  private project: Project;
  private repeatId: number | null = null;
  private fft: Tone.Analyser | null = null;
  private wave: Tone.Analyser | null = null;
  private meter: Tone.Meter | null = null;
  private stepListeners = new Set<StepListener>();
  private stateListeners = new Set<StateListener>();
  private metronome = false;
  private disposed = false;
  state: TransportState = "stopped";

  constructor(project: Project) { this.project = project; }

  /** Must be called from a user gesture the first time (browser autoplay policy). */
  async init() {
    if (this.graph || this.disposed) return;
    await Tone.start();
    if (this.disposed) return;
    this.graph = createGraph(this.project);
    this.graph.setClickVolume(this.clickVolume);
    this.fft = new Tone.Analyser({ type: "fft", size: 1024, smoothing: 0.8 });
    this.wave = new Tone.Analyser({ type: "waveform", size: 1024 });
    this.meter = new Tone.Meter({ smoothing: 0.6 });
    this.graph.output.connect(this.fft);
    this.graph.output.connect(this.wave);
    this.graph.output.connect(this.meter);
    const transport = Tone.getTransport();
    transport.bpm.value = this.project.bpm;
    this.repeatId = transport.scheduleRepeat((time) => this.tick(time), "16n");
  }

  private tick(time: number) {
    const graph = this.graph;
    if (!graph) return;
    const p = this.project;
    const transport = Tone.getTransport();
    const ticksPer16 = transport.PPQ / 4;
    const step = Math.round(transport.getTicksAtTime(time) / ticksPer16) % totalSteps(p);
    const sd = stepDuration(p.bpm);
    const t = time + swingOffset(step, p.bpm, p.swing);
    for (const ev of eventsForStep(p, step)) graph.trigger(ev, t, sd);
    if (this.metronome && step % 4 === 0) graph.click(time, step === 0);
    Tone.getDraw().schedule(() => { for (const l of this.stepListeners) l(step); }, time);
  }

  /** Push the latest project into the engine. Cheap: only changes parameters, never rebuilds nodes. */
  setProject(p: Project) {
    const prevBpm = this.project.bpm;
    this.project = p;
    if (!this.graph) return;
    this.graph.apply(p);
    if (p.bpm !== prevBpm) Tone.getTransport().bpm.rampTo(p.bpm, 0.05);
  }
  setMetronome(on: boolean) { this.metronome = on; }

  async play() {
    await this.init();
    if (!this.graph || this.disposed) return;
    this.graph.apply(this.project, true);
    Tone.getTransport().bpm.value = this.project.bpm;
    Tone.getTransport().start("+0.05");
    this.setState("playing");
  }
  pause() {
    if (this.state !== "playing") return;
    Tone.getTransport().pause();
    this.setState("paused");
  }
  stop() {
    if (!this.graph) { this.setState("stopped"); return; }
    Tone.getTransport().stop();
    this.setState("stopped");
    for (const l of this.stepListeners) l(-1);
  }
  private setState(s: TransportState) { this.state = s; for (const l of this.stateListeners) l(s); }

  onStep(l: StepListener) { this.stepListeners.add(l); return () => { this.stepListeners.delete(l); }; }
  onState(l: StateListener) { this.stateListeners.add(l); return () => { this.stateListeners.delete(l); }; }

  /** Frequency magnitudes in dB (Float32Array, length 1024) or null before audio is initialised. */
  getFft(): Float32Array | null { return this.fft ? (this.fft.getValue() as Float32Array) : null; }
  getWaveform(): Float32Array | null { return this.wave ? (this.wave.getValue() as Float32Array) : null; }
  /** Master output level in dBFS (-Infinity when silent). */
  getLevelDb(): number { return this.meter ? (this.meter.getValue() as number) : -Infinity; }
  get initialised() { return this.graph !== null; }
  get isDisposed() { return this.disposed; }

  /** Plays a single note immediately so people hear what they just placed. Needs a user gesture on first use. */
  async audition(track: "bass" | "melody", pitch: number) {
    await this.init();
    if (!this.graph || this.disposed) return;
    this.graph.apply(this.project);
    this.graph.trigger({ track, pitch, lenSteps: 2 }, Tone.now() + 0.01, stepDuration(this.project.bpm));
  }
  setClickVolume(v: number) { this.graph?.setClickVolume(v); this.clickVolume = v; }
  private clickVolume = 0.5;

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    try {
      const transport = Tone.getTransport();
      transport.stop();
      if (this.repeatId !== null) transport.clear(this.repeatId);
      transport.cancel(0);
    } catch { /* ignore */ }
    this.stepListeners.clear();
    this.stateListeners.clear();
    [this.fft, this.wave, this.meter].forEach((n) => { try { n?.dispose(); } catch { /* ignore */ } });
    this.graph?.dispose();
    this.graph = null;
  }
}
