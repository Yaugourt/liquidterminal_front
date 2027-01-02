import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsOi } from "../api";
import type { PerpsOi } from "../oi-types";

/**
 * The Open interest answer is read again this often (docs/DATA_BUDGET.md FR-156). The backend rebuilds its
 * hourly view every 5 minutes while the tab is watched and the live blocks follow the market snapshot, so a
 * faster poll would only revalidate the same copy.
 */
export const PERPS_OI_POLL_MS = 30_000;

/**
 * The Open interest tab's answer, read every 30 s while the page is mounted (paused while the browser tab is
 * hidden). When a read fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsOi() {
  return useDataFetching<PerpsOi>({
    fetchFn: (signal) => fetchPerpsOi(signal),
    refreshInterval: PERPS_OI_POLL_MS,
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons; the 30 s poll asks again by itself.
    maxRetries: 0,
  });
}
