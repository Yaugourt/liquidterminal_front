import { dayMs } from "./format";
import { medianOf } from "./stats";

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export interface WeekdayLane {
  weekday: (typeof WEEKDAYS)[number];
  days: Array<{ day: string; value: number }>;
  median: number;
}
/** The last `last` readings by day of the week, Monday first. Null until each has five of them. */
export function byWeekday(readings: readonly { day: string; value: number }[], last = 182): WeekdayLane[] | null {
  const lanes = WEEKDAYS.map((weekday): WeekdayLane => ({ weekday, days: [], median: 0 }));
  for (const { day, value } of readings.slice(-last)) lanes[(new Date(dayMs(day)).getUTCDay() + 6) % 7].days.push({ day, value });
  if (lanes.some((lane) => lane.days.length < 5)) return null;
  return lanes.map((lane) => ({ ...lane, median: medianOf(lane.days.map((row) => row.value)) ?? 0 }));
}
