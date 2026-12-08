import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsFundingHeat } from "../api";
import type { PerpsFundingHeat } from "../funding-history-types";

/**
 * The heat grid is read again this often (docs/DATA_BUDGET.md FR-154). The backend rebuilds it once an hour, so
 * asking sooner would only revalidate the same copy (a 304 with no body); five minutes keeps a page left open
 * within five minutes of the hour's new copy without paying for the 225 KB body twice.
 */
export const PERPS_FUNDING_HEAT_POLL_MS = 300_000;

/**
 * The Funding tab's heat grid (14 days, the 60 largest markets), read on its own: the rest of the page never
 * waits for it. When a read fails with the grid on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsFundingHeat() {
  return useDataFetching<PerpsFundingHeat>({
    fetchFn: (signal) => fetchPerpsFundingHeat(14, signal),
    refreshInterval: PERPS_FUNDING_HEAT_POLL_MS,
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panel shows its error with a Retry after about 7 s instead of holding a skeleton.
    maxRetries: 0,
  });
}
