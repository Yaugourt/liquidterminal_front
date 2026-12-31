import type { DayChange } from "./charts-model";

/*
 * What the panel of the day-by-day change of a spot balance says beside its bars. Pure arithmetic, checked by
 * `scripts/charts/stable-supply.check.mjs`.
 */

export interface ReadChange {
  at: number;
  change: number;
}
export interface ChangeFacts {
  /** The full days with a change: both of their readings are there. */
  read: number;
  up: number;
  down: number;
  /** Full days without a change: one of the two readings is missing. */
  missing: number;
  /** The latest full day with a change. */
  last: ReadChange | null;
  rise: ReadChange | null;
  fall: ReadChange | null;
}

/** The day in progress is left out: its change is not the change of a day yet. */
export function changeFacts(changes: readonly DayChange[]): ChangeFacts {
  const full = changes.filter((one) => !one.running);
  const read = full.flatMap((one): ReadChange[] => (one.change === null ? [] : [{ at: one.at, change: one.change }]));
  const rises = read.filter((one) => one.change > 0);
  const falls = read.filter((one) => one.change < 0);
  return {
    read: read.length,
    up: rises.length,
    down: falls.length,
    missing: full.length - read.length,
    last: read.at(-1) ?? null,
    rise: rises.length > 0 ? rises.reduce((best, one) => (one.change > best.change ? one : best)) : null,
    fall: falls.length > 0 ? falls.reduce((best, one) => (one.change < best.change ? one : best)) : null,
  };
}
