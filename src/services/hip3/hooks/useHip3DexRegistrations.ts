import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3DexRegistrations } from "../api";
import type { Hip3DexRegistrations, Hip3RegistrationStatusFilter } from "../dex-types";

/**
 * The attempts to register a market on one DEX (docs/DATA_BUDGET.md FR-178). Read when the hook mounts and again when the
 * filter or the page changes, never on a timer: the feed gets a handful of rows a month, and the ribbon of the page
 * (read every minute) already carries the counts.
 */
export function useHip3DexRegistrations(dex: string, status: Hip3RegistrationStatusFilter, page: number) {
  return useDataFetching<Hip3DexRegistrations>({
    fetchFn: (signal) => fetchHip3DexRegistrations(dex, status, page, signal),
    refreshInterval: 0,
    dependencies: [dex, status, page],
    maxRetries: 0,
  });
}
