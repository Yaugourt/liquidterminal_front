import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchTradersDistribution } from "../api";
import type { TradersDistribution } from "../distribution-types";

/** The Distribution is read again this often (docs/DATA_BUDGET.md): the same ranking file as the Overview, a 304 while it has not changed. */
export const TRADERS_DISTRIBUTION_POLL_MS = 60_000;

/** The Traders Distribution, the four windows in one answer, read again every 60 s while mounted. */
export function useTradersDistribution() {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchTradersDistribution(signal), []);
  return useDataFetching<TradersDistribution>({ fetchFn, refreshInterval: TRADERS_DISTRIBUTION_POLL_MS, dependencies: ["distribution"], maxRetries: 0 });
}
