import type { Hip3ShareData, Hip3ShareGap, Hip3ShareMeasure } from "@/services/hip3";

/**
 * The arithmetic of the share panels, worked out from the answer of `/hip3/share`. Pure, with type imports only, so
 * `scripts/check-hip3-contract.mjs` can run it on the fixtures.
 */

export const shareOf = (part: number | null | undefined, whole: number | null | undefined): number | null =>
  typeof part === "number" && typeof whole === "number" && whole > 0 ? part / whole : null;

/** One share per day of a measure; null where the day cannot be compared. */
export const shareSeries = (measure: Hip3ShareMeasure): Array<number | null> => measure.hip3Usd.map((value, i) => shareOf(value, measure.totalUsd[i]));

/** The latest day that has a value, or null. */
export function lastIndex(values: ReadonlyArray<number | null>): number | null {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] !== null) return i;
  return null;
}

/** Weeks back a day is compared with: one month, on the same weekday (weekends do not trade like weekdays). */
export const COMPARE_WEEKS = 4;

/**
 * The day the day at `at` is compared with: the same weekday four weeks before. When that day has no value or is before
 * the record, the same weekday whose distance is nearest to four weeks (the older one on a tie). Null when no earlier
 * day of that weekday has a value. The days are consecutive, so seven slots are one week.
 */
export function compareIndex(values: ReadonlyArray<number | null>, at: number): number | null {
  let best: number | null = null;
  for (let weeks = 1; at - weeks * 7 >= 0; weeks++) {
    if (values[at - weeks * 7] === null) continue;
    if (best === null || Math.abs(weeks - COMPARE_WEEKS) <= Math.abs((at - best) / 7 - COMPARE_WEEKS)) best = at - weeks * 7;
  }
  return best;
}

export interface SharePoint {
  day: string;
  share: number;
}

/** The last share of a series and the one it is compared with. */
export function shareChange(days: readonly string[], values: ReadonlyArray<number | null>): { last: SharePoint | null; before: SharePoint | null } {
  const at = lastIndex(values);
  if (at === null) return { last: null, before: null };
  const then = compareIndex(values, at);
  return { last: { day: days[at], share: values[at] as number }, before: then === null ? null : { day: days[then], share: values[then] as number } };
}

export interface ShareView {
  days: readonly string[];
  volume: Array<number | null>;
  oi: Array<number | null>;
}

export const shareView = (data: Hip3ShareData): ShareView => ({ days: data.days, volume: shareSeries(data.volume), oi: shareSeries(data.openInterest) });

/** Days of the window that have no point on at least one line, by reason. A day is counted once. */
export function gapCounts(...gaps: ReadonlyArray<ReadonlyArray<Hip3ShareGap | null>>): { notSampled: number; missing: number } {
  let notSampled = 0;
  let missing = 0;
  const length = gaps[0]?.length ?? 0;
  for (let i = 0; i < length; i++) {
    if (gaps.some((list) => list[i] === "not_sampled")) notSampled++;
    else if (gaps.some((list) => list[i] === "markets_missing")) missing++;
  }
  return { notSampled, missing };
}

/** The notes of a legend about the days without a point. */
export function gapNotes(counts: { notSampled: number; missing: number }): string[] {
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  return [
    ...(counts.notSampled > 0 ? [`${days(counts.notSampled)} not recorded`] : []),
    ...(counts.missing > 0 ? [`${days(counts.missing)} not compared, markets missing from the record`] : []),
  ];
}

/** A fraction for an axis: `0%`, `25%`, `2.5%`. */
export const axisShare = (fraction: number) => `${Number((fraction * 100).toFixed(1))}%`;
