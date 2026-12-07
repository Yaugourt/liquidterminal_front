import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsMarkets } from "../api";
import type { MarketsResponse, PerpsMarketsParams } from "../types";

/** The market list is read again this often (docs/DATA_BUDGET.md FR-150). */
export const PERPS_MARKETS_POLL_MS = 15_000;

/** Every tradable perpetual market, read every 15 s (paused while the tab is hidden). */
export function usePerpsMarkets(params: PerpsMarketsParams = {}) {
  const { dex, category } = params;
  return useDataFetching<MarketsResponse>({
    fetchFn: (signal) => fetchPerpsMarkets({ dex, category }, signal),
    refreshInterval: PERPS_MARKETS_POLL_MS,
    dependencies: [dex?.join(",") ?? "", category ?? ""],
  });
}
