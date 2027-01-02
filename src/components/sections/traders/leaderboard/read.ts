import type { TradersLeaderboard } from "@/services/traders";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Traders Leaderboard the panels share. */
export type LeaderboardRead = ReadState<TradersLeaderboard>;
