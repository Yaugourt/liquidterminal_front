import type { DaySlot } from "@/components/socle/charts/DayBars";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { PmAccountRow, PmHistoryPoint } from "@/services/portfolio-margin";
import { RANGES, type RangeId } from "./model";

/*
 * The readings of a reserve by UTC day, the curve of its rate, and the cover of the borrowers: the pure model of the
 * drawings that ask a question. The contract check runs it on the recorded answers.
 */

/** The borrow rate of a lent reserve, from Hyperliquid's documentation: 5% a year, then 4.75 times the utilization above 80%. */
export const RATE_CURVE = { base: 0.05, slope: 4.75, kink: 0.8 } as const;
export const rateAt = (utilization: number) => RATE_CURVE.base + RATE_CURVE.slope * Math.max(0, utilization - RATE_CURVE.kink);

const DAY_MS = 86_400_000;
/** A reading every 4 hours. */
const A_DAY = 6;

export interface PmDay {
  /** Start of the UTC day, and its date. */
  at: number;
  day: string;
  readings: number;
  /** Not a whole day: not over when the samples were read (its last reading, of 20:00, can already be there), or read fewer than six times. */
  partial: boolean;
  /** Means of the readings of the day, and its highest utilization. */
  utilization: number;
  highest: number;
  borrowRate: number;
  supplyRate: number;
  /** The last reading of the day, in units, and its change since the last reading of the day before (null without one). */
  supplied: number;
  borrowed: number;
  suppliedChange: number | null;
  borrowedChange: number | null;
  /** What the borrowers owed for the day at these readings, in dollars. Null when a reading has no price. */
  interestUsd: number | null;
}

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * One row per UTC day with a reading, oldest first. `readAt`: when the samples were read, which says whether the last day is
 * over. Give it every sample held and cut the days after (`daysIn`): cut first, the first day would lose its own readings
 * and the day it is compared with.
 */
export function dailyRows(points: readonly PmHistoryPoint[], readAt: number): PmDay[] {
  const groups = new Map<number, PmHistoryPoint[]>();
  for (const point of points) {
    const at = Math.floor(point.t / DAY_MS) * DAY_MS;
    groups.set(at, [...(groups.get(at) ?? []), point]);
  }
  return [...groups].map(([at, list]) => {
    const last = list[list.length - 1];
    const before = groups.get(at - DAY_MS)?.at(-1);
    const owed = list.map((point) => (point.oraclePx === null ? null : (point.borrowed * point.oraclePx * point.borrowRate) / 365));
    return {
      at,
      day: new Date(at).toISOString().slice(0, 10),
      readings: list.length,
      partial: list.length < A_DAY || at + DAY_MS > readAt,
      utilization: mean(list.map((point) => point.utilization)),
      highest: Math.max(...list.map((point) => point.utilization)),
      borrowRate: mean(list.map((point) => point.borrowRate)),
      supplyRate: mean(list.map((point) => point.supplyRate)),
      supplied: last.supplied,
      borrowed: last.borrowed,
      suppliedChange: before ? last.supplied - before.supplied : null,
      borrowedChange: before ? last.borrowed - before.borrowed : null,
      interestUsd: owed.every((usd): usd is number => usd !== null) ? mean(owed) : null,
    };
  });
}

/** The days of a range: the last 7 or 30 UTC days, the one still running among them, each with all its readings. */
export function daysIn(rows: readonly PmDay[], range: RangeId): PmDay[] {
  const span = RANGES.find((entry) => entry.value === range)?.ms ?? null;
  if (span === null || rows.length === 0) return [...rows];
  const last = rows[rows.length - 1].at;
  return rows.filter((row) => row.at > last - span);
}

/**
 * What an amount did over the days given, from the last reading before them (the first day's own one when nothing was read
 * the day before): the sum of the changes drawn, when no day is missing.
 */
export function movedOver(rows: readonly PmDay[], side: "supplied" | "borrowed"): { change: number; from: number } | null {
  if (rows.length === 0) return null;
  const from = rows[0][side] - ((side === "supplied" ? rows[0].suppliedChange : rows[0].borrowedChange) ?? 0);
  return { change: rows[rows.length - 1][side] - from, from };
}

