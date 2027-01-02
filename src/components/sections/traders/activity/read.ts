import type { TradersActivity } from "@/services/traders";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Traders Activity the panels share. */
export type ActivityRead = ReadState<TradersActivity>;
