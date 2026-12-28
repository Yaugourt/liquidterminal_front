import { useCallback, useRef } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchSpotToken } from "../api";
import type { SpotTokenPage } from "../token-types";
import { keepSame } from "./keep-same";

/**
 * The page of one token is read again this often (docs/DATA_BUDGET.md FR-234): the backend keeps its answer a few seconds
 * from the pollers' copies, and the latest trades are part of it.
 */
export const SPOT_TOKEN_POLL_MS = 10_000;

/** What the reads of one token's page hold. */
export interface SpotTokenState {
  /** The last page read; null before the first one, and for a number with no token. */
  page: SpotTokenPage | null;
  /** Why the last read found no token at this number; null when it found one. */
  missing: "unknown" | "bad" | null;
}

/**
 * The Spot token `index`, read every 10 s while its page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, the previous page stays and `isStale` is true. A token shown that then answers 404 has
 * left the list: its page stays and `missing` says so. A number with no token at the first read is not asked again.
 * The caller remounts it for another index.
 * @param index The token's index; null for an address that is no number, which asks nothing.
 */
export function useSpotToken(index: number | null) {
  const held = useRef<SpotTokenState>({ page: null, missing: index === null ? "bad" : null });
  const fetchFn = useCallback(
    async (signal?: AbortSignal): Promise<SpotTokenState> => {
      const before = held.current;
      if (index === null || (before.page === null && before.missing !== null)) return before;
      const read = await fetchSpotToken(index, signal);
      held.current = keepSame(before, read.known ? { page: read.page, missing: null } : { page: before.page, missing: read.why });
      return held.current;
    },
    [index]
  );
  const read = useDataFetching<SpotTokenState>({
    fetchFn,
    refreshInterval: SPOT_TOKEN_POLL_MS,
    dependencies: [index],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
  return {
    page: read.data?.page ?? null,
    missing: read.data?.missing ?? (index === null ? "bad" : null),
    isLoading: read.isLoading,
    error: read.error,
    isStale: read.isStale,
    refetch: read.refetch,
  };
}
