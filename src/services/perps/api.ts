import { isAxiosError } from "axios";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import type { StandardError } from "@/services/api/types";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseLiquidity, parseLiquidityHistory, parseLiquidityMarket, parseMarket, parseMarketLiquidations, parsePositioningMarket, parsePriceHistory, parseOrderFlow, parseFunding, parseFundingHeat, parseFundingHistory, parseLiquidations, parseOi, parseOiHistory, parseOverview, parsePositioning, parsePositioningCoin, parsePositioningHip3Leaderboard, parsePositioningLeaderboard } from "./parse";
import type { PerpsFunding } from "./funding-types";
import type { FundingHeatDays, FundingHistoryDays, PerpsFundingHeat, PerpsFundingHistory } from "./funding-history-types";
import type { MarketLiquidationsWindow, MarketWindow, PerpsLiquidityMarket, PerpsMarket, PerpsMarketLiquidations, PerpsPositioningMarket, PerpsPriceHistory, PriceHistoryHours } from "./market-types";
import type { LiquidityHistoryHours, LiquidityScope, LiquiditySort, PerpsLiquidity, PerpsLiquidityHistory } from "./liquidity-types";
import type { PerpsLiquidations, PerpsLiquidationsParams } from "./liquidations-types";
import type { OrderFlowWindow, PerpsOrderFlow } from "./order-flow-types";
import type { OiHistoryHours, OiHistoryTarget, PerpsOi, PerpsOiHistory } from "./oi-types";
import type { LeaderboardBy, LeaderboardWindow, PerpsPositioning, PerpsPositioningCoin, PerpsPositioningHip3Leaderboard, PerpsPositioningLeaderboard, PositioningHours } from "./positioning-types";
import { marketsResponseSchema, perpsSeriesSchema, type MarketsResponse, type PerpsMarketsParams, type PerpsOverview, type PerpsSeries } from "./types";

/** The reason a history block carries when the backend does not know the market (its 404). */
export const UNKNOWN_MARKET_REASON = "PERPS_MARKET_UNKNOWN";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/**
 * The figures of the Perpetuals Overview, one block per panel. The backend
 * answers from copies it keeps: asking never starts an upstream read. The
 * routes send an ETag with `Cache-Control: no-cache`, so the browser revalidates
 * each poll with `If-None-Match` by itself and a 304 hands back the copy it
 * holds: the data the caller keeps on a poll that did not change is that copy.
 * (Setting the header by hand would need `If-None-Match` and `ETag` in the
 * backend's CORS lists, which they are not.)
 * @param signal Cancels the request.
 */
export const fetchPerpsOverview = async (signal?: AbortSignal): Promise<PerpsOverview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PERPS_OVERVIEW, undefined, { signal });
    return parseOverview(response.data);
  }, "fetching the perpetuals overview");
};

/**
 * Every tradable perpetual market, native and HIP-3, from the same snapshot as
 * the overview (same `seq`). `dex` (repeatable, `native` for the main DEX) and
 * `category` narrow the list on the backend.
 */
export const fetchPerpsMarkets = async (params: PerpsMarketsParams = {}, signal?: AbortSignal): Promise<MarketsResponse> => {
  return withErrorHandling(async () => {
    const query = new URLSearchParams();
    for (const dex of params.dex ?? []) query.append("dex", dex);
    if (params.category) query.set("category", params.category);
    const suffix = query.size > 0 ? `?${query.toString()}` : "";
    const response = await get<Envelope>(`${ENDPOINTS.PERPS_MARKETS}${suffix}`, undefined, { signal });
    return marketsResponseSchema.parse(response.data);
  }, "fetching the perpetual markets");
};

/** The last 7 days of hourly price lines and hourly funding lines of the markets the Overview lists. */
export const fetchPerpsSeries = async (signal?: AbortSignal): Promise<PerpsSeries> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PERPS_SERIES, undefined, { signal });
    return perpsSeriesSchema.parse(response.data);
  }, "fetching the perpetual hourly lines");
};

