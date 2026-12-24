import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchBuilderCodesBuilders } from "../api";
import type { BuilderCodesBuilders, BuilderCodesSort, BuilderCodesWindow } from "../types";

/** The ranking is read again this often (docs/DATA_BUDGET.md FR-182): the backend renews it once a minute. */
export const BUILDER_CODES_BUILDERS_POLL_MS = 60_000;

/** The Builders tab for one window and one sort, read again every 60 s; a change of either reads the new ranking. */
export function useBuilderCodesBuilders(window: BuilderCodesWindow, sort: BuilderCodesSort) {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchBuilderCodesBuilders(window, sort, signal), [window, sort]);
  return useDataFetching<BuilderCodesBuilders>({ fetchFn, refreshInterval: BUILDER_CODES_BUILDERS_POLL_MS, dependencies: [window, sort], maxRetries: 0 });
}
