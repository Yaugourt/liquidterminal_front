import { DAY_MS, dayIn, dayText } from "./format";

/** Fewer daily readings than this are said in a sentence: a line through two points would draw days nobody read. */
export const ENOUGH_DAYS = 7;

/** One slot a UTC day from the first point to the last; a day without a reading is null, never bridged. */
export function byDay<P extends { at: number }>(points: readonly P[], value: (point: P) => number | null): { from: number; values: (number | null)[]; at: (P | null)[] } {
  if (points.length === 0) return { from: 0, values: [], at: [] };
  const day = (ms: number) => Math.floor(ms / DAY_MS);
  const first = Math.min(...points.map((point) => day(point.at)));
  const last = Math.max(...points.map((point) => day(point.at)));
  const at: (P | null)[] = Array.from({ length: last - first + 1 }, () => null);
  for (const point of points) at[day(point.at) - first] = point;
  return { from: first * DAY_MS, values: at.map((point) => (point ? value(point) : null)), at };
}

/**
 * The days before Liquid Terminal kept the register come from the history of the data source, which may be asked one day in
 * several. `step` is that pace, in days. `between` says a slot had no reading due: no gap is drawn there, and the line goes
 * over it. A hole longer than the pace stays a hole.
 */
export function pastDays<P extends { at: number }>(points: readonly P[], isPast: (point: P) => boolean): { count: number; step: number; between: (index: number) => boolean } {
  const day = (ms: number) => Math.floor(ms / DAY_MS);
  const sorted = [...points].sort((a, b) => a.at - b.at);
  const count = sorted.filter(isPast).length;
  const pairs = sorted.slice(1).flatMap((point, i) => (isPast(sorted[i]) ? [{ from: day(sorted[i].at), to: day(point.at), past: isPast(point) }] : []));
  const paces = pairs.filter((pair) => pair.past).map((pair) => pair.to - pair.from).sort((a, b) => a - b);
  const step = paces[Math.floor(paces.length / 2)] ?? 1;
  const over = new Set<number>();
  const first = sorted.length > 0 ? day(sorted[0].at) : 0;
  for (const { from, to } of pairs) if (to - from <= step) for (let one = from + 1; one < to; one++) over.add(one - first);
  return { count, step, between: (index) => over.has(index) };
}

/** What a chart of the stored days says of its past: where it comes from, or that it is not collected. */
export function pastText<P extends { at: number }>(points: readonly P[], isPast: (point: P) => boolean): string {
  const { count, step } = pastDays(points, isPast);
  const own = points.find((point) => !isPast(point));
  const last = points[points.length - 1];
  if (count === 0) return `Kept once a day since ${dayText(points[0]?.at ?? 0)}. The days before are not collected yet`;
  const pace = step === 1 ? "each day" : `one day in ${step}`;
  return own ? `Before ${dayIn(own.at, last.at)}: ${pace}, from the data source` : `${pace[0].toUpperCase()}${pace.slice(1)}, from the data source`;
}
