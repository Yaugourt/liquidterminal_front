import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsOverview } from "../api";
import type { PerpsOverview } from "../types";

/** The overview is read again this often (docs/DATA_BUDGET.md FR-149). The backend rebuilds it every 2 s. */
export const PERPS_OVERVIEW_POLL_MS = 15_000;

/**
 * The Perpetuals Overview, read every 15 s (paused while the tab is hidden).
 * When a read fails with data on screen, `data` keeps the previous answer and
 * `isStale` is true: the panels date their foot instead of turning into errors.
 */
export function usePerpsOverview() {
  return useDataFetching<PerpsOverview>({
    fetchFn: fetchPerpsOverview,
    refreshInterval: PERPS_OVERVIEW_POLL_MS,
    dependencies: [],
  });
}