/** The message of the error a period with no copy yet throws (503, code `PERPS_LIQUIDATIONS_UNAVAILABLE`): the page waits instead of failing. */
export const LIQUIDATIONS_NOT_READY = "The liquidations of this period are not ready yet";

/** True for the backend's 503 with the given code: the answer before the first copy of a period or a ranking exists. */
function hasNoCopyYet(error: StandardError, code: string): boolean {
  const body = error.response?.data as { code?: unknown } | undefined;
  return error.response?.status === 503 && body?.code === code;
}

/**
 * The Liquidations tab: totals, sides, the market table, size classes, the largest events, the busiest
 * minutes, the timeline and the state of the table, for one period and one scope. The backend answers from a
 * copy it keeps per (period, scope): asking never starts a query. ETag and `no-cache`, as the overview.
 * A period with no copy yet answers 503: the error then carries `LIQUIDATIONS_NOT_READY` as its message.
 * @param params The window (`1h`, `24h`, `7d`, `30d`) and the perimeter (`all`, `native`, `hip3`).
 * @param signal Cancels the request.
 */
export const fetchPerpsLiquidations = async ({ period, scope }: PerpsLiquidationsParams, signal?: AbortSignal): Promise<PerpsLiquidations> => {
  try {
    return await withErrorHandling(async () => {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_LIQUIDATIONS}?period=${period}&scope=${scope}`, undefined, { signal });
      return parseLiquidations(response.data);
    }, "fetching the perpetual liquidations");
  } catch (error) {
    throw hasNoCopyYet(error as StandardError, "PERPS_LIQUIDATIONS_UNAVAILABLE") ? { ...(error as StandardError), message: LIQUIDATIONS_NOT_READY } : error;
  }
};

/**
 * The Funding tab: who pays whom and how much, the highest and lowest rates, the dollars that move a day, the
 * same asset on several DEXs, the cuts by DEX and category, and the history figures (sign changes and averages
 * over 24 h, 7 d and 30 d), one block each. The backend answers from copies it keeps: asking never starts an
 * upstream read. ETag and `no-cache`, as the overview. Before the first market snapshot it answers 503.
 * @param signal Cancels the request.
 */
export const fetchPerpsFunding = async (signal?: AbortSignal): Promise<PerpsFunding> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PERPS_FUNDING, undefined, { signal });
    return parseFunding(response.data);
  }, "fetching the perpetual funding");
};

/**
 * The Funding tab's heat grid: the hourly rates of the 60 markets with the most open interest on one shared
 * axis, over the last 14 days (the window the page reads; a 7 day grid is the end of the same arrays, so the page
 * cuts it itself instead of asking twice). The backend rebuilds the grid once an hour and answers from that copy
 * (ETag, `no-cache`, 304); the body is the heaviest of the tab (about 225 to 285 KB, 35 to 44 KB gzipped).
 * @param days The window in days, 7 or 14.
 * @param signal Cancels the request.
 */
export const fetchPerpsFundingHeat = async (days: FundingHeatDays = 14, signal?: AbortSignal): Promise<PerpsFundingHeat> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(`${ENDPOINTS.PERPS_FUNDING_HEAT}?days=${days}`, undefined, { signal });
    return parseFundingHeat(response.data);
  }, "fetching the perpetual funding heat grid");
};

/**
 * One market's hourly funding rates over 7, 14, 30 or 90 days, with its gaps and what the hourly table covers.
 * Asked for one market and one window at a time, only when a visitor opens that market's history. A market the
 * list does not know answers 404.
 * @param market The market id as the list spells it (`BTC`, `xyz:SP500`).
 * @param days The window in days.
 * @param signal Cancels the request.
 */
export const fetchPerpsFundingHistory = async (market: string, days: FundingHistoryDays, signal?: AbortSignal): Promise<PerpsFundingHistory> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_FUNDING_HISTORY}?market=${encodeURIComponent(market)}&days=${days}`, undefined, { signal });
      return parseFundingHistory(response.data);
    } catch (error) {
      // The backend answers 404 for a market that is not in its list: that is an answer ("not in the list"), not a failure to retry.
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      return parseFundingHistory({ updatedAt: Date.now(), market, days, series: { status: "unavailable", readAt: null, source: [], reasons: [UNKNOWN_MARKET_REASON], data: null } });
    }
  }, "fetching the perpetual funding history");
};

