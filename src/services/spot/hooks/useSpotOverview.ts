import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchSpotOverview } from "../api";
import type { SpotOverview } from "../types";

/**
 * The Overview is read again this often (docs/DATA_BUDGET.md FR-228). The backend holds a market list a few seconds old
 * and never calls out for this read; the page shows one read at a time, so a minute is enough and no figure ticks between.
 */
export const SPOT_OVERVIEW_POLL_MS = 60_000;

/**
 * The Spot Overview, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read fails
 * with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useSpotOverview() {
  return useDataFetching<SpotOverview>({
    fetchFn: fetchSpotOverview,
    refreshInterval: SPOT_OVERVIEW_POLL_MS,
    dependencies: [],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
