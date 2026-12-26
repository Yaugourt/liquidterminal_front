import type { ActivityHours, ActivityPoint, ActivitySeries, ActivitySeriesWindow } from "@/services/traders";

const HOUR = 3_600_000;

export const SERIES_OPTIONS: ReadonlyArray<{ value: ActivitySeriesWindow; label: string }> = [
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "all", label: "All kept" },
];
export const HOURS_OPTIONS: ReadonlyArray<{ value: `${ActivityHours}`; label: string }> = [
  { value: "1", label: "1h" },
  { value: "4", label: "4h" },
  { value: "12", label: "12h" },
  { value: "24", label: "24h" },
  { value: "168", label: "7d" },
];
export const HOURS_TEXT: Record<ActivityHours, string> = { 1: "1h", 4: "4h", 12: "12h", 24: "24h", 168: "7d" };
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** One slot per hour from the first point to the last, a missing hour `null`: the line never joins a gap. */
export function seriesSlots(series: ActivitySeries): { times: number[]; values: Array<number | null> } {
  const byTime = new Map(series.points.map((p: ActivityPoint) => [p.time, p.value]));
  const first = series.points[0]?.time;
  const last = series.points[series.points.length - 1]?.time;
  const times: number[] = [];
  if (first !== undefined && last !== undefined) for (let t = first; t <= last; t += HOUR) times.push(t);
  return { times, values: times.map((t) => byTime.get(t) ?? null) };
}

/** The count of one whole UTC day. */
export interface DayCount {
  /** The day's first moment, epoch ms. */
  day: number;
  /** 0 is Monday. */
  weekday: number;
  value: number;
}

const DAY = 24 * HOUR;

/**
 * The addresses that traded in each UTC day. A sample counts the 24 hours BEFORE it, so only the sample of 23:00, last
 * written a few minutes before midnight, covers one UTC day and nothing of the day before: the mean of a day's 24
 * samples would mix it half and half with the previous day (a Monday would carry its Sunday). A day without that
 * sample, or whose last hour is still being written, is left out.
 */
export function dayCounts(series: ActivitySeries): DayCount[] {
  return series.points
    .filter((point) => point.time % DAY === 23 * HOUR && point.time !== series.hourInProgress)
    .map((point) => {
      const day = point.time - 23 * HOUR;
      return { day, weekday: (new Date(day).getUTCDay() + 6) % 7, value: point.value };
    });
}

/** Days between the first and the last day counted that have no count. */
export const missingDays = (days: readonly DayCount[]) => (days.length > 0 ? Math.round((days[days.length - 1].day - days[0].day) / DAY) + 1 - days.length : 0);

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

export interface WeekdayHabit {
  weekday: number;
  days: DayCount[];
  median: number;
}

/** The days grouped by weekday, Monday first, with their median: one busy Friday does not make Friday busy. */
export function weekdayHabits(days: readonly DayCount[]): WeekdayHabit[] {
  return WEEKDAYS.flatMap((_, weekday) => {
    const own = days.filter((day) => day.weekday === weekday);
    const middle = median(own.map((day) => day.value));
    return middle === null ? [] : [{ weekday, days: own, median: middle }];
  });
}

/** The last day counted against the median of the EARLIER same weekdays (itself left out); null under three of them. */
export function lastAgainstUsual(days: readonly DayCount[]): { last: DayCount; usual: number; over: number } | null {
  const last = days[days.length - 1];
  if (!last) return null;
  const before = days.filter((day) => day.weekday === last.weekday && day.day !== last.day).map((day) => day.value);
  const usual = median(before);
  return usual === null || before.length < 3 ? null : { last, usual, over: before.length };
}
