import type { LiquidationChart, LiquidationClasses } from "@/services/perps";
import { median } from "../markets/charts-model";
import { sizes, timeline, type SizeFacts } from "./model";

/** The two charts of the Liquidations tab that count events, from the blocks the page already holds. Pure. */

/* ------------------------------------------------------------------ */
/* Number of liquidations over time                                    */
/* ------------------------------------------------------------------ */

export interface CountBar {
  t: number;
  longs: number;
  shorts: number;
  /** Events with no side: counted, not drawn, as on the Timeline. */
  noSide: number;
  /** longs + shorts: what the bar draws. */
  events: number;
  /** The amount of those events. */
  usd: number;
  /** The bar covers a whole period. */
  complete: boolean;
}

export interface CountTimeline {
  stepMs: number;
  stepMinutes: number;
  bars: CountBar[];
  completeBars: number;
  /** Median events of the whole periods. */
  median: number | null;
  /** The whole period with the most events (the first of equals). */
  most: CountBar | null;
  /** The whole period with the most dollars: the Timeline's tallest, so its events can be told. */
  costliest: CountBar | null;
  /** Events with no side over the window. */
  noSide: number;
}

export function countTimeline(chart: LiquidationChart): CountTimeline {
  const facts = timeline(chart);
  const bars = facts.bars.map((bar): CountBar => ({ t: bar.t, longs: bar.longCount, shorts: bar.shortCount, noSide: bar.noSideCount, events: bar.longCount + bar.shortCount, usd: bar.drawnUsd, complete: bar.complete }));
  const complete = bars.filter((bar) => bar.complete);
  const most = complete.reduce<CountBar | null>((best, bar) => (bar.events > (best?.events ?? 0) ? bar : best), null);
  const top = facts.busiest[0];
  return {
    stepMs: facts.stepMs,
    stepMinutes: facts.stepMinutes,
    bars,
    completeBars: complete.length,
    median: median(complete.map((bar) => bar.events)),
    most,
    costliest: top ? (bars.find((bar) => bar.t === top.t) ?? null) : null,
    noSide: bars.reduce((sum, bar) => sum + bar.noSide, 0),
  };
}

/** How long apart the words of the time axis are, in minutes, for a window of bars of this length. */
export function markEvery(stepMinutes: number, bars: number): number {
  const windowMinutes = stepMinutes * bars;
  const apart = windowMinutes <= 90 ? 15 : windowMinutes <= 36 * 60 ? 360 : windowMinutes <= 10 * 1440 ? 1440 : 7 * 1440;
  return Math.max(1, Math.round(apart / stepMinutes));
}

/* ------------------------------------------------------------------ */
/* Events against dollars by size                                      */
/* ------------------------------------------------------------------ */

/** "Small" is under this, "large" this much or more: said only when the answer's classes are cut there. */
export const SMALL_UNDER_USD = 1_000;
export const LARGE_FROM_USD = 100_000;

export interface Part {
  eventShare: number;
  usdShare: number;
}

export interface SizeMirror {
  rows: SizeFacts[];
  events: number;
  small: Part | null;
  large: Part | null;
}

export function sizeMirror(block: LiquidationClasses): SizeMirror {
  const facts = sizes(block);
  const part = (bound: number, inside: (row: SizeFacts) => boolean): Part | null => {
    if (facts.events === 0 || !(facts.usd > 0) || !block.boundsUsd.includes(bound)) return null;
    const rows = facts.rows.filter(inside);
    return { eventShare: rows.reduce((sum, row) => sum + row.events, 0) / facts.events, usdShare: rows.reduce((sum, row) => sum + row.usd, 0) / facts.usd };
  };
  return {
    rows: facts.rows,
    events: facts.events,
    small: part(SMALL_UNDER_USD, (row) => row.toUsd !== null && row.toUsd <= SMALL_UNDER_USD),
    large: part(LARGE_FROM_USD, (row) => row.fromUsd >= LARGE_FROM_USD),
  };
}
