import type { SpotOverview } from "@/services/spot";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Spot overview the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type SpotRead = ReadState<SpotOverview>;
