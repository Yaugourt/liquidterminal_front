import type { Hip3DexPage } from "@/services/hip3";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the page of one DEX the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type Hip3DexPageRead = ReadState<Hip3DexPage>;
