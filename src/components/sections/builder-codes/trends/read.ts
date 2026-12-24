import type { BuilderCodesTrends } from "@/services/builder-codes";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Builder codes Trends tab the panels share. */
export type TrendsRead = ReadState<BuilderCodesTrends>;

/** Where the daily blocks say their figures come from, printed in the foot while nothing is read yet. */
export const FILES_SOURCES = ["hyperliquid", "liquidterminal"] as const;
