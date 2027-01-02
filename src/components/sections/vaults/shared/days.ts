import type { DaySlot } from "@/components/socle/charts/DayBars";
import { DAY_MS } from "./format";

/*
 * Results by UTC day, for the bars of a gain day by day. A day runs between two readings, so it is rarely 24 hours: its bounds
 * are kept, and the panels say how long the days are. Pure: the contract check runs it on the recorded answers.
 */

export interface DayResult {
  /** UTC date, `2026-12-05`. */
  day: string;
  from: number;
  to: number;
  usd: number;
  /** The day is not over at its last reading. */
  running?: boolean;
}

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The gain of each UTC day of a series `[time, value, gain since its start]`: from the last point of the day before to the last
 * point of the day. A day without a point, or after one, has no result: nothing is spread over a hole.
 */
export function dayGains(points: readonly (readonly [number, number, number])[]): DayResult[] {
  const last = new Map<number, { at: number; gain: number }>();
  for (const [at, , gain] of points) last.set(Math.floor(at / DAY_MS), { at, gain });
  return [...last].flatMap(([day, now]) => {
    const before = last.get(day - 1);
    if (!before) return [];
    const newest = points[points.length - 1][0];
    return [{ day: dayOf(day * DAY_MS), from: before.at, to: now.at, usd: now.gain - before.gain, ...(now.at === newest ? { running: true } : {}) }];
  });
}

/** The results on the calendar days `daySlots` draws: that of the newest day and those of the `most - 1` days before it. */
export function lastDays<T extends { day: string }>(days: readonly T[], most: number): T[] {
  if (days.length === 0) return [];
  const from = Date.parse(days[days.length - 1].day) - (most - 1) * DAY_MS;
  return days.filter((row) => Date.parse(row.day) >= from);
}

/** One slot a day from the first result to the last, a day without one left empty. `most`: the newest days kept. */
export function daySlots(days: readonly DayResult[], most: number): DaySlot[] {
  if (days.length === 0) return [];
  const byDay = new Map(days.map((row) => [row.day, row]));
  const to = Date.parse(days[days.length - 1].day);
  const from = Math.max(Date.parse(days[0].day), to - (most - 1) * DAY_MS);
  return Array.from({ length: Math.round((to - from) / DAY_MS) + 1 }, (_, i) => {
    const day = dayOf(from + i * DAY_MS);
    const row = byDay.get(day);
    return { day, value: row ? row.usd : null, ...(row?.running ? { partial: true } : {}) };
  });
}

/** "A day runs between two readings, 16 to 31 hours apart". */
export function dayHoursText(days: readonly { from: number; to: number }[]): string {
  const hours = days.map(({ from, to }) => Math.round((to - from) / 3_600_000));
  const [least, most] = [Math.min(...hours), Math.max(...hours)];
  return `A day runs between two readings, ${least === most ? least : `${least} to ${most}`} hours apart`;
}