/**
 * The Open interest tab: the ribbon, the cuts by DEX and by category, the concentration, the biggest movers, the
 * markets at their cap, the DEX ceilings and the table of every market, one block each. The live figures cover
 * every tradable market; every change (and the movers) exists only for the markets the hourly table has history
 * for, and the answer says over how many. The backend answers from copies it keeps: asking never starts an
 * upstream read. ETag and `no-cache`, as the overview. Before the first market snapshot it answers 503.
 * @param signal Cancels the request.
 */
export const fetchPerpsOi = async (signal?: AbortSignal): Promise<PerpsOi> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PERPS_OI, undefined, { signal });
    return parseOi(response.data);
  }, "fetching the perpetual open interest");
};

/**
 * The hourly open interest of one perimeter (`scope`: all, native, HIP-3) or of one market, over 24 hours to a
 * year, with its gaps and what the hourly table covers. A perimeter's series sums only the markets that have a
 * row that hour (its `markets` array says how many). A market the list does not know answers 404.
 * @param target A perimeter or a market id as the list spells it (`BTC`, `xyz:SP500`).
 * @param hours The window in hours.
 * @param signal Cancels the request.
 */
export const fetchPerpsOiHistory = async (target: OiHistoryTarget, hours: OiHistoryHours, signal?: AbortSignal): Promise<PerpsOiHistory> => {
  return withErrorHandling(async () => {
    const subject = "scope" in target ? `scope=${target.scope}` : `market=${encodeURIComponent(target.market)}`;
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_OI_HISTORY}?${subject}&hours=${hours}`, undefined, { signal });
      return parseOiHistory(response.data);
    } catch (error) {
      // The backend answers 404 for a market that is not in its list: that is an answer ("not in the list"), not a failure to retry.
      if ("scope" in target || !isAxiosError(error) || error.response?.status !== 404) throw error;
      return parseOiHistory({ updatedAt: Date.now(), scope: null, market: target.market, hours, series: { status: "unavailable", readAt: null, source: [], reasons: [UNKNOWN_MARKET_REASON], data: null } });
    }
  }, "fetching the perpetual open interest history");
};

/** The message of the error a ranking with no copy yet throws (503, `Retry-After: 5`): the panel waits and asks again instead of failing. */
export const RANKING_NOT_READY = "The ranking is not ready yet";

/**
 * The Positioning tab: the cohort's book, its coins, who is in it, and the history of its long share over 24 h,
 * 7 d or 30 d, one block each. The cohort is our own construct (80 wallets picked from two 24 h lists, native
 * perpetuals only): every figure is about it, never about the market. The backend answers from copies it keeps:
 * asking never starts an upstream read. ETag and `no-cache`, as the overview. With neither the book nor a stored
 * hour it answers 503.
 * @param hours The window of the history block.
 * @param signal Cancels the request.
 */
export const fetchPerpsPositioning = async (hours: PositioningHours, signal?: AbortSignal): Promise<PerpsPositioning> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(`${ENDPOINTS.PERPS_POSITIONING}?hours=${hours}`, undefined, { signal });
    return parsePositioning(response.data);
  }, "fetching the perpetual positioning");
};

/**
 * What the cohort held on one coin, hour by hour over 24 h, 7 d or 30 d, with its gaps and what the hourly table
 * covers. An hour with fewer than three wallets on the coin is not stored. Asked for one coin and one window at a
 * time, only when a visitor opens that coin's history. A market the list does not know answers 404.
 * @param market The market id as the list spells it (`BTC`).
 * @param hours The window in hours.
 * @param signal Cancels the request.
 */
export const fetchPerpsPositioningCoin = async (market: string, hours: PositioningHours, signal?: AbortSignal): Promise<PerpsPositioningCoin> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_POSITIONING_COIN}?market=${encodeURIComponent(market)}&hours=${hours}`, undefined, { signal });
      return parsePositioningCoin(response.data);
    } catch (error) {
      // The backend answers 404 for a market that is not in its list: that is an answer ("not in the list"), not a failure to retry.
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      return parsePositioningCoin({ updatedAt: Date.now(), market, hours, series: { status: "unavailable", readAt: null, source: [], reasons: [UNKNOWN_MARKET_REASON], data: null } });
    }
  }, "fetching the perpetual positioning history of a coin");
};

