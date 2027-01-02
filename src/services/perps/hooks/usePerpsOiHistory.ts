import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsOiHistory } from "../api";
import type { OiHistoryHours, OiScope, PerpsOiHistory } from "../oi-types";

/**
 * The group history is read again this often (docs/DATA_BUDGET.md FR-157): its figures are hourly and the
 * backend keeps its copy 5 to 15 minutes, so five minutes keeps a page left open within one copy of the newest
 * hour without asking for the same body twice.
 */
export const PERPS_OI_HISTORY_POLL_MS = 300_000;

/**
 * The hourly open interest of one perimeter for one window, read every 5 minutes while the panel is mounted. A
 * perimeter or window change is one new read. When a refresh fails with the series on screen, `data` keeps the
 * previous answer and `isStale` is true.
 */
export function usePerpsOiScopeHistory(scope: OiScope, hours: OiHistoryHours) {
  return useDataFetching<PerpsOiHistory>({
    fetchFn: (signal) => fetchPerpsOiHistory({ scope }, hours, signal),
    refreshInterval: PERPS_OI_HISTORY_POLL_MS,
    dependencies: [scope, hours],
    maxRetries: 0,
  });
}

/**
 * One market's hourly open interest for one window (docs/DATA_BUDGET.md FR-158). It is read when the hook
 * mounts and again when the market or the window changes, never on a timer: the history window is open for a
 * moment. Mount it only while a history is open, so nothing is asked before a visitor opens one.
 */
export function usePerpsOiMarketHistory(market: string, hours: OiHistoryHours) {
  return useDataFetching<PerpsOiHistory>({
    fetchFn: (signal) => fetchPerpsOiHistory({ market }, hours, signal),
    refreshInterval: 0,
    dependencies: [market, hours],
    maxRetries: 0,
  });
}

/**
 * One perimeter's series read once, never on a timer: for a figure beside the history that needs a second and a third
 * perimeter (the HIP-3 share). Mount it only when its panel comes on screen.
 */
export function usePerpsOiScopeHistoryOnce(scope: OiScope, hours: OiHistoryHours) {
  return useDataFetching<PerpsOiHistory>({
    fetchFn: (signal) => fetchPerpsOiHistory({ scope }, hours, signal),
    refreshInterval: 0,
    dependencies: [scope, hours],
    maxRetries: 0,
  });
}
