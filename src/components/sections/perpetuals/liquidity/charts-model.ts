import type { LiquidityRows, LiquiditySeries } from "@/services/perps";
import { median } from "../markets/charts-model";

/** The two charts of the Liquidity tab: bids against asks by market, and the hours of the week when a book is thin. Pure. */

/* ------------------------------------------------------------------ */
/* Bid and ask depth by market                                         */
/* ------------------------------------------------------------------ */

/** Markets drawn: the deepest of the scope. */
export const DEPTH_ROWS = 10;
export const DEPTH_BAND = 50;

export interface SidesRow {
  id: string;
  /** Dollars resting within the band on each side: exact, or the lower bound of an aggregated book. */
  bidUsd: number;
  askUsd: number;
  bidUpperUsd: number;
  askUpperUsd: number;
  /** (bid - ask) / (bid + ask), from the two figures drawn, as the table's imbalance. */
  imbalance: number;
  /** Which side is the thinner is settled: even the most the thinner side can hold is under the other. */
  settled: boolean;
  readAt: number;
}

export interface Sides {
  rows: SidesRow[];
  /** Markets with a read that have both sides of the band, and those that lack one. */
  withBoth: number;
  lacking: number;
}

export function depthSides(block: LiquidityRows): Sides {
  const all = block.rows.flatMap((row): SidesRow[] => {
    const { bid, ask, imbalance } = row.bands[DEPTH_BAND];
    if (bid.usd === null || ask.usd === null || imbalance === null) return [];
    const bidUpperUsd = bid.upperUsd ?? bid.usd;
    const askUpperUsd = ask.upperUsd ?? ask.usd;
    return [{ id: row.id, bidUsd: bid.usd, askUsd: ask.usd, bidUpperUsd, askUpperUsd, imbalance, settled: bid.usd > askUpperUsd || ask.usd > bidUpperUsd, readAt: row.readAt }];
  });
  all.sort((a, b) => b.bidUsd + b.askUsd - (a.bidUsd + a.askUsd) || a.id.localeCompare(b.id));
  return { rows: all.slice(0, DEPTH_ROWS), withBoth: all.length, lacking: block.rows.length - all.length };
}

/* ------------------------------------------------------------------ */
/* Hours when a book is thin                                           */
/* ------------------------------------------------------------------ */

/** The history the grid reads: the longest the route gives. */
export const THIN_WINDOW_HOURS = 720;
/** Under five days of hourly samples most of the week has no cell. */
export const THIN_MIN_HOURS = 120;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export interface ThinCell {
  /** Median spread in bp of the samples of this weekday and hour; null without one. */
  spread: number | null;
  samples: number;
}

export interface ThinHours {
  /** Seven rows, Monday first, of 24 UTC hours. */
  cells: ThinCell[][];
  /** Hours with a spread, and the hours of the window. */
  present: number;
  hours: number;
  /** Samples in a cell: the least, the middle and the most, over the cells that have one. Cells with none. */
  samples: { least: number; typical: number; most: number } | null;
  emptyCells: number;
  /** The scale of the colour: the tightest cell, and the spread from which the colour is full (19 cells in 20 are under it). */
  low: number;
  full: number;
  widest: { day: number; hour: number; spread: number; samples: number } | null;
  tightest: { day: number; hour: number; spread: number; samples: number } | null;
}

export function thinHours(series: Pick<LiquiditySeries, "times" | "spreadBp">): ThinHours {
  const values: number[][][] = WEEKDAYS.map(() => Array.from({ length: 24 }, () => []));
  let present = 0;
  series.times.forEach((time, index) => {
    const spread = series.spreadBp[index];
    if (spread === null || spread === undefined) return;
    const at = new Date(time);
    values[(at.getUTCDay() + 6) % 7][at.getUTCHours()].push(spread);
    present += 1;
  });
  const cells = values.map((day) => day.map((samples): ThinCell => ({ spread: median(samples), samples: samples.length })));
  const read = cells.flatMap((day, weekday) => day.flatMap((cell, hour) => (cell.spread === null ? [] : [{ day: weekday, hour, spread: cell.spread, samples: cell.samples }])));
  const sorted = read.map((cell) => cell.spread).sort((a, b) => a - b);
  const counts = read.map((cell) => cell.samples).sort((a, b) => a - b);
  return {
    cells,
    present,
    hours: series.times.length,
    samples: counts.length === 0 ? null : { least: counts[0], typical: counts[Math.floor((counts.length - 1) / 2)], most: counts[counts.length - 1] },
    emptyCells: 7 * 24 - read.length,
    low: sorted[0] ?? 0,
    full: sorted[Math.ceil((sorted.length - 1) * 0.95)] ?? 0,
    widest: read.reduce<ThinHours["widest"]>((best, cell) => (best === null || cell.spread > best.spread ? cell : best), null),
    tightest: read.reduce<ThinHours["tightest"]>((best, cell) => (best === null || cell.spread < best.spread ? cell : best), null),
  };
}

/** How strongly a cell is drawn, 0 (the tightest) to 1 (the wide end of the scale and past it). */
export const thinStrength = (spread: number, low: number, full: number) => (full > low ? Math.min(1, Math.max(0, (spread - low) / (full - low))) : 0.5);
