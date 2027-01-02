import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsMarkets } from "../api";
import type { MarketsResponse, PerpsMarketsParams } from "../types";

/** The market list is read again this often (docs/DATA_BUDGET.md FR-150). */
export const PERPS_MARKETS_POLL_MS = 15_000;

/**
 * Every tradable perpetual market, read every 15 s (paused while the tab is hidden). When a read fails with
 * rows on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsMarkets(params: PerpsMarketsParams = {}) {
  const { dex, category } = params;
  return useDataFetching<MarketsResponse>({
    fetchFn: (signal) => fetchPerpsMarkets({ dex, category }, signal),
    refreshInterval: PERPS_MARKETS_POLL_MS,
    dependencies: [dex?.join(",") ?? "", category ?? ""],
    // As for the overview: the transport has already retried a failing read three times (1, 2 and 4 s), so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons for 35 s; the 15 s poll asks again by itself.
    maxRetries: 0,
  });
}
