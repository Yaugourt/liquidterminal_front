import { useCallback, useRef } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchSpotLaunches } from "../api";
import type { SpotLaunches } from "../launches-types";
import { keepSame } from "./keep-same";

/**
 * The Launches tab is read again this often (docs/DATA_BUDGET.md FR-236). One answer holds every past sale, so the
 * search, the filters and the sorts of the list read nothing.
 */
export const SPOT_LAUNCHES_POLL_MS = 60_000;

/**
 * The Spot Launches tab, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 *
 * A poll that finds the same build (`asOf`) hands back the object already held (a 304 is turned back into the body the
 * browser kept). A later build keeps every block and every row that says the same, so the sales and their list are not
 * drawn again for a new price of the open slot.
 */
export function useSpotLaunches() {
  const held = useRef<SpotLaunches | null>(null);
  const fetchFn = useCallback(async (signal?: AbortSignal) => {
    const next = await fetchSpotLaunches(signal);
    if (held.current?.asOf !== next.asOf) held.current = keepSame(held.current, next);
    return held.current;
  }, []);
  return useDataFetching<SpotLaunches>({
    fetchFn,
    refreshInterval: SPOT_LAUNCHES_POLL_MS,
    dependencies: [],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
