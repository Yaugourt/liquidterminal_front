import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3DexHistory } from "../api";
import type { Hip3DexHistory } from "../dex-types";
import type { Hip3HistoryRange } from "../types";

/**
 * The daily history of one DEX over one window (docs/DATA_BUDGET.md FR-175). It is read when the hook mounts and again
 * when the window changes, never on a timer: the table behind it is written once a day. Mount it when the panel nears the
 * screen, with the window the visitor picked.
 */
export function useHip3DexHistory(dex: string, range: Hip3HistoryRange) {
  return useDataFetching<Hip3DexHistory>({
    fetchFn: (signal) => fetchHip3DexHistory(dex, range, signal),
    refreshInterval: 0,
    dependencies: [dex, range],
    maxRetries: 0,
  });
}
