import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchBuilderCodesTrends } from "../api";
import type { BuilderCodesTrends, BuilderCodesTrendsRange } from "../types";

/** The history is read again this often (docs/DATA_BUDGET.md FR-210): the backend reads its table once a minute per range. */
export const BUILDER_CODES_TRENDS_POLL_MS = 60_000;

/** The Trends tab for one range, read again every 60 s; a change of range reads the new one. */
export function useBuilderCodesTrends(range: BuilderCodesTrendsRange) {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchBuilderCodesTrends(range, signal), [range]);
  return useDataFetching<BuilderCodesTrends>({ fetchFn, refreshInterval: BUILDER_CODES_TRENDS_POLL_MS, dependencies: [range], maxRetries: 0 });
}
