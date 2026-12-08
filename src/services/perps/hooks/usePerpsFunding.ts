import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsFunding } from "../api";
import type { PerpsFunding } from "../funding-types";

/**
 * The Funding answer is read again this often (docs/DATA_BUDGET.md FR-153). The backend rebuilds the history
 * view every 60 s while the tab is watched and the live blocks follow the market snapshot, so a faster poll
 * would only ask for the same copy.
 */
export const PERPS_FUNDING_POLL_MS = 30_000;

/**
 * The Funding tab's answer, read every 30 s while the page is mounted (paused while the browser tab is hidden).
 * When a read fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsFunding() {
  return useDataFetching<PerpsFunding>({
    fetchFn: (signal) => fetchPerpsFunding(signal),
    refreshInterval: PERPS_FUNDING_POLL_MS,
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons; the 30 s poll asks again by itself.
    maxRetries: 0,
  });
}
