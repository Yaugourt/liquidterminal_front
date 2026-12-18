import type { TradersOverview } from "@/services/traders";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Traders overview the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type TradersRead = ReadState<TradersOverview>;