/**
 * The first 100 addresses of a ranking of all the traders over 7 d, 30 d or all time, by volume or by result, with
 * each address marked when it is in the cohort. The ranking is computed only while someone watches the tab: the
 * first request of a ranking answers 503 (`Retry-After: 5`), and the error then carries `RANKING_NOT_READY`. The
 * transport does not retry it: the panel's own loop asks again every 5 s and says so meanwhile, where a transport
 * retry would hold a skeleton for about 7 s first.
 * @param params The window and what the ranking is by.
 * @param signal Cancels the request.
 */
export const fetchPerpsPositioningLeaderboard = async ({ window, by }: { window: LeaderboardWindow; by: LeaderboardBy }, signal?: AbortSignal): Promise<PerpsPositioningLeaderboard> => {
  try {
    return await withErrorHandling(async () => {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_POSITIONING_LEADERBOARD}?window=${window}&by=${by}`, undefined, { signal, retryOnError: false });
      return parsePositioningLeaderboard(response.data);
    }, "fetching the traders ranking");
  } catch (error) {
    throw hasNoCopyYet(error as StandardError, "PERPS_POSITIONING_LEADERBOARD_UNAVAILABLE") ? { ...(error as StandardError), message: RANKING_NOT_READY } : error;
  }
};

/** The first 50 traders by volume on every HIP-3 DEX, over a rolling window the provider does not publish. Computed while watched: a first request answers 503 like the other ranking. */
export const fetchPerpsPositioningHip3Leaderboard = async (signal?: AbortSignal): Promise<PerpsPositioningHip3Leaderboard> => {
  try {
    return await withErrorHandling(async () => {
      const response = await get<Envelope>(ENDPOINTS.PERPS_POSITIONING_HIP3_LEADERBOARD, undefined, { signal, retryOnError: false });
      return parsePositioningHip3Leaderboard(response.data);
    }, "fetching the HIP-3 traders ranking");
  } catch (error) {
    throw hasNoCopyYet(error as StandardError, "PERPS_POSITIONING_HIP3_LEADERBOARD_UNAVAILABLE") ? { ...(error as StandardError), message: RANKING_NOT_READY } : error;
  }
};

/**
 * The Order flow tab: the TWAP orders of the last 24 hours by status and market, the running orders with what is left
 * of them, the large trades held for a window (`1h` or `24h`), the closed trades summary and, when the back has it
 * on, the daily realized result, one block each. The large trades are held by the back from the moment it started:
 * the `fills` block says since when (`coverage`), and a running order's executed amount says whether it is an
 * estimate (`basis`). The backend answers from what it holds in memory and in Redis: asking never starts an upstream
 * read. ETag and `no-cache`, as the overview; the answer is rebuilt at most every 5 s. When every block is
 * unavailable (a first start) it answers 503.
 * @param window The window of the large trades.
 * @param signal Cancels the request.
 */
export const fetchPerpsOrderFlow = async (window: OrderFlowWindow, signal?: AbortSignal): Promise<PerpsOrderFlow> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(`${ENDPOINTS.PERPS_ORDER_FLOW}?window=${window}`, undefined, { signal });
    return parseOrderFlow(response.data);
  }, "fetching the perpetual order flow");
};

/**
 * The Liquidity tab: how deep and how cheap to trade the markets are. Three blocks: `rows` (the markets that have a
 * book read, with their mid, spread and depth within 10, 50 and 100 basis points on each side, as a range where the
 * book was aggregated), `groups` (the sums and the median spread of the scope and of each DEX) and `cost` (the cost
 * of a market order of $10K, $100K and $1M, read only for a few markets: the others say why not). `scope=top` is the
 * 48 largest markets, read every 5 minutes; `scope=all` every market, the others read once an hour. A market with no
 * read yet is not in `rows`: `cost` still lists it. `sort` ranks the rows (`rank`, 1 = deepest, tightest or cheapest).
 * The backend answers from copies it keeps: asking never starts a book read. ETag and `no-cache`, as the overview.
 * @param scope The markets the answer covers.
 * @param sort The figure the rows are ranked by.
 * @param signal Cancels the request.
 */
export const fetchPerpsLiquidity = async (scope: LiquidityScope, sort: LiquiditySort, signal?: AbortSignal): Promise<PerpsLiquidity> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(`${ENDPOINTS.PERPS_LIQUIDITY}?scope=${scope}&sort=${sort}`, undefined, { signal });
    return parseLiquidity(response.data);
  }, "fetching the perpetual liquidity");
};

/**
 * One market's hourly spread, depth on each side and order cost over 24 hours, 7 days or 30 days, with its gaps and
 * what the hourly table covers. A market the list does not know answers 404.
 * @param market A market id as the list spells it (`BTC`, `xyz:SP500`).
 * @param hours The window in hours.
 * @param signal Cancels the request.
 */
export const fetchPerpsLiquidityHistory = async (market: string, hours: LiquidityHistoryHours, signal?: AbortSignal): Promise<PerpsLiquidityHistory> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_LIQUIDITY_HISTORY}?market=${encodeURIComponent(market)}&hours=${hours}`, undefined, { signal });
      return parseLiquidityHistory(response.data);
    } catch (error) {
      // The backend answers 404 for a market that is not in its list: that is an answer ("not in the list"), not a failure to retry.
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      return parseLiquidityHistory({ updatedAt: Date.now(), market, hours, series: { status: "unavailable", readAt: null, source: [], reasons: [UNKNOWN_MARKET_REASON], data: null } });
    }
  }, "fetching the perpetual liquidity history");
};

