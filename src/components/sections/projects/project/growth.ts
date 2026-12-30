import type { ProjectHistory } from "@/services/projects";

/* What the stored days of one project say, once its dollars and its count in HYPE start from the same point. Pure arithmetic. */

/** The longest window drawn: a year, or everything stored when there is less. */
const WINDOW_DAYS = 365;
/** Under this many days with both figures there is no curve to read. */
const LEAST_DAYS = 14;
/** The first day drawn must hold this much: from $300 on, any project has "grown a thousand times". */
export const GROWTH_FLOOR_USD = 100_000;

export interface Growth {
  days: string[];
  /** Both lines at 100 on the first day. */
  usd: Array<number | null>;
  hype: Array<number | null>;
  /** The last day with both figures, against the first: 0.5 is +50%. */
  usdChange: number;
  hypeChange: number;
  lastDay: string;
}

/** Null when there is no day at or above the floor to start from, or too few after it. */
export function growthOf({ days, tvlUsd, inHype }: ProjectHistory): Growth | null {
  const both = (index: number) => tvlUsd[index] !== null && inHype[index] !== null && (inHype[index] as number) > 0;
  let first = Math.max(0, days.length - WINDOW_DAYS);
  while (first < days.length && !(both(first) && (tvlUsd[first] as number) >= GROWTH_FLOOR_USD)) first += 1;
  let last = days.length - 1;
  while (last > first && !both(last)) last -= 1;
  if (first >= days.length || last - first + 1 < LEAST_DAYS) return null;
  const [usd0, hype0] = [tvlUsd[first] as number, inHype[first] as number];
  const from = (values: ReadonlyArray<number | null>, base: number) => values.slice(first, last + 1).map((value) => (value === null ? null : (value / base) * 100));
  return { days: days.slice(first, last + 1), usd: from(tvlUsd, usd0), hype: from(inHype, hype0), usdChange: (tvlUsd[last] as number) / usd0 - 1, hypeChange: (inHype[last] as number) / hype0 - 1, lastDay: days[last] };
}

export interface MonthRow {
  /** `2026-11`. */
  month: string;
  /** The last stored day of the month: what the two figures are read on. */
  day: string;
  usd: number;
  hype: number | null;
  /** Against the last day of the month before. */
  usdChange: number | null;
  hypeChange: number | null;
}

/** The project at the end of each month, the newest first. The month under way ends on its last stored day. */
export function monthRows({ days, tvlUsd, inHype }: ProjectHistory): MonthRow[] {
  const ends = new Map<string, number>();
  days.forEach((day, index) => {
    if (tvlUsd[index] !== null) ends.set(day.slice(0, 7), index);
  });
  const rows: MonthRow[] = [];
  let before: MonthRow | null = null;
  for (const [month, index] of ends) {
    const [usd, hype] = [tvlUsd[index] as number, inHype[index]];
    const change = (now: number | null, then: number | null | undefined) => (now === null || then == null || then <= 0 ? null : now / then - 1);
    const row: MonthRow = { month, day: days[index], usd, hype, usdChange: change(usd, before?.usd), hypeChange: change(hype, before?.hype) };
    rows.push(row);
    before = row;
  }
  return rows.reverse();
}
