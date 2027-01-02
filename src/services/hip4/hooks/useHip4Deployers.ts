import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Deployers } from "../api";
import type { Hip4Deployers } from "../deployers-types";

/**
 * The Deployers tab is read again this often (docs/DATA_BUDGET.md FR-222): like the Overview, its figures come from the
 * market list the backend renews once a minute, so a faster poll would only get a 304.
 */
export const HIP4_DEPLOYERS_POLL_MS = 60_000;

/**
 * The HIP-4 deployers, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useHip4Deployers() {
  return useDataFetching<Hip4Deployers>({
    fetchFn: fetchHip4Deployers,
    refreshInterval: HIP4_DEPLOYERS_POLL_MS,
    dependencies: [],
    // As for the other tabs: the panels show their error with a Retry instead of holding skeletons; the poll asks again.
    maxRetries: 0,
  });
}