/** True for the backend's 404 that says the market is not in its list (code `PERPS_MARKET_UNKNOWN`), and for nothing else: a missing route is a failure to retry, not an unknown market. */
function isUnknownMarket(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404 && (error.response.data as { code?: unknown } | undefined)?.code === UNKNOWN_MARKET_REASON;
}

/** A block the backend could not give for a market it does not know. */
const unknownBlock = { status: "unavailable", readAt: null, source: [], reasons: [UNKNOWN_MARKET_REASON], data: null } as const;

/**
 * The live figures of one market, in blocks: its row and where it stands among the markets of its DEX, its large
 * trades over `1h` or `24h`, its TWAPs, its closed trades (switched off for the public until the paid read is
 * approved) and the journal of its changes. The backend answers from copies it keeps: asking never starts an
 * upstream read. A market it does not know answers 404, which is an answer here: every block comes back `unavailable`
 * with `PERPS_MARKET_UNKNOWN`.
 * @param market The market id as the list spells it (`BTC`, `xyz:SP500`), in any case.
 * @param window The window of the large trades.
 * @param signal Cancels the request.
 */
export const fetchPerpsMarket = async (market: string, window: MarketWindow, signal?: AbortSignal): Promise<PerpsMarket> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_MARKET}/${encodeURIComponent(market)}?window=${window}`, undefined, { signal });
      return parseMarket(response.data);
    } catch (error) {
      if (!isUnknownMarket(error)) throw error;
      return parseMarket({ updatedAt: Date.now(), market, window, row: unknownBlock, trades: unknownBlock, twaps: unknownBlock, closed: unknownBlock, events: unknownBlock });
    }
  }, "fetching the perpetual market");
};

/**
 * One market's mark price by the hour over 24 hours, 7 days or 30 days, with its gaps and what the hourly table
 * covers. It is our own sample of the mark at the end of each hour, not a candle. Asked for one market and one
 * window at a time, only while the price panel is on screen.
 * @param market The market id as the list spells it.
 * @param hours The window in hours.
 * @param signal Cancels the request.
 */
export const fetchPerpsPriceHistory = async (market: string, hours: PriceHistoryHours, signal?: AbortSignal): Promise<PerpsPriceHistory> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_PRICE_HISTORY}?market=${encodeURIComponent(market)}&hours=${hours}`, undefined, { signal });
      return parsePriceHistory(response.data);
    } catch (error) {
      if (!isUnknownMarket(error)) throw error;
      return parsePriceHistory({ updatedAt: Date.now(), market, hours, series: unknownBlock });
    }
  }, "fetching the perpetual price history");
};

