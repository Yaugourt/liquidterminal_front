import { useDataFetching } from "@/hooks/useDataFetching";
import type { Hip4ActivityHistory } from "../activity-types";
import { fetchHip4ActivityHistory } from "../api";

/**
 * The days and the hours of the day are read again this often (docs/DATA_BUDGET.md FR-225): a day is added once a day
 * and the backend rebuilds them about once an hour.
 */
export const HIP4_ACTIVITY_HISTORY_POLL_MS = 600_000;

/** The HIP-4 activity history, read every 10 minutes while the page is mounted (paused while the browser tab is hidden). */
export function useHip4ActivityHistory() {
  return useDataFetching<Hip4ActivityHistory>({
    fetchFn: fetchHip4ActivityHistory,
    refreshInterval: HIP4_ACTIVITY_HISTORY_POLL_MS,
    dependencies: [],
    maxRetries: 0,
  });
}
