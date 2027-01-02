import type { SpotTokensAnswer } from "@/services/spot";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the Spot tokens the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type SpotTokensRead = ReadState<SpotTokensAnswer>;
