import { useCallback, useMemo } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchTradersActivity } from "../api";
import type { ActivityQuery, TradersActivity } from "../activity-types";

/** Activity is read again this often (docs/DATA_BUDGET.md): the samples change once an hour, the lists every minute. */
export const TRADERS_ACTIVITY_POLL_MS = 60_000;

/** One choice of the Traders Activity, read again every 60 s while mounted and at once when the choice changes. */
export function useTradersActivity(query: ActivityQuery) {
  const { series, hours } = query;
  const stable = useMemo(() => ({ series, hours }), [series, hours]);
  const fetchFn = useCallback((signal?: AbortSignal) => fetchTradersActivity(stable, signal), [stable]);
  return useDataFetching<TradersActivity>({ fetchFn, refreshInterval: TRADERS_ACTIVITY_POLL_MS, dependencies: [`${series}|${hours}`], maxRetries: 0 });
}
