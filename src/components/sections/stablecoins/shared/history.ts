import type { DailyHistory, HistoryWindowId } from "@/services/stable";
import { DAY_MS, dayMs } from "./format";

export interface HistorySlice {
  /** 00:00 UTC of the first day. */
  from: number;
  values: readonly (number | null)[];
  /** The peak of the window, as the service gives it: the highest DAY, at every width. */
  peakIndex: number | null;
}

/** The days of a window, from its first day with a reading to the running day. */
export function sliceHistory(history: DailyHistory, window: HistoryWindowId): HistorySlice | null {
  const figures = history.windows[window];
  if (!figures) return null;
  const start = dayMs(history.from);
  const first = Math.max(0, Math.round((dayMs(figures.from.day) - start) / DAY_MS));
  const last = Math.min(history.values.length - 1, Math.round((dayMs(figures.to.day) - start) / DAY_MS));
  const peak = Math.round((dayMs(figures.peak.day) - start) / DAY_MS) - first;
  return { from: start + first * DAY_MS, values: history.values.slice(first, last + 1), peakIndex: peak >= 0 && peak <= last - first ? peak : null };
}
