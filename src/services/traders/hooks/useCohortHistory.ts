import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsPositioning, type PerpsPositioning } from "@/services/perps";

/** The cohort's hours are read again this often (docs/DATA_BUDGET.md FR-311): one hour is added an hour. */
export const COHORT_HISTORY_POLL_MS = 600_000;

/**
 * What the positioning cohort held hour by hour over 30 days: the history of the wallets the Exposure reads, from the route
 * of the Positioning tab. `enabled` false: nothing on screen shows it, so nothing is asked.
 */
export function useCohortHistory(enabled = true) {
  return useDataFetching<PerpsPositioning>({ fetchFn: (signal) => fetchPerpsPositioning(720, signal), refreshInterval: COHORT_HISTORY_POLL_MS, dependencies: [], maxRetries: 0, enabled });
}
