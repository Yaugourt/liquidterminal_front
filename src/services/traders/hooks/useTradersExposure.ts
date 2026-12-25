import { useCallback } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchTradersExposure } from "../api";
import type { TradersExposure } from "../exposure-types";

/** The Exposure is read again this often (docs/DATA_BUDGET.md): the positioning loop rewrites its copy every minute, a 304 while it has not changed. */
export const TRADERS_EXPOSURE_POLL_MS = 60_000;

/** The Traders Exposure, every block in one answer, read again every 60 s while mounted. */
export function useTradersExposure() {
  const fetchFn = useCallback((signal?: AbortSignal) => fetchTradersExposure(signal), []);
  return useDataFetching<TradersExposure>({ fetchFn, refreshInterval: TRADERS_EXPOSURE_POLL_MS, dependencies: ["exposure"], maxRetries: 0 });
}
