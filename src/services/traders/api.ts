import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import type { ActivityQuery, TradersActivity } from "./activity-types";
import type { TradersDays } from "./days-types";
import type { TradersDistribution } from "./distribution-types";
import type { TradersExposure } from "./exposure-types";
import type { LeaderboardQuery, TradersLeaderboard } from "./leaderboard-types";
import { parseTradersActivity, parseTradersDays, parseTradersDistribution, parseTradersExposure, parseTradersLeaderboard, parseTradersOverview } from "./parse";
import type { TradersOverview } from "./types";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/**
 * The figures of the Traders Overview, one block per panel. The backend answers from its own short memos of each input,
 * with an ETag and `Cache-Control: no-cache`, so the browser revalidates each poll and a 304 hands back the copy it holds.
 * A 503 (`TRADERS_OVERVIEW_UNAVAILABLE`, nothing read yet, `Retry-After: 5`; `TRADERS_DISABLED`, the section is off) is
 * thrown like any failure, with no transport retry: the page shows one status line with a Retry and the poll asks again.
 * @param signal Cancels the request.
 */
export const fetchTradersOverview = async (signal?: AbortSignal): Promise<TradersOverview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.TRADERS_OVERVIEW, undefined, { signal, retryOnError: false });
    return parseTradersOverview(response.data);
  }, "fetching the Traders overview");
};

/**
 * One choice of the Traders Leaderboard (source, window, order, rows, address fragment, no-volume switch). The query is
 * sent only with the values that differ from the API's defaults, so the default page has one cache key.
 * @param query The choice of the page.
 * @param signal Cancels the request.
 */
export const fetchTradersLeaderboard = async (query: LeaderboardQuery, signal?: AbortSignal): Promise<TradersLeaderboard> => {
  return withErrorHandling(async () => {
    const params: Record<string, string> = {};
    if (query.source !== "listed") params.source = query.source;
    if (query.window !== "week") params.window = query.window;
    if (query.sort !== "gains") params.sort = query.sort;
    if (query.limit !== 25) params.limit = String(query.limit);
    if (query.q !== "") params.q = query.q;
    if (query.noVolume) params.noVolume = "true";
    const response = await get<Envelope>(ENDPOINTS.TRADERS_LEADERBOARD, params, { signal, retryOnError: false });
    return parseTradersLeaderboard(response.data);
  }, "fetching the Traders leaderboard");
};

/**
 * One choice of the Traders Activity: the window of the hourly series and of the most active addresses.
 * @param query The choice of the page.
 * @param signal Cancels the request.
 */
export const fetchTradersActivity = async (query: ActivityQuery, signal?: AbortSignal): Promise<TradersActivity> => {
  return withErrorHandling(async () => {
    const params: Record<string, string> = {};
    if (query.series !== "30d") params.series = query.series;
    if (query.hours !== 24) params.hours = String(query.hours);
    const response = await get<Envelope>(ENDPOINTS.TRADERS_ACTIVITY, params, { signal, retryOnError: false });
    return parseTradersActivity(response.data);
  }, "fetching the Traders activity");
};

/**
 * The Traders Distribution: the listed accounts by size and how concentrated they are, the four windows at once.
 * @param signal Cancels the request.
 */
export const fetchTradersDistribution = async (signal?: AbortSignal): Promise<TradersDistribution> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.TRADERS_DISTRIBUTION, undefined, { signal, retryOnError: false });
    return parseTradersDistribution(response.data);
  }, "fetching the Traders distribution");
};

/**
 * The Traders Exposure: the open positions of the positioning cohort's wallets, in blocks.
 * @param signal Cancels the request.
 */
export const fetchTradersExposure = async (signal?: AbortSignal): Promise<TradersExposure> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.TRADERS_EXPOSURE, undefined, { signal, retryOnError: false });
    return parseTradersExposure(response.data);
  }, "fetching the Traders exposure");
};

/**
 * The Traders section by closed UTC day: active addresses, fees, liquidated wallets, BTC closes.
 * @param signal Cancels the request.
 */
export const fetchTradersDays = async (signal?: AbortSignal): Promise<TradersDays> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.TRADERS_DAYS, undefined, { signal, retryOnError: false });
    return parseTradersDays(response.data);
  }, "fetching the Traders days");
};
