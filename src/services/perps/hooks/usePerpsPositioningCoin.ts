import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsPositioningCoin } from "../api";
import type { PerpsPositioningCoin, PositioningHours } from "../positioning-types";

/**
 * What the cohort held on one coin, hour by hour (docs/DATA_BUDGET.md FR-160). It is read when the hook mounts and
 * again when the coin or the window changes, never on a timer: the history window is open for a moment. Mount it
 * only while a history is open, so nothing is asked before a visitor opens one.
 */
export function usePerpsPositioningCoin(market: string, hours: PositioningHours) {
  return useDataFetching<PerpsPositioningCoin>({
    fetchFn: (signal) => fetchPerpsPositioningCoin(market, hours, signal),
    refreshInterval: 0,
    dependencies: [market, hours],
    maxRetries: 0,
  });
}
