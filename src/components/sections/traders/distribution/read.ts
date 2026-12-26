import type { TradersDistribution } from "@/services/traders";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Traders Distribution the panels share. */
export type DistributionRead = ReadState<TradersDistribution>;
