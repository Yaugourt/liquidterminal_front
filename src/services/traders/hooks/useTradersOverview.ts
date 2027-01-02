import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchTradersOverview } from "../api";
import type { TradersOverview } from "../types";

/**
 * The Overview is read again this often (docs/DATA_BUDGET.md). The fastest input behind it (the data source's 24 h count)
 * is memoised 15 s by the backend and its rankings 5 minutes, so a faster poll would mostly get a 304.
 */
export const TRADERS_OVERVIEW_POLL_MS = 60_000;

/**
 * The Traders Overview, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useTradersOverview() {
  return useDataFetching<TradersOverview>({
    fetchFn: fetchTradersOverview,
    refreshInterval: TRADERS_OVERVIEW_POLL_MS,
    dependencies: [],
    maxRetries: 0,
  });
}
