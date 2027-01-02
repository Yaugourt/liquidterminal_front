import type { Hip3Auctions } from "@/services/hip3";
import type { ReadState } from "../../perpetuals/shared/read";

/** The read of the HIP-3 Auctions tab the panels share: the answer, whether it is old, whether it failed, and the retry. */
export type Hip3AuctionsRead = ReadState<Hip3Auctions>;
