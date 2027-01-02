import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Overview } from "../api";
import type { Hip4Overview } from "../types";

/**
 * The Overview is read again this often (docs/DATA_BUDGET.md FR-181). The backend renews its copy of the market list once
 * a minute, so a faster poll would only get a 304; the figures are the ones of that read, so the page never ticks them
 * between two reads.
 */
export const HIP4_OVERVIEW_POLL_MS = 60_000;

/**
 * The HIP-4 Overview, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useHip4Overview() {
  return useDataFetching<Hip4Overview>({
    fetchFn: fetchHip4Overview,
    refreshInterval: HIP4_OVERVIEW_POLL_MS,
    dependencies: [],
    // As for the other tabs: the transport has already retried a failing read, so the panels show their error with a
    // Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
