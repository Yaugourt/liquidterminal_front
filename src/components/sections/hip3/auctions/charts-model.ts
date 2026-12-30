import type { Hip3RegistrationsByMonth } from "@/services/hip3";
import { lastFullMonth, monthParts, type MonthParts } from "../shared/months";

/** The pure model of the charts of the HIP-3 Auctions tab: the attempts to register a market, month by month, and which DEX registered in which month. */

export interface Attempts extends MonthParts {
  months: string[];
  registered: number[];
  failed: number[];
  totalRegistered: number;
  totalFailed: number;
  /** Failed over all attempts, null with none. */
  failedShare: number | null;
  firstAt: number | null;
  lastFull: number | null;
}

/** Every attempt kept, by month. The window of the page does not apply. Null with no month. */
export function attemptsByMonth(data: Hip3RegistrationsByMonth, readAt: number | null): Attempts | null {
  const { months, firstAt } = data;
  if (months.length === 0) return null;
  const registered = months.map((_, i) => data.registered[i] ?? 0);
  const failed = months.map((_, i) => data.failed[i] ?? 0);
  const totalRegistered = registered.reduce((sum, n) => sum + n, 0);
  const totalFailed = failed.reduce((sum, n) => sum + n, 0);
  const parts = monthParts(months, firstAt, readAt);
  return {
    ...parts,
    months: [...months],
    registered,
    failed,
    totalRegistered,
    totalFailed,
    failedShare: totalRegistered + totalFailed > 0 ? totalFailed / (totalRegistered + totalFailed) : null,
    firstAt,
    lastFull: lastFullMonth(months, parts),
  };
}

/** The DEXs with a lane of their own; the others share one. */
export const DEX_LANES = 8;

export interface DexLane {
  /** The DEX; null for the registrations whose name carries none. Meaningless on the lane of the others. */
  dex: string | null;
  /** The DEXs of the lane of the others, or empty on a DEX's own lane. */
  others: Array<string | null>;
  /** Markets registered in each month. */
  counts: number[];
  total: number;
}

export interface DexTimeline extends MonthParts {
  months: string[];
  /** The most registrations first, the others last. */
  lanes: DexLane[];
  /** DEXs that registered a market (the unnamed ones are not a DEX). */
  dexes: number;
  lastFull: number | null;
  /** The DEXs that registered in the last full month, the most first. */
  inLastFull: Array<string | null>;
  /** The most markets one lane registered in one month. */
  most: number;
}

/** Which DEX registered markets in which month, all time. Null with no month or no registration. */
export function dexTimeline(data: Hip3RegistrationsByMonth, readAt: number | null): DexTimeline | null {
  const { months, firstAt } = data;
  const all = data.byDex
    .map((entry) => {
      const counts = months.map((_, i) => entry.registered[i] ?? 0);
      return { dex: entry.dex, others: [] as Array<string | null>, counts, total: counts.reduce((sum, n) => sum + n, 0) };
    })
    .filter((lane) => lane.total > 0)
    .sort((a, b) => b.total - a.total || String(a.dex).localeCompare(String(b.dex)));
  if (months.length === 0 || all.length === 0) return null;
  const rest = all.slice(DEX_LANES);
  // One DEX alone keeps its own lane.
  const lanes: DexLane[] =
    rest.length > 1
      ? [
          ...all.slice(0, DEX_LANES),
          { dex: null, others: rest.map((lane) => lane.dex), counts: months.map((_, i) => rest.reduce((sum, lane) => sum + lane.counts[i], 0)), total: rest.reduce((sum, lane) => sum + lane.total, 0) },
        ]
      : all;
  const parts = monthParts(months, firstAt, readAt);
  const lastFull = lastFullMonth(months, parts);
  return {
    ...parts,
    months: [...months],
    lanes,
    dexes: all.filter((lane) => lane.dex !== null).length,
    lastFull,
    inLastFull: lastFull === null ? [] : all.filter((lane) => lane.counts[lastFull] > 0).sort((a, b) => b.counts[lastFull] - a.counts[lastFull]).map((lane) => lane.dex),
    most: Math.max(...lanes.flatMap((lane) => lane.counts)),
  };
}

/** The latest month each DEX registered a market in; a DEX with none is not listed. */
export function latestMonths(data: Hip3RegistrationsByMonth): Map<string | null, string> {
  const latest = new Map<string | null, string>();
  for (const entry of data.byDex) {
    for (let i = data.months.length - 1; i >= 0; i--) {
      if ((entry.registered[i] ?? 0) > 0) {
        latest.set(entry.dex, data.months[i]);
        break;
      }
    }
  }
  return latest;
}
