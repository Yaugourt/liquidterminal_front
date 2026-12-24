import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHypeBuybacks, fetchHypeOverview, fetchHypeRevenue, fetchHypeSupply } from "../api";

/** The live pages poll every minute: the fastest inputs of the back (price, the fund's running day) are renewed at that pace. */
export const HYPE_LIVE_POLL_MS = 60_000;
/** Supply and Revenue move by the quarter of an hour at most: every five minutes. */
export const HYPE_SLOW_POLL_MS = 300_000;

// `maxRetries: 0`: the transport already retried, so a failed panel shows its Retry at once; the poll asks again by itself.
const options = (refreshInterval: number) => ({ refreshInterval, dependencies: [], maxRetries: 0 });

/** One read per page (docs/DATA_BUDGET.md FR-214 to FR-217), paused while the browser tab is hidden. A failed refresh keeps the last answer. */
export const useHypeOverview = () => useDataFetching({ fetchFn: fetchHypeOverview, ...options(HYPE_LIVE_POLL_MS) });
export const useHypeSupplyPage = () => useDataFetching({ fetchFn: fetchHypeSupply, ...options(HYPE_SLOW_POLL_MS) });
export const useHypeBuybacks = () => useDataFetching({ fetchFn: fetchHypeBuybacks, ...options(HYPE_LIVE_POLL_MS) });
export const useHypeRevenue = () => useDataFetching({ fetchFn: fetchHypeRevenue, ...options(HYPE_SLOW_POLL_MS) });
