import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchBuilderCodesOverview } from "../api";
import type { BuilderCodesOverview } from "../types";

/** The Overview is read again this often (docs/DATA_BUDGET.md FR-182): the backend renews its reads once a minute. */
export const BUILDER_CODES_OVERVIEW_POLL_MS = 60_000;

/** The Builder codes Overview, read every 60 s while the page is mounted. When a read fails with figures on screen, `data` keeps the previous answer and `isStale` is true. */
export function useBuilderCodesOverview() {
  return useDataFetching<BuilderCodesOverview>({
    fetchFn: fetchBuilderCodesOverview,
    refreshInterval: BUILDER_CODES_OVERVIEW_POLL_MS,
    dependencies: [],
    maxRetries: 0,
  });
}
