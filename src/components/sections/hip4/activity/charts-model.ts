import type { Hip4ActivityDay, Hip4ActivitySizes, Hip4ActivityStep, Hip4SizeClass, Hip4TradedMarket } from "@/services/hip4";
import { daySlots, partOf, sizeClassId } from "./model";

/** What the charts of the Activity tab draw, computed from the two answers. Pure, no HTTP layer: `scripts/charts/hip4-activity.check.mjs` reads it. */

/** Under this many points there is no curve to read. */
export const MIN_POINTS = 5;

/** Under this many fills counted the shares of the size classes are not drawn: one fill would be a whole percent. */
export const SIZE_FLOOR = 100;

export interface RatioDay {
  at: number;
  /** Null for a day the series does not hold. */
  point: Hip4ActivityDay | null;
  /** Null for such a day, and for a day whose divisor is 0: a gap, never a 0. */
  value: number | null;
}

export interface RatioSeries {
  days: RatioDay[];
  /** Days that have a value. */
  drawn: number;
  /** Days of the axis the series does not hold. */
  missing: number;
  /** Days it holds whose divisor is 0. */
  undivided: number;
}

function ratioSeries(points: readonly Hip4ActivityDay[], over: (point: Hip4ActivityDay) => number, under: (point: Hip4ActivityDay) => number): RatioSeries {
  const days = daySlots(points).map(({ at, point }) => ({ at, point, value: point && under(point) > 0 ? over(point) / under(point) : null }));
  const drawn = days.filter((day) => day.value !== null).length;
  const missing = days.filter((day) => day.point === null).length;
  return { days, drawn, missing, undivided: days.length - drawn - missing };
}

/** USDC bought over the fills of a day. The buys alone, over the fills of both sides: it is not the size of a fill. */
export const buyPerFill = (points: readonly Hip4ActivityDay[]): RatioSeries => ratioSeries(points, (point) => point.buyNotionalUsdc, (point) => point.fills);

/** The fees of a day for 10,000 USDC bought that day: a ratio of two sums, not a fee rate. */
export const feesPerTenThousand = (points: readonly Hip4ActivityDay[]): RatioSeries => ratioSeries(points, (point) => point.feesUsdc * 10_000, (point) => point.buyNotionalUsdc);

/** A mark of the time axis on the first day of each month, with the year on a January. */
export function monthMarks(days: ReadonlyArray<{ at: number }>): Array<{ index: number; at: number; year: boolean }> {
  return days.flatMap(({ at }, index) => {
    const date = new Date(at);
    return date.getUTCDate() === 1 ? [{ index, at, year: date.getUTCMonth() === 0 }] : [];
  });
}

/** The slot of each step of the series inside the days drawn. */
export function stepSlots(steps: readonly Hip4ActivityStep[], days: ReadonlyArray<{ at: number }>): Array<{ index: number; at: number }> {
  return steps.flatMap((step) => {
    const index = days.findIndex((day) => day.at === step.at);
    return index < 0 ? [] : [{ index, at: step.at }];
  });
}

export interface RankPoint {
  rank: number;
  title: string;
  share: number | null;
  /** The share of the contracts held by the markets down to this rank. */
  cumulative: number;
}

/** The markets of the list in its order, down to the last one whose cumulative share is known. */
export function concentration(rows: readonly Hip4TradedMarket[]): RankPoint[] {
  const points: RankPoint[] = [];
  for (const [index, row] of rows.entries()) {
    if (row.cumulativeShare === null) break;
    points.push({ rank: index + 1, title: row.title, share: row.shareOfContracts, cumulative: row.cumulativeShare });
  }
  return points;
}

/** The first rank from which the markets hold `part` of the contracts; null when the list stops before. */
export const ranksToHold = (points: readonly RankPoint[], part: number): number | null => points.find((point) => point.cumulative >= part)?.rank ?? null;

export interface SizeShare {
  id: string;
  size: Hip4SizeClass;
  /** Its part of the fills counted, and of their contracts. */
  fills: number;
  contracts: number | null;
}

/** The two shares of each size class; no row under the floor of fills. */
export function sizeShares(data: Hip4ActivitySizes): SizeShare[] {
  if (data.fills < SIZE_FLOOR) return [];
  return data.classes.map((size) => ({ id: sizeClassId(size), size, fills: partOf(size.fills, data.fills) ?? 0, contracts: partOf(size.contracts, data.contracts) }));
}
