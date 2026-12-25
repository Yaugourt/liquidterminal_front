import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchBuilderCodesBuilder } from "../api";
import type { BuilderCodesBuilder, BuilderCodesWindow } from "../types";

/** The page of one builder, read again every 60 s (docs/DATA_BUDGET.md FR-182); a change of window reads the new one. */
export function useBuilderCodesBuilder(address: string, window: BuilderCodesWindow) {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchBuilderCodesBuilder(address, window, signal), [address, window]);
  return useDataFetching<BuilderCodesBuilder>({ fetchFn, refreshInterval: 60_000, dependencies: [address, window], maxRetries: 0 });
}
