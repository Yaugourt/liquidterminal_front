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
