import type { TradersExposure } from "@/services/traders";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Traders Exposure the panels share. */
export type ExposureRead = ReadState<TradersExposure>;
