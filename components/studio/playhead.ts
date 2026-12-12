"use client";
import { useEffect, useState } from "react";
import { getEngine } from "./engine";
import type { TransportState } from "@/lib/audio/engine";

/** Subscribes to the live transport state. */
export function useTransportState(): TransportState {
  const [s, setS] = useState<TransportState>("stopped");
  useEffect(() => {
    const e = getEngine();
    const off = e.onState(setS);
    return off;
  }, []);
  return s;
}

/** Calls `cb(step)` for every audio-synchronised step (-1 when stopped). Does not cause React re-renders by itself. */
export function useStepCallback(cb: (step: number) => void) {
  useEffect(() => {
    const e = getEngine();
    return e.onStep(cb);
  }, [cb]);
}

/** Current step as React state; use only in tiny components (it re-renders every 16th note). */
export function useStep(): number {
  const [step, setStep] = useState(-1);
  useEffect(() => { const e = getEngine(); return e.onStep(setStep); }, []);
  return step;
}
