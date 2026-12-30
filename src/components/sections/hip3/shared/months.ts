/** The UTC months of the two charts of registrations by month (`2026-12`): their words and which of them are whole. Pure. */

/** Under this many months, the figures say it better than bars. */
export const MIN_MONTHS = 5;

const NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const monthOf = (ms: number): string => new Date(ms).toISOString().slice(0, 7);

/** `Oct 2025`. */
export const monthName = (month: string): string => `${NAMES[Number(month.slice(5, 7)) - 1] ?? ""} ${month.slice(0, 4)}`;

/** `Oct '25`, under a bar: with the full year two words would not fit a phone. */
export const monthTick = (month: string): string => `${NAMES[Number(month.slice(5, 7)) - 1] ?? ""} '${month.slice(2, 4)}`;

export interface MonthParts {
  /** Index of the month still under way at the read, null when the last month of the record is over. */
  running: number | null;
  /** True when the record starts inside the first month, which is then read in part. */
  firstPartial: boolean;
}

/** Which months are read in part: the one the record starts in, and the one of the read. */
export function monthParts(months: readonly string[], firstAt: number | null, readAt: number | null): MonthParts {
  const running = readAt === null ? -1 : months.indexOf(monthOf(readAt));
  const first = months[0];
  return {
    running: running < 0 ? null : running,
    firstPartial: first !== undefined && firstAt !== null && monthOf(firstAt) === first && firstAt > Date.parse(`${first}-01T00:00:00Z`),
  };
}

/** The last month that is whole, or null: neither the one under way nor the one the record starts in. */
export function lastFullMonth(months: readonly string[], parts: MonthParts): number | null {
  for (let i = months.length - 1; i >= 0; i--) if (i !== parts.running && !(i === 0 && parts.firstPartial)) return i;
  return null;
}
