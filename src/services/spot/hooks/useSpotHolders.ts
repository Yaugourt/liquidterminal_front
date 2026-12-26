import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { failureOf } from "@/services/api/error-handler";
import { fetchTokenHolders } from "@/services/market/spot/api";
import type { TokenHoldersPage } from "@/services/market/spot/types";

/** The holder lists are renewed every few minutes and the backend keeps the aggregate: polling faster re-reads one page. */
const HOLDERS_REFRESH_MS = 5 * 60_000;

interface HoldersRead {
  list: TokenHoldersPage | null;
  /** The backend has no list under this name. */
  missing: boolean;
}

/**
 * The largest holders of a token for its page: page 1 of `/market/holders/:token` (docs/DATA_BUDGET.md FR-53). It tells a
 * name with no list (404) from a read that failed, which `useTokenHolders` cannot: its error is only a message.
 * @param name The name the list is asked with (`head.holdersName`); null asks nothing.
 * @param limit The holders read.
 */
export function useSpotHolders(name: string | null, limit: number) {
  const fetchFn = useCallback(
    async (signal?: AbortSignal): Promise<HoldersRead> => {
      if (name === null) return { list: null, missing: false };
      try {
        return { list: await fetchTokenHolders(name, 1, limit, signal), missing: false };
      } catch (error) {
        if (failureOf(error).status === 404) return { list: null, missing: true };
        throw error;
      }
    },
    [name, limit]
  );
  const read = useDataFetching<HoldersRead>({ fetchFn, refreshInterval: name === null ? 0 : HOLDERS_REFRESH_MS, maxRetries: 0, dependencies: [name, limit] });
  return {
    list: read.data?.list ?? null,
    missing: read.data?.missing ?? false,
    isLoading: name !== null && read.data === null && read.error === null,
    error: read.error,
    isStale: read.isStale,
    refetch: read.refetch,
  };
}
export type SpotHoldersRead = ReturnType<typeof useSpotHolders>;
