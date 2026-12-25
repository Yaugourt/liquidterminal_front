import { useCallback, useState } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Settled } from "../api";
import type { Hip4Settled, Hip4SettledQuery, Hip4SettledRead } from "../settled-types";

/**
 * The Settled tab is read again this often (docs/DATA_BUDGET.md FR-227): a result enters at most every 30 s and the
 * markets awaiting one come from the list the backend renews once a minute.
 */
export const HIP4_SETTLED_POLL_MS = 60_000;

/** A query as one string: two queries with the same key ask the route the same thing. */
export const hip4SettledKey = ({ category, deployer, result, detail, q, sort, dir, page, size }: Hip4SettledQuery): string =>
  JSON.stringify([category, deployer, result, detail, q, sort, dir, page, size]);

/** A read, with the key of the query it answers. */
export type Hip4SettledKeyedRead = Hip4SettledRead & { key: string };

/**
 * The Settled tab for a query, read every 60 s while the page is mounted (paused while the browser tab is hidden). Each
 * answer carries the key of its query, so a caller shows rows only under the filters they were asked with. `last` is the
 * last answer received whatever its query: the blocks that no filter touches stay on screen while another page or filter
 * is read, and when that read fails.
 */
export function useHip4Settled(query: Hip4SettledQuery) {
  const key = hip4SettledKey(query);
  // The key holds everything the request is made of: the function changes when the query does, not at each render.
  const fetchFn = useCallback(
    async (signal?: AbortSignal): Promise<Hip4SettledKeyedRead> => ({ ...(await fetchHip4Settled(query, signal)), key }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );
  const read = useDataFetching<Hip4SettledKeyedRead>({
    fetchFn,
    refreshInterval: HIP4_SETTLED_POLL_MS,
    dependencies: [fetchFn],
    // As for the other tabs: the panels show their error with a Retry instead of holding skeletons; the poll asks again.
    maxRetries: 0,
  });
  const [last, setLast] = useState<Hip4Settled | null>(null);
  if (read.data?.known && read.data.answer !== last) setLast(read.data.answer);
  return { ...read, last };
}
