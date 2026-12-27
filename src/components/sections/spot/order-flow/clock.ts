"use client";

import { useSyncExternalStore } from "react";
import { setVisibleInterval } from "@/lib/visibility";

/**
 * The clock the estimates of the page run down on. One for the page, so every total and every row are worked out at the
 * same instant; only what reads it is drawn again, never the whole page. It holds still while the pointer is over a list
 * of orders, so no row leaves or moves under it.
 */
const STEP_MS = 5_000;

let now = 0;
let held = false;
let stop: (() => void) | null = null;
const listeners = new Set<() => void>();

function tick() {
  if (held) return;
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (stop === null) {
    now = Date.now();
    stop = setVisibleInterval(tick, STEP_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stop?.();
    stop = null;
    held = false;
  };
}

const read = () => now;
const readOnServer = () => 0;

/** Holds the clock (the pointer is over a list), or lets it run again from the present. */
export function holdClock(on: boolean): void {
  if (held === on) return;
  held = on;
  if (!on) tick();
}

/**
 * The instant the estimates are worked out at: the clock of the device, less what it was found wrong by (`offsetMs`),
 * never before the instant of the answer. Null with no answer.
 */
export function useEstimateInstant(asOf: number | null, offsetMs: number): number | null {
  const ticked = useSyncExternalStore(subscribe, read, readOnServer);
  return asOf === null ? null : Math.max(asOf, ticked - offsetMs);
}
