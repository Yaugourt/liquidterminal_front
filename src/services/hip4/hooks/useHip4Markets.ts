import { useCallback, useState } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Markets } from "../api";
import type { Hip4Markets, Hip4MarketsQuery, Hip4MarketsRead } from "../markets-types";

/** The Markets tab is read again this often (docs/DATA_BUDGET.md FR-229): the back renews the list once a minute. */
export const HIP4_MARKETS_POLL_MS = 60_000;

/** A query as one string: two queries with the same key ask the route the same thing. */
export const hip4MarketsKey = ({ category, deployer, status, q, sort, dir, page, size }: Hip4MarketsQuery): string =>
  JSON.stringify([category, deployer, status, q, sort, dir, page, size]);

/** A read, with the key of the query it answers. */
export type Hip4MarketsKeyedRead = Hip4MarketsRead & { key: string };

/**
 * The Markets tab for a query, read every 60 s while the page is mounted (paused while the browser tab is hidden). Each
 * answer carries the key of its query, so a caller shows rows only under the filters they were asked with. `last` is the
 * last answer received whatever its query: the blocks that no filter touches stay on screen while another page or filter
 * is read, and when that read fails.
 */
export function useHip4Markets(query: Hip4MarketsQuery) {
  const key = hip4MarketsKey(query);
  // The key holds everything the request is made of: the function changes when the query does, not at each render.
  const fetchFn = useCallback(
    async (signal?: AbortSignal): Promise<Hip4MarketsKeyedRead> => ({ ...(await fetchHip4Markets(query, signal)), key }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );
  const read = useDataFetching<Hip4MarketsKeyedRead>({
    fetchFn,
    refreshInterval: HIP4_MARKETS_POLL_MS,
    dependencies: [fetchFn],
    // As for the other tabs: the panels show their error with a Retry instead of holding skeletons; the poll asks again.
    maxRetries: 0,
  });
  const [last, setLast] = useState<Hip4Markets | null>(null);
  if (read.data?.known && read.data.answer !== last) setLast(read.data.answer);
  return { ...read, last };
}
