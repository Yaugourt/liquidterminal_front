import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsPositioningHip3Leaderboard, fetchPerpsPositioningLeaderboard } from "../api";
import type { LeaderboardBy, LeaderboardWindow, PerpsPositioningHip3Leaderboard, PerpsPositioningLeaderboard } from "../positioning-types";

/**
 * The rankings are read again this often (docs/DATA_BUDGET.md FR-161). The provider recomputes the 7 d and 30 d
 * rankings every 5 minutes and the all time one every hour, so a faster poll would only read the same copy.
 */
export const PERPS_POSITIONING_RANKING_POLL_MS = 300_000;

/** How long to wait before asking again after a 503 (the route's `Retry-After`). */
export const PERPS_POSITIONING_RANKING_RETRY_MS = 5_000;

/**
 * The traders' ranking for one window and one ranking, read every 5 minutes while the panel is mounted. A switch is
 * one new read; the first request of a ranking can answer 503 (it is computed while someone watches).
 */
export function usePerpsPositioningLeaderboard(window: LeaderboardWindow, by: LeaderboardBy, enabled = true) {
  return useDataFetching<PerpsPositioningLeaderboard>({
    fetchFn: (signal) => fetchPerpsPositioningLeaderboard({ window, by }, signal),
    refreshInterval: PERPS_POSITIONING_RANKING_POLL_MS,
    dependencies: [window, by],
    maxRetries: 0,
    enabled,
  });
}

/** The HIP-3 traders' ranking, read every 5 minutes while the panel is mounted; not at all while `enabled` is false. */
export function usePerpsPositioningHip3Leaderboard(enabled = true) {
  return useDataFetching<PerpsPositioningHip3Leaderboard>({
    fetchFn: (signal) => fetchPerpsPositioningHip3Leaderboard(signal),
    refreshInterval: PERPS_POSITIONING_RANKING_POLL_MS,
    maxRetries: 0,
    enabled,
  });
}
