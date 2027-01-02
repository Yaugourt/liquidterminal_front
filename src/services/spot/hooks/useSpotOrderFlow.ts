import { useCallback, useRef } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchSpotOrderFlow } from "../api";
import type { SpotOrderFlow } from "../order-flow-types";
import { keepSame } from "./keep-same";

/**
 * The Order flow tab is read again this often (docs/DATA_BUDGET.md FR-237). One answer holds every running order, so the
 * search, the filters and the sorts of the list read nothing; what is left of an order is run down by the page between
 * two reads.
 */
export const SPOT_ORDER_FLOW_POLL_MS = 10_000;

/** A device clock further than this from the instant of an answer it has just received is wrong, not the answer. */
const CLOCK_TRUSTED_MS = 5 * 60_000;

/**
 * The Spot Order flow tab, read every 10 s while the page is mounted (paused while the browser tab is hidden). When a
 * read fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 *
 * A poll that finds the same build (`asOf`) hands back the object already held (a 304 is turned back into the body the
 * browser kept). A later build keeps every block and every row that says the same, so a list that did not change is not
 * drawn again.
 *
 * `clockOffsetMs` is what to take from the device's clock to get the instant of the answers: 0, unless the clock was
 * found more than five minutes away when the answer arrived.
 */
export function useSpotOrderFlow() {
  const held = useRef<SpotOrderFlow | null>(null);
  const offset = useRef(0);
  const fetchFn = useCallback(async (signal?: AbortSignal) => {
    const next = await fetchSpotOrderFlow(signal);
    if (held.current?.asOf !== next.asOf) {
      const away = Date.now() - next.asOf;
      offset.current = Math.abs(away) > CLOCK_TRUSTED_MS ? away : 0;
      held.current = keepSame(held.current, next);
    }
    return held.current;
  }, []);
  const read = useDataFetching<SpotOrderFlow>({
    fetchFn,
    refreshInterval: SPOT_ORDER_FLOW_POLL_MS,
    dependencies: [],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
  return { ...read, clockOffsetMs: offset.current };
}
