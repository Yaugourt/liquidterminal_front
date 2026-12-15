import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3Dex } from "../api";
import type { Hip3DexRead } from "../dex-types";

/**
 * The page of one DEX is read again this often (docs/DATA_BUDGET.md FR-174): the same pace as the DEXs tab, for the same
 * reason (its slowest inputs are read every 10 minutes or hourly, the 24 hour figures are not a ticker). The route
 * answers 304 when nothing changed.
 */
export const HIP3_DEX_POLL_MS = 60_000;

/**
 * The page of one HIP-3 DEX, read every 60 s while the page is mounted (paused while the browser tab is hidden). The code
 * can be in any case. `data.known` is false when the registry has no such DEX: nothing else is then read.
 */
export function useHip3Dex(dex: string) {
  return useDataFetching<Hip3DexRead>({
    fetchFn: (signal) => fetchHip3Dex(dex, signal),
    refreshInterval: HIP3_DEX_POLL_MS,
    dependencies: [dex],
    // As for the DEXs tab: the transport has already retried a failing read, so the panels show their error with a Retry.
    maxRetries: 0,
  });
}
