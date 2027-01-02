import type { Hip3Dexs } from "@/services/hip3";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the HIP-3 DEXs tab the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type Hip3DexsRead = ReadState<Hip3Dexs>;