/** The rows with a day without any reading as an empty slot, and the newest `most` days only. */
export function daySlotsOf(rows: readonly PmDay[], value: (row: PmDay) => number | null, most: number): DaySlot[] {
  if (rows.length === 0) return [];
  const byDay = new Map(rows.map((row) => [row.at, row]));
  const to = rows[rows.length - 1].at;
  const from = Math.max(rows[0].at, to - (most - 1) * DAY_MS);
  return Array.from({ length: Math.round((to - from) / DAY_MS) + 1 }, (_, i) => {
    const row = byDay.get(from + i * DAY_MS);
    return { day: new Date(from + i * DAY_MS).toISOString().slice(0, 10), value: row ? value(row) : null, ...(row?.partial ? { partial: true } : {}) };
  });
}

/**
 * Among the days with a change that were over when the samples were read, those the supply grew on. The day still
 * running is not one of them, whatever it shows so far.
 */
export function grownDays(rows: readonly PmDay[], readAt: number): { grew: number; of: number } {
  const whole = rows.flatMap((row) => (row.suppliedChange !== null && row.at + DAY_MS <= readAt ? [row.suppliedChange] : []));
  return { grew: whole.filter((change) => change > 0).length, of: whole.length };
}

/** Among the whole days, those a lent reserve went past the bend of its curve at one reading or more. */
export function daysPastKink(rows: readonly PmDay[]): { past: number; days: number } {
  const whole = rows.filter((row) => !row.partial);
  return { past: whole.filter((row) => row.highest > RATE_CURVE.kink).length, days: whole.length };
}

export interface CoverRow {
  address: string;
  debtUsd: number;
  /** What it posts of the token, and its perp short on the same coin, in dollars. */
  heldUsd: number;
  shortUsd: number;
  /** What the short covers: no more than the account itself posts. The rest of a larger short covers nobody else. */
  coveredUsd: number;
}
export interface Cover {
  rows: CoverRow[];
  heldUsd: number;
  /** The sum of what each account covers of its own, never the sum of the shorts. */
  coveredUsd: number;
  /** Borrowers whose short is larger than what they post. */
  over: number;
  /** Borrowers without any short on the coin. */
  bare: number;
}
/**
 * Which borrowers the cover is counted on: the answer holds the first ones by debt only. `read`: how many it holds;
 * `withDebt`: how many were found, said beside it when there are more.
 */
export const countedText = (read: number, withDebt: number): string => `${formatCount(read)}${withDebt > read ? ` of ${formatCount(withDebt)}` : ""}, by debt`;

/** Those of `borrowers` that post `token` as collateral, by debt, with their short on it. Null when none does. */
export function coverOf(borrowers: readonly PmAccountRow[], token: string): Cover | null {
  const rows = borrowers.flatMap((row): CoverRow[] => {
    const held = row.collateral.filter((part) => part.name === token);
    if (held.length === 0 || held.some((part) => part.usd === null)) return [];
    const heldUsd = held.reduce((sum, part) => sum + (part.usd ?? 0), 0);
    const shortUsd = row.shorts.filter((short) => short.coin === token).reduce((sum, short) => sum + short.notionalUsd, 0);
    return heldUsd > 0 ? [{ address: row.address, debtUsd: row.debtUsd, heldUsd, shortUsd, coveredUsd: Math.min(heldUsd, shortUsd) }] : [];
  });
  if (rows.length === 0) return null;
  const sum = (value: (row: CoverRow) => number) => rows.reduce((total, row) => total + value(row), 0);
  return { rows: rows.sort((a, b) => b.debtUsd - a.debtUsd), heldUsd: sum((row) => row.heldUsd), coveredUsd: sum((row) => row.coveredUsd), over: rows.filter((row) => row.shortUsd > row.heldUsd).length, bare: rows.filter((row) => row.shortUsd === 0).length };
}
