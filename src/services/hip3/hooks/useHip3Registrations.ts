import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3Registrations } from "../api";
import type { Hip3AuctionWindow } from "../auctions-types";
import type { Hip3DexRegistrations, Hip3RegistrationStatusFilter } from "../dex-types";

/**
 * The attempts to register a market, for every DEX or the one picked (docs/DATA_BUDGET.md FR-180). Read when the hook
 * mounts (the panel mounts it when it nears the screen) and again when a filter or the page changes, never on a timer:
 * the Auctions tab's own read already carries the counts.
 */
export function useHip3Registrations(status: Hip3RegistrationStatusFilter, dex: string | null, window: Hip3AuctionWindow, page: number) {
  return useDataFetching<Hip3DexRegistrations>({
    fetchFn: (signal) => fetchHip3Registrations(status, dex, window, page, signal),
    refreshInterval: 0,
    dependencies: [status, dex, window, page],
    maxRetries: 0,
  });
}
