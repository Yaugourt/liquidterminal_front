import { useCallback, useState } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Market } from "../api";
import type { Hip4MarketPage, Hip4MarketRead, Hip4MarketRef } from "../market-types";

/**
 * The page of one market is read again this often (docs/DATA_BUDGET.md FR-230): its figures come from the market list
 * the backend renews once a minute.
 */
export const HIP4_MARKET_POLL_MS = 60_000;

/**
 * One HIP-4 market, read every 60 s while its page is mounted (paused while the browser tab is hidden). When a read fails
 * with figures on screen, the previous answer stays and `isStale` is true. A market already shown that answers 404 has
 * left the list before its result is read: its answer stays too, and `delisted` says so. The caller remounts it for
 * another market.
 * @param market The pair of the address.
 */
export function useHip4Market(market: Hip4MarketRef) {
  const { kind, id } = market;
  const fetchFn = useCallback((signal?: AbortSignal) => fetchHip4Market({ kind, id }, signal), [kind, id]);
  const read = useDataFetching<Hip4MarketRead>({
    fetchFn,
    refreshInterval: HIP4_MARKET_POLL_MS,
    dependencies: [kind, id],
    // The panels show their error with a Retry instead of holding skeletons; the poll asks again.
    maxRetries: 0,
  });

  const [held, setHeld] = useState<Hip4MarketPage | null>(null);
  const answered = read.data?.known === true ? read.data.page : null;
  if (answered !== null && answered !== held) setHeld(answered);
  const page = answered ?? held;
  const gone = read.data?.known === false ? read.data.why : null;

  return {
    page,
    /** Why there is no market at this address; null once one has been shown. */
    missing: page === null ? gone : null,
    delisted: page !== null && gone === "unknown",
    isLoading: read.isLoading,
    error: page === null ? read.error : null,
    isStale: read.isStale || (page !== null && read.error !== null),
    refetch: read.refetch,
  };
}
