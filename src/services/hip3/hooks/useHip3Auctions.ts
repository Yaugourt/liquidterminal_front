import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchHip3Auctions } from "../api";
import type { Hip3AuctionHistorySize, Hip3AuctionWindow, Hip3Auctions } from "../auctions-types";

/**
 * The Auctions tab is read again this often (docs/DATA_BUDGET.md FR-179). The backend reads Hyperliquid's auction state
 * every two minutes and keeps the answer in a copy, so a faster poll would mostly get a 304; the price is the price at
 * that read, so the page never ticks it between two reads.
 */
export const HIP3_AUCTIONS_POLL_MS = 60_000;

/**
 * The HIP-3 Auctions tab, read every 60 s while the page is mounted (paused while the browser tab is hidden), once per
 * window and per history size the visitor picks. The previous answer stays on screen while a new one loads; when a read
 * fails with figures on screen, `data` keeps them and `isStale` is true.
 */
export function useHip3Auctions(window: Hip3AuctionWindow, history: Hip3AuctionHistorySize) {
  return useDataFetching<Hip3Auctions>({
    fetchFn: (signal) => fetchHip3Auctions(window, history, signal),
    refreshInterval: HIP3_AUCTIONS_POLL_MS,
    dependencies: [window, history],
    // As for the other tabs: the panels show their error with a Retry instead of holding skeletons; the poll asks again by itself.
    maxRetries: 0,
  });
}
