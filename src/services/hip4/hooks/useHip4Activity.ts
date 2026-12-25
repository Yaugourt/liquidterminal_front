import { useDataFetching } from "@/hooks/useDataFetching";
import type { Hip4Activity } from "../activity-types";
import { fetchHip4Activity } from "../api";

/**
 * The Activity tab's minute figures are read again this often (docs/DATA_BUDGET.md FR-224): its contracts come from the
 * market list the backend renews once a minute.
 */
export const HIP4_ACTIVITY_POLL_MS = 60_000;

/**
 * The HIP-4 activity, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useHip4Activity() {
  return useDataFetching<Hip4Activity>({
    fetchFn: fetchHip4Activity,
    refreshInterval: HIP4_ACTIVITY_POLL_MS,
    dependencies: [],
    // As for the other tabs: the panels show their error with a Retry instead of holding skeletons; the poll asks again.
    maxRetries: 0,
  });
}