/**
 * One market's liquidations over 24 hours, 7 days or 30 days: the totals, the two sides, the largest events and the
 * timeline, the blocks of the Liquidations tab that apply to one market.
 * @param market The market id as the list spells it.
 * @param window The window.
 * @param signal Cancels the request.
 */
export const fetchPerpsMarketLiquidations = async (market: string, window: MarketLiquidationsWindow, signal?: AbortSignal): Promise<PerpsMarketLiquidations> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_LIQUIDATIONS_MARKET}?market=${encodeURIComponent(market)}&window=${window}`, undefined, { signal });
      return parseMarketLiquidations(response.data);
    } catch (error) {
      if (!isUnknownMarket(error)) throw error;
      return parseMarketLiquidations({ updatedAt: Date.now(), market, window, totals: unknownBlock, sides: unknownBlock, top: unknownBlock, chart: unknownBlock });
    }
  }, "fetching the perpetual market liquidations");
};

/**
 * One market's spread, depth within 10, 50 and 100 basis points and order cost now: its own row of the liquidity
 * list (1.4 KB, not the whole list), the same figures and the same rank.
 * @param market The market id as the list spells it.
 * @param signal Cancels the request.
 */
export const fetchPerpsLiquidityMarket = async (market: string, signal?: AbortSignal): Promise<PerpsLiquidityMarket> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_LIQUIDITY_MARKET}?market=${encodeURIComponent(market)}&sort=depth50`, undefined, { signal });
      return parseLiquidityMarket(response.data);
    } catch (error) {
      if (!isUnknownMarket(error)) throw error;
      return parseLiquidityMarket({ updatedAt: Date.now(), seq: null, market, sort: "depth50", row: unknownBlock, cost: unknownBlock });
    }
  }, "fetching the perpetual market liquidity");
};

/**
 * What the Positioning cohort holds on one native coin now: long and short dollars, wallets, and the coin's place
 * among the coins the cohort holds. A HIP-3 market answers `unavailable` (`POSITIONING_COIN_NOT_COVERED`).
 * @param market The market id as the list spells it.
 * @param signal Cancels the request.
 */
export const fetchPerpsPositioningMarket = async (market: string, signal?: AbortSignal): Promise<PerpsPositioningMarket> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.PERPS_POSITIONING_MARKET}?market=${encodeURIComponent(market)}`, undefined, { signal });
      return parsePositioningMarket(response.data);
    } catch (error) {
      if (!isUnknownMarket(error)) throw error;
      return parsePositioningMarket({ updatedAt: null, market, now: unknownBlock });
    }
  }, "fetching the perpetual market positioning");
};
