import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPmAccountsPage, fetchPmHistory, fetchPmOverview } from "./api";
import type { PmAccountsPage, PmHistory, PmOverview, PmView } from "./types";

/**
 * The overview is read again this often (docs/DATA_BUDGET.md FR-201). The back holds the reserves 30 s and re-reads the
 * borrowers every 5 minutes, so a faster poll would mostly get a 304.
 */
export const PM_OVERVIEW_POLL_MS = 60_000;
/** The samples of a reserve are 4 hours apart and the back keeps its read 30 minutes (FR-203). */
export const PM_HISTORY_POLL_MS = 1_800_000;

/** The Portfolio margin overview, read every 60 s while the page is mounted (paused while the browser tab is hidden). */
export function usePmOverview() {
  return useDataFetching<PmOverview>({ fetchFn: fetchPmOverview, refreshInterval: PM_OVERVIEW_POLL_MS, dependencies: [], maxRetries: 0 });
}

/** A page of a view of the accounts beyond the first (the first is in the overview), read every 60 s while it is shown (FR-202). */
export function usePmAccountsPage(view: PmView, page: number) {
  return useDataFetching<PmAccountsPage>({ fetchFn: (signal) => fetchPmAccountsPage(view, page, signal), refreshInterval: PM_OVERVIEW_POLL_MS, dependencies: [view, page], maxRetries: 0 });
}

/** The history of one reserve, read again every 30 minutes (FR-203); each history panel reads its own token. */
export function usePmHistory(token: number) {
  return useDataFetching<PmHistory>({ fetchFn: (signal) => fetchPmHistory(token, signal), refreshInterval: PM_HISTORY_POLL_MS, dependencies: [token], maxRetries: 0 });
}
