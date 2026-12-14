import type { ReadState } from "../../perpetuals/shared/read";
import type { Hip3Overview } from "@/services/hip3";

/** The read of the HIP-3 overview the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type Hip3Read = ReadState<Hip3Overview>;
