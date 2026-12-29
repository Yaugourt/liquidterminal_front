import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3Share } from "../api";
import type { Hip3Share } from "../share-types";

/**
 * The share of HIP-3 over time and the volume by category (docs/DATA_BUDGET.md FR-295). Read when the page mounts,
 * never on a timer: a new point comes once a day.
 */
export function useHip3Share() {
  return useDataFetching<Hip3Share>({
    fetchFn: (signal) => fetchHip3Share(signal),
    refreshInterval: 0,
    maxRetries: 0,
  });
}
