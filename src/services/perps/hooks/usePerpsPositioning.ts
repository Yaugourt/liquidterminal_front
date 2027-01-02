import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsPositioning } from "../api";
import type { PerpsPositioning, PositioningHours } from "../positioning-types";

/**
 * The Positioning answer is read again this often (docs/DATA_BUDGET.md FR-159). The cohort's book is read by the
 * backend's loop every minute and the history follows it, so a faster poll would only revalidate the same copy.
 */
export const PERPS_POSITIONING_POLL_MS = 60_000;

/**
 * The Positioning tab's answer for one history window, read every 60 s while the page is mounted (paused while
 * the browser tab is hidden). A window change is one new read of the whole answer. When a read fails with figures on
 * screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsPositioning(hours: PositioningHours) {
  return useDataFetching<PerpsPositioning>({
    fetchFn: (signal) => fetchPerpsPositioning(hours, signal),
    refreshInterval: PERPS_POSITIONING_POLL_MS,
    dependencies: [hours],
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
