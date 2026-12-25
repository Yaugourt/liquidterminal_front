import type { Hip4Markets } from "@/services/hip4";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read the panels that no filter touches share. */
export type Hip4MarketsTabRead = ReadState<Hip4Markets>;
