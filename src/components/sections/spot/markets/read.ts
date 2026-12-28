import type { SpotMarkets } from "@/services/spot";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Spot markets the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type SpotMarketsRead = ReadState<SpotMarkets>;
