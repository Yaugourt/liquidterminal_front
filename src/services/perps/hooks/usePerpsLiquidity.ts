import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsLiquidity, fetchPerpsLiquidityHistory } from "../api";
import type { LiquidityHistoryHours, LiquidityScope, PerpsLiquidity, PerpsLiquidityHistory } from "../liquidity-types";

/**
 * The Liquidity answer is read again this often (docs/DATA_BUDGET.md FR-164). The back reads the books of the 48
 * largest markets every 5 minutes and every other market once an hour, and rebuilds the answer at most every 10
 * seconds, so a faster poll would only get the same rows back: the page reads once a minute and never faster.
 */
export const PERPS_LIQUIDITY_POLL_MS = 60_000;

/**
 * The Liquidity tab's answer for one scope, read every minute while the page is mounted (paused while the browser tab
 * is hidden). The rows are always asked ranked by depth: the table sorts in the browser, so a change of column is
 * never a new read, and a scope change is one new read of the whole answer. When a read fails with figures on
 * screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsLiquidity(scope: LiquidityScope) {
  return useDataFetching<PerpsLiquidity>({
    fetchFn: (signal) => fetchPerpsLiquidity(scope, "depth50", signal),
    refreshInterval: PERPS_LIQUIDITY_POLL_MS,
    dependencies: [scope],
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}

/**
 * One market's hourly liquidity for one window (docs/DATA_BUDGET.md FR-165). It is read when the hook mounts and
 * again when the market or the window changes, never on a timer: the history window is open for a moment. Mount it
 * only while a history is open, so nothing is asked before a visitor opens one.
 */
export function usePerpsLiquidityHistory(market: string, hours: LiquidityHistoryHours) {
  return useDataFetching<PerpsLiquidityHistory>({
    fetchFn: (signal) => fetchPerpsLiquidityHistory(market, hours, signal),
    refreshInterval: 0,
    dependencies: [market, hours],
    maxRetries: 0,
  });
}
