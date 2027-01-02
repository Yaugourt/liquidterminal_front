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

/** `2026-01` gives `2025-12`. */
function monthBefore(month: string): string {
  const [year, number] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
  return number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, "0")}`;
}

/** The project at the end of each month, the newest first. A month ends on its last stored day. */
export function monthRows({ days, tvlUsd, inHype }: ProjectHistory): MonthRow[] {
  const ends = new Map<string, number>();
  days.forEach((day, index) => {
    if (tvlUsd[index] !== null) ends.set(day.slice(0, 7), index);
  });
  const rows: MonthRow[] = [];
  let before: MonthRow | null = null;
  for (const [month, index] of ends) {
    const [usd, hype] = [tvlUsd[index] as number, inHype[index]];
    // After a month with no figure there is no change to give: it would be that of two months.
    if (before?.month !== monthBefore(month)) before = null;
    const change = (now: number | null, then: number | null | undefined) => (now === null || then == null || then <= 0 ? null : now / then - 1);
    const row: MonthRow = { month, day: days[index], usd, hype, usdChange: change(usd, before?.usd), hypeChange: change(hype, before?.hype) };
    rows.push(row);
    before = row;
  }
  return rows.reverse();
}

/** The most months drawn: a year, so no name of a month is written twice. */
const MOST_MONTHS = 12;
/** Under this many known months there is nothing to compare: the table says them. */
const LEAST_MONTHS = 3;

export interface MonthMove {
  month: string;
  /** What the project holds at its end, or null for a month with no figure. */
  row: MonthRow | null;
  /** False when the month before it is stored in part: its change then starts before the month does. */
  startsWhole: boolean;
  /** The HYPE it is worth at its end, less what it was worth at the end of the month before. */
  change: number | null;
}

/** The newest month when it is the month of `now`, in UTC: it is still running. */
export function monthUnderWay(rows: readonly MonthRow[], now: number): MonthRow | null {
  const newest = rows[0];
  return newest !== undefined && newest.month === new Date(now).toISOString().slice(0, 7) ? newest : null;
}

/** False when the last stored day of the month is not its last day: the stored days stop before its end. */
export function endsItsMonth({ month, day }: MonthRow): boolean {
  return new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 7) !== month;
}

/** By how much the project moved in each of the last months, counted in HYPE, the oldest first. Empty when too few are known. */
export function monthMoves(history: ProjectHistory): MonthMove[] {
  const rows = new Map(monthRows(history).map((row) => [row.month, row]));
  const newest = [...rows.keys()][0];
  if (newest === undefined) return [];
  const moves: MonthMove[] = [];
  for (let month = newest; moves.length < MOST_MONTHS; month = monthBefore(month)) {
    const [row, before] = [rows.get(month) ?? null, rows.get(monthBefore(month)) ?? null];
    const change = row === null || before === null || row.hype === null || before.hype === null ? null : row.hype - before.hype;
    moves.unshift({ month, row, startsWhole: before === null || endsItsMonth(before), change });
  }
  // The months before its first known move are no gap: it had none yet.
  const first = moves.findIndex((move) => move.change !== null);
  const known = first < 0 ? [] : moves.slice(first);
  return known.filter((move) => move.change !== null).length < LEAST_MONTHS ? [] : known;
}
