import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsOrderFlow } from "../api";
import type { OrderFlowWindow, PerpsOrderFlow } from "../order-flow-types";

/**
 * The Order flow answer is read again this often (docs/DATA_BUDGET.md FR-163). The back rebuilds it at most every
 * 5 seconds and its large trades and running orders move in seconds, but the page does not need to be faster than
 * the Overview, so it reads every 15 s and never faster.
 */
export const PERPS_ORDER_FLOW_POLL_MS = 15_000;

/**
 * The Order flow tab's answer for one window of the large trades, read every 15 s while the page is mounted
 * (paused while the browser tab is hidden). A window change is one new read of the whole answer. When a read fails
 * with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function usePerpsOrderFlow(window: OrderFlowWindow) {
  return useDataFetching<PerpsOrderFlow>({
    fetchFn: (signal) => fetchPerpsOrderFlow(window, signal),
    refreshInterval: PERPS_ORDER_FLOW_POLL_MS,
    dependencies: [window],
    // As for the other perps routes: the transport has already retried a failing read three times, so the
    // panels show their error with a Retry after about 7 s instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
