"use client";
import dynamic from "next/dynamic";

// The studio uses Web Audio and localStorage, so it only ever renders in the browser.
const Studio = dynamic(() => import("./Studio").then((m) => m.Studio), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh items-center justify-center text-sm text-muted" role="status">Loading studio…</div>
  ),
});

export function StudioLoader() { return <Studio />; }
