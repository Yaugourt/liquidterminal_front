import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPriorityFeesOverview } from "../api";
import type { PriorityFeesOverview } from "../types";

/** The page polls every 20 seconds: the live gossip auctions are renewed at that pace, the rest less often (the ETag answers 304 in between). */
export const PRIORITY_FEES_OVERVIEW_POLL_MS = 20_000;

export function usePriorityFeesOverview() {
  return useDataFetching<PriorityFeesOverview>({
    fetchFn: fetchPriorityFeesOverview,
    refreshInterval: PRIORITY_FEES_OVERVIEW_POLL_MS,
    dependencies: [],
    maxRetries: 0,
  });
}
