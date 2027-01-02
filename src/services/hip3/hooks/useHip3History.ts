import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3History } from "../api";
import type { Hip3History, Hip3HistoryRange } from "../types";

/**
 * The daily history of every DEX over one window (docs/DATA_BUDGET.md FR-172). It is read when the hook mounts and
 * again when the window changes, never on a timer: the table behind it is written once a day. The overview already
 * carries the 30-day window, so mount this only for another window, once a visitor asks for it.
 */
export function useHip3History(range: Hip3HistoryRange) {
  return useDataFetching<Hip3History>({
    fetchFn: (signal) => fetchHip3History(range, signal),
    refreshInterval: 0,
    dependencies: [range],
    maxRetries: 0,
  });
}
