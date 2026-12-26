import { useCallback, useMemo } from "react";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchTradersLeaderboard } from "../api";
import type { LeaderboardQuery, TradersLeaderboard } from "../leaderboard-types";

/** The Leaderboard is read again this often (docs/DATA_BUDGET.md): the ranking file is kept 10 minutes, the rankings 5. */
export const TRADERS_LEADERBOARD_POLL_MS = 60_000;

/**
 * One choice of the Traders Leaderboard, read again every 60 s while the page is mounted and at once when the choice
 * changes. While a new choice loads, the previous answer stays on screen.
 */
export function useTradersLeaderboard(query: LeaderboardQuery) {
  const { source, window, sort, limit, q, noVolume } = query;
  const key = `${source}|${window}|${sort}|${limit}|${q}|${noVolume}`;
  const stable = useMemo(() => ({ source, window, sort, limit, q, noVolume }), [source, window, sort, limit, q, noVolume]);
  const fetchFn = useCallback((signal?: AbortSignal) => fetchTradersLeaderboard(stable, signal), [stable]);
  return useDataFetching<TradersLeaderboard>({
    fetchFn,
    refreshInterval: TRADERS_LEADERBOARD_POLL_MS,
    dependencies: [key],
    maxRetries: 0,
  });
}
