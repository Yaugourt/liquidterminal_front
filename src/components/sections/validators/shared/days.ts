import { DAY_MS } from "./format";

/** Fewer daily readings than this are said in a sentence: a line through two points would draw days nobody read. */
export const ENOUGH_DAYS = 7;

/** One slot a UTC day from the first point to the last; a day without a reading is null, never bridged. */
export function byDay<P extends { at: number }>(points: readonly P[], value: (point: P) => number): { from: number; values: (number | null)[]; at: (P | null)[] } {
  if (points.length === 0) return { from: 0, values: [], at: [] };
  const day = (ms: number) => Math.floor(ms / DAY_MS);
  const first = Math.min(...points.map((point) => day(point.at)));
  const last = Math.max(...points.map((point) => day(point.at)));
  const at: (P | null)[] = Array.from({ length: last - first + 1 }, () => null);
  for (const point of points) at[day(point.at) - first] = point;
  return { from: first * DAY_MS, values: at.map((point) => (point ? value(point) : null)), at };
}
