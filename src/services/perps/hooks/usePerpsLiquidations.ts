import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsLiquidations } from "../api";
import type { LiquidationsPeriod, LiquidationsScope, PerpsLiquidations } from "../liquidations-types";

/** The Liquidations answer is read again this often (docs/DATA_BUDGET.md FR-151). */
export const PERPS_LIQUIDATIONS_POLL_MS = 30_000;

/**
 * The Liquidations tab's answer for one period and one scope, read every 30 s while the page is mounted
 * (paused while the browser tab is hidden). Each (period, scope) is one read: changing either asks again.
 * When a read fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsLiquidations(period: LiquidationsPeriod, scope: LiquidationsScope) {
  return useDataFetching<PerpsLiquidations>({
    fetchFn: (signal) => fetchPerpsLiquidations({ period, scope }, signal),
    refreshInterval: PERPS_LIQUIDATIONS_POLL_MS,
    dependencies: [period, scope],
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons; the 30 s poll asks again by itself.
    maxRetries: 0,
  });
}
