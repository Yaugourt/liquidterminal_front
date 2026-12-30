import type { BuybackPrices } from "@/services/hype";
import { daysBetween } from "../shared/format";
import { medianOf } from "../shared/stats";

/* What the fund paid beside the prices of the day, from the days it was read whole. */

export type PriceRow = BuybackPrices["days"][number];
/** Where the average price paid sits between the lowest price of the day (0) and the highest (1). Null when the two are the same. */
export const placeInRange = (row: PriceRow): number | null => (row.highUsd > row.lowUsd ? (row.averagePriceUsd - row.lowUsd) / (row.highUsd - row.lowUsd) : null);

/** A comparison of days needs this many of them. */
export const DAYS_NEEDED = 5;

export interface PriceBin {
  from: number;
  to: number;
  hype: number;
  days: number;
}
/** The HYPE bought by price, each day counted whole at its average price, in five to ten steps of a round width. */
export function priceBins(rows: readonly PriceRow[]): PriceBin[] {
  if (rows.length < DAYS_NEEDED) return [];
  const prices = rows.map((row) => row.averagePriceUsd);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const width = [0.5, 1, 2, 5, 10, 20, 50, 100].find((step) => (high - low) / step <= 9) ?? 200;
  const first = Math.floor(low / width);
  const count = Math.floor(high / width) - first + 1;
  const bins = Array.from({ length: count }, (_, i): PriceBin => ({ from: (first + i) * width, to: (first + i + 1) * width, hype: 0, days: 0 }));
  for (const row of rows) {
    const bin = bins[Math.min(count - 1, Math.floor(row.averagePriceUsd / width) - first)];
    bin.hype += row.boughtHype;
    bin.days += 1;
  }
  return bins;
}

export interface Dips {
  rows: Array<PriceRow & { change: number }>;
  /** Median HYPE bought on the days HYPE closed lower, and on the others. Null with too few of them. */
  fell: { days: number; hype: number | null };
  rose: { days: number; hype: number | null };
}
/** The buys of each day against the change of the price that day. */
export function dips(data: BuybackPrices): Dips | null {
  const rows = data.days.filter((row): row is PriceRow & { change: number } => row.change !== null && row.boughtHype > 0);
  if (rows.length < DAYS_NEEDED) return null;
  const side = (days: typeof rows) => ({ days: days.length, hype: days.length >= 3 ? medianOf(days.map((row) => row.boughtHype)) : null });
  return { rows, fell: side(rows.filter((row) => row.change < 0)), rose: side(rows.filter((row) => row.change >= 0)) };
}

export interface Running {
  days: string[];
  /** HYPE bought since the first day, day after day. Null on a day not read: the total goes on without it. */
  hype: Array<number | null>;
  usd: Array<number | null>;
  totalHype: number;
  totalUsd: number;
  notRead: number;
}
/** The running total of the stored days, on an even axis. */
export function runningTotal(days: readonly { day: string; hype: number; usd: number }[]): Running | null {
  if (days.length < DAYS_NEEDED) return null;
  const read = new Map(days.map((row) => [row.day, row]));
  const axis = daysBetween(days[0].day, days[days.length - 1].day);
  let [hype, usd] = [0, 0];
  const out: Running = { days: axis, hype: [], usd: [], totalHype: 0, totalUsd: 0, notRead: 0 };
  for (const day of axis) {
    const row = read.get(day);
    if (!row) {
      out.notRead += 1;
      out.hype.push(null);
      out.usd.push(null);
      continue;
    }
    hype += row.hype;
    usd += row.usd;
    out.hype.push(hype);
    out.usd.push(usd);
  }
  return { ...out, totalHype: hype, totalUsd: usd };
}
