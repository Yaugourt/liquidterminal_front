import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3Overview } from "../api";
import type { Hip3Overview } from "../types";

/** The overview is read again this often (docs/DATA_BUDGET.md FR-171). The backend answers 304 when nothing changed. */
export const HIP3_OVERVIEW_POLL_MS = 15_000;

/**
 * The HIP-3 Overview, read every 15 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useHip3Overview() {
  return useDataFetching<Hip3Overview>({
    fetchFn: fetchHip3Overview,
    refreshInterval: HIP3_OVERVIEW_POLL_MS,
    dependencies: [],
    // As for the perps routes: the transport has already retried a failing read, so the panels show their error
    // with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
