import { useCallback, useRef } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchSpotTokens } from "../api";
import type { SpotTokensAnswer } from "../tokens-types";

/**
 * The Tokens tab is read again this often (docs/DATA_BUDGET.md FR-233). One answer holds every token, so the search, the
 * filters and the sorts read nothing.
 */
export const SPOT_TOKENS_POLL_MS = 60_000;

/**
 * The Spot Tokens tab, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 *
 * A poll that finds the same answer (the same build, `asOf`) hands back the object already held: the browser turns a
 * 304 into the body it kept, and a new object would draw every list again for nothing.
 */
export function useSpotTokens() {
  const held = useRef<SpotTokensAnswer | null>(null);
  const fetchFn = useCallback(async (signal?: AbortSignal) => {
    const next = await fetchSpotTokens(signal);
    if (held.current?.asOf !== next.asOf) held.current = next;
    return held.current;
  }, []);
  return useDataFetching<SpotTokensAnswer>({
    fetchFn,
    refreshInterval: SPOT_TOKENS_POLL_MS,
    dependencies: [],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
