import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3Dexs } from "../api";
import type { Hip3Dexs } from "../dexs-types";

/**
 * The DEXs tab is read again this often (docs/DATA_BUDGET.md FR-173). Slower than the Overview's 15 s on purpose: the
 * tab is a registry (who runs each DEX, how it is set, how full it is). Its slowest inputs are read hourly (stake) or
 * every 10 minutes (caps), and the volume and open interest it shows are a ranking of 24 hour figures, not a live
 * ticker. The backend answers 304 when nothing changed.
 */
export const HIP3_DEXS_POLL_MS = 60_000;

/**
 * The HIP-3 DEXs tab, read every 60 s while the page is mounted (paused while the browser tab is hidden). When a read
 * fails with figures on screen, `data` keeps the previous answer and `isStale` is true.
 */
export function useHip3Dexs() {
  return useDataFetching<Hip3Dexs>({
    fetchFn: fetchHip3Dexs,
    refreshInterval: HIP3_DEXS_POLL_MS,
    dependencies: [],
    // As for the Overview: the transport has already retried a failing read, so the panels show their error with a
    // Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
