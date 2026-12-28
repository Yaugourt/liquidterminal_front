import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchSpotMarkets } from "../api";
import type { SpotMarkets } from "../markets-types";

/**
 * The Markets tab is read again this often (docs/DATA_BUDGET.md FR-232). One answer holds every pair, so the filters, the
 * search and the sorts read nothing; an answer that did not change is a 304.
 */
export const SPOT_MARKETS_POLL_MS = 60_000;

/**
 * The Spot Markets tab, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useSpotMarkets() {
  return useDataFetching<SpotMarkets>({
    fetchFn: fetchSpotMarkets,
    refreshInterval: SPOT_MARKETS_POLL_MS,
    dependencies: [],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
