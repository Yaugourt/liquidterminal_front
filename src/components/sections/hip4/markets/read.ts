import type { Hip4Markets, useHip4Markets } from "@/services/hip4";
import { useReadState, type ReadState } from "../../perpetuals/shared/read";

/** The read the panels that no filter touches share. */
export type Hip4MarketsTabRead = ReadState<Hip4Markets>;

/** What the panels no filter touches read from the hook: the last answer, old once a read after it has failed. */
export function useMarketsTabRead({ last, isLoading, error, isStale, refetch }: ReturnType<typeof useHip4Markets>): Hip4MarketsTabRead {
  return useReadState<Hip4Markets>({ data: last, isLoading, error: last ? null : error, isStale: last !== null && (isStale || error !== null), refetch });
}
