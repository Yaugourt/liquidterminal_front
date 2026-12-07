import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsSeries } from "../api";
import type { PerpsSeries } from "../types";

/** The hourly lines change once an hour (docs/DATA_BUDGET.md FR-150). */
export const PERPS_SERIES_POLL_MS = 3_600_000;

/**
 * The 7 day hourly lines drawn next to the rows of the Overview. They only
 * decorate rows that already carry their figures: while they load, or when
 * their read fails, a row simply has no line (nothing is invented).
 */
export function usePerpsSeries() {
  return useDataFetching<PerpsSeries>({
    fetchFn: fetchPerpsSeries,
    refreshInterval: PERPS_SERIES_POLL_MS,
    dependencies: [],
  });
}
