import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchPerpsLiquidityMarket, fetchPerpsMarket, fetchPerpsMarketLiquidations, fetchPerpsPositioningMarket, fetchPerpsPriceHistory } from "../api";
import type { MarketLiquidationsWindow, MarketWindow, PerpsLiquidityMarket, PerpsMarket, PerpsMarketLiquidations, PerpsPositioningMarket, PerpsPriceHistory, PriceHistoryHours } from "../market-types";

/**
 * A market's live answer is read again this often (docs/DATA_BUDGET.md FR-166). The back rebuilds it at most every
 * 5 seconds and its large trades and TWAPs move in seconds, but the figures of one page do not need to be faster
 * than the other Perpetuals tabs, so it reads every 15 s and never faster.
 */
export const PERPS_MARKET_POLL_MS = 15_000;

/** The market's liquidity row is read again this often (FR-169): the books of the largest markets are read every 5 minutes. */
export const PERPS_LIQUIDITY_MARKET_POLL_MS = 60_000;

/** The market's positioning row is read again this often (FR-170): the cohort loop runs hourly. */
export const PERPS_POSITIONING_MARKET_POLL_MS = 300_000;

// As for the other perps routes: the transport has already retried a failing read three times, so the panels show
// their error with a Retry after about 7 s instead of holding skeletons; the poll asks again by itself.

/**
 * One market's live answer for one window of the large trades, read every 15 s while the page is mounted (paused
 * while the browser tab is hidden). A window change is one new read. When a read fails with figures on screen, `data`
 * keeps the previous answer and `isStale` is true.
 */
export function usePerpsMarket(market: string, window: MarketWindow) {
  return useDataFetching<PerpsMarket>({
    fetchFn: (signal) => fetchPerpsMarket(market, window, signal),
    refreshInterval: PERPS_MARKET_POLL_MS,
    dependencies: [market, window],
    maxRetries: 0,
  });
}

/**
 * One market's hourly price line for one window (docs/DATA_BUDGET.md FR-167). It is read when the hook mounts and
 * again when the market or the window changes, never on a timer: the line moves once an hour. Mount it only while
 * its panel is on screen.
 */
export function usePerpsPriceHistory(market: string, hours: PriceHistoryHours) {
  return useDataFetching<PerpsPriceHistory>({
    fetchFn: (signal) => fetchPerpsPriceHistory(market, hours, signal),
    refreshInterval: 0,
    dependencies: [market, hours],
    maxRetries: 0,
  });
}

/**
 * One market's liquidations for one window (docs/DATA_BUDGET.md FR-168). Read when the hook mounts and when the
 * market or the window changes; the 24 h window is read again every 5 minutes (the back keeps its copy that long),
 * the longer ones never.
 */
export function usePerpsMarketLiquidations(market: string, window: MarketLiquidationsWindow) {
  return useDataFetching<PerpsMarketLiquidations>({
    fetchFn: (signal) => fetchPerpsMarketLiquidations(market, window, signal),
    refreshInterval: window === "24h" ? 300_000 : 0,
    dependencies: [market, window],
    maxRetries: 0,
  });
}

/** One market's spread, depth and order cost now, read every minute while its panel is mounted (docs/DATA_BUDGET.md FR-169). */
export function usePerpsLiquidityMarket(market: string) {
  return useDataFetching<PerpsLiquidityMarket>({
    fetchFn: (signal) => fetchPerpsLiquidityMarket(market, signal),
    refreshInterval: PERPS_LIQUIDITY_MARKET_POLL_MS,
    dependencies: [market],
    maxRetries: 0,
  });
}

/** What the cohort holds on one native coin now, read every 5 minutes while its panel is mounted (docs/DATA_BUDGET.md FR-170). */
export function usePerpsPositioningMarket(market: string) {
  return useDataFetching<PerpsPositioningMarket>({
    fetchFn: (signal) => fetchPerpsPositioningMarket(market, signal),
    refreshInterval: PERPS_POSITIONING_MARKET_POLL_MS,
    dependencies: [market],
    maxRetries: 0,
  });
}
