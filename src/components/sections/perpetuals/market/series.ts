/**
 * The figures of an hourly series of a market's page. In a file of their own, with no import, so the chart checks can
 * run them: `model.ts` hands them on.
 */

export interface TimedValue {
  value: number;
  time: number;
}

/** What an hourly series says over its window: the end points, the extremes and the mean of the hours that have a figure. */
export interface SeriesFigures {
  values: ReadonlyArray<number | null>;
  times: readonly number[];
  first: TimedValue | null;
  last: TimedValue | null;
  highest: TimedValue | null;
  lowest: TimedValue | null;
  mean: number | null;
  present: number;
  windowHours: number;
}

/** The figures of a series; the latest hour wins a tie for the highest or the lowest. A hole is skipped, never read as 0. */
export function seriesFigures(times: readonly number[], values: ReadonlyArray<number | null>): SeriesFigures {
  const timed: TimedValue[] = [];
  values.forEach((value, index) => {
    if (value !== null) timed.push({ value, time: times[index] });
  });
  const extreme = (better: (a: number, b: number) => boolean) => timed.reduce<TimedValue | null>((best, point) => (best === null || better(point.value, best.value) ? point : best), null);
  return {
    values,
    times,
    first: timed[0] ?? null,
    last: timed.at(-1) ?? null,
    highest: extreme((a, b) => a >= b),
    lowest: extreme((a, b) => a <= b),
    mean: timed.length === 0 ? null : timed.reduce((sum, point) => sum + point.value, 0) / timed.length,
    present: timed.length,
    windowHours: values.length,
  };
}

/** The change from the first hour that has a figure to the last, as a fraction; null with fewer than two hours or a first figure of 0. */
export function changeOver(figures: SeriesFigures): number | null {
  const { first, last } = figures;
  return first === null || last === null || first.time === last.time || first.value === 0 ? null : last.value / first.value - 1;
}

/** A chart shows from this many hours with a figure; below it the panel is one line that says it is being recorded. */
export const MIN_HOURS_TO_DRAW = 6;
