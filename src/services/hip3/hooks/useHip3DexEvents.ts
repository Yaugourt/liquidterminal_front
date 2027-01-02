import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3DexEvents } from "../api";
import type { Hip3DexEvents } from "../dex-types";

/**
 * The journal of one DEX is read again every 5 minutes while its panel is mounted (docs/DATA_BUDGET.md FR-177): a row is
 * a change the tracker confirmed after it held for a while, a few a week on a quiet DEX; the backend answers 304 when
 * nothing was added.
 */
export const HIP3_DEX_EVENTS_POLL_MS = 300_000;

/** The changes of one DEX and of its markets, newest first, at most 50. */
export function useHip3DexEvents(dex: string) {
  return useDataFetching<Hip3DexEvents>({
    fetchFn: (signal) => fetchHip3DexEvents(dex, signal),
    refreshInterval: HIP3_DEX_EVENTS_POLL_MS,
    dependencies: [dex],
    maxRetries: 0,
  });
}
