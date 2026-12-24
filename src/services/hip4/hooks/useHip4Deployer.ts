import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip4Deployer } from "../api";
import type { Hip4DeployerRead } from "../deployer-types";

/**
 * The page of one deployer is read again this often (docs/DATA_BUDGET.md FR-223): like the tab, its figures come from the
 * market list the backend renews once a minute.
 */
export const HIP4_DEPLOYER_POLL_MS = 60_000;

/**
 * One HIP-4 deployer, read every 60 s while its page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 * @param venue The deployer's name, as the address says it.
 */
export function useHip4Deployer(venue: string) {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchHip4Deployer(venue, signal), [venue]);
  return useDataFetching<Hip4DeployerRead>({
    fetchFn,
    refreshInterval: HIP4_DEPLOYER_POLL_MS,
    dependencies: [venue],
    // As for the tab: the panels show their error with a Retry instead of holding skeletons; the poll asks again.
    maxRetries: 0,
  });
}
