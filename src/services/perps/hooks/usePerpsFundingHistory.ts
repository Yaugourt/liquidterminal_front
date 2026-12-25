import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsFundingHistory } from "../api";
import type { FundingHistoryDays, PerpsFundingHistory } from "../funding-history-types";

/**
 * One market's hourly funding history for one window (docs/DATA_BUDGET.md FR-155). It is read when the hook
 * mounts and again when the market or the window changes, never on a timer: the history window is open for a
 * moment, its figures are hourly, and the backend's copy lives 5 to 15 minutes. Mount it only while a history is
 * open, so nothing is asked before a visitor opens one.
 */
export function usePerpsFundingHistory(market: string, days: FundingHistoryDays) {
  return useDataFetching<PerpsFundingHistory>({
    fetchFn: (signal) => fetchPerpsFundingHistory(market, days, signal),
    refreshInterval: 0,
    dependencies: [market, days],
    maxRetries: 0,
  });
}
