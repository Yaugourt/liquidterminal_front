import type { TradedDay } from "./charts-model";

/** The busiest and the median of the whole days: the first and the last can be cut, so they are left out. */
export function wholeDays(days: readonly TradedDay[]) {
  const whole = days.filter((day) => !day.partial);
  const busiest = whole.reduce<TradedDay | null>((most, day) => (most && most.usd >= day.usd ? most : day), null);
  const sorted = whole.map((day) => day.usd).sort((a, b) => a - b);
  const median = sorted.length === 0 ? null : (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
  return { count: whole.length, busiest, median };
}
