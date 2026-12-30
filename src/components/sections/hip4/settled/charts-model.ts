import type { Hip4SettledDay } from "@/services/hip4";

/** What the chart of the share of Yes takes from the results by day, with no React and no HTTP in it. */

export const YES_WINDOW_DAYS = 30;
/** Under this many results in a window its share moves too much on one market: no point. */
export const MIN_WINDOW_RESULTS = 30;

export interface YesWindow {
  /** The last UTC day of the window. */
  at: number;
  yes: number;
  results: number;
  /** Yes over every result (No and fractions included); null under the floor. */
  share: number | null;
  /** Days of the window not followed whole. */
  partialDays: number;
}

/** One window per day, from the first day that closes a full one: before that there is no line. */
export function rollingYes(points: readonly Hip4SettledDay[]): YesWindow[] {
  return points.slice(YES_WINDOW_DAYS - 1).map((last, index) => {
    const window = points.slice(index, index + YES_WINDOW_DAYS);
    const yes = window.reduce((sum, day) => sum + day.yes, 0);
    const results = window.reduce((sum, day) => sum + day.yes + day.no + day.fraction, 0);
    return { at: last.at, yes, results, share: results >= MIN_WINDOW_RESULTS ? yes / results : null, partialDays: window.filter((day) => day.partial).length };
  });
}

export interface YesFacts {
  /** The latest window with a share. */
  latest: YesWindow;
  lowest: YesWindow;
  highest: YesWindow;
  /** Windows with a share. */
  drawn: number;
  /** Windows left without a point by the floor. */
  under: number;
  /** Drawn windows that hold a day not followed whole. */
  partial: number;
}

/** Null when no window has a share. */
export function yesFacts(windows: readonly YesWindow[]): YesFacts | null {
  const drawn = windows.filter((window) => window.share !== null);
  if (drawn.length === 0) return null;
  const sorted = [...drawn].sort((a, b) => (a.share as number) - (b.share as number));
  return {
    latest: drawn[drawn.length - 1],
    lowest: sorted[0],
    highest: sorted[sorted.length - 1],
    drawn: drawn.length,
    under: windows.length - drawn.length,
    partial: drawn.filter((window) => window.partialDays > 0).length,
  };
}
