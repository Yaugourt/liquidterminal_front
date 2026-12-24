import type { Hip4Overview } from "@/services/hip4";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the HIP-4 overview the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type Hip4Read = ReadState<Hip4Overview>;
