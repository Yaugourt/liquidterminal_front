import type { PmOverview } from "@/services/portfolio-margin";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Portfolio margin overview the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type PmRead = ReadState<PmOverview>;
