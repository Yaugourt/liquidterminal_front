import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchTradersDays } from "../api";
import type { TradersDays } from "../days-types";

/** The closed days are read again this often (docs/DATA_BUDGET.md FR-310): a day is added once a day, a little after midnight UTC. */
export const TRADERS_DAYS_POLL_MS = 600_000;

/** The Traders section day by day, closed UTC days only. */
export function useTradersDays() {
  return useDataFetching<TradersDays>({ fetchFn: fetchTradersDays, refreshInterval: TRADERS_DAYS_POLL_MS, dependencies: [], maxRetries: 0 });
}
