import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { failureOf, withErrorHandling } from "@/services/api/error-handler";
import type { SpotLaunches } from "./launches-types";
import type { SpotMarkets } from "./markets-types";
import type { SpotOrderFlow } from "./order-flow-types";
import { parseSpotCandles, parseSpotLaunches, parseSpotMarkets, parseSpotOrderFlow, parseSpotOverview, parseSpotToken, parseSpotTokens } from "./parse";
import { SPOT_TOKEN_CODE, type SpotCandleInterval, type SpotCandlesRead, type SpotTokenRead } from "./token-types";
import type { SpotTokensAnswer } from "./tokens-types";
import type { SpotOverview } from "./types";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/**
 * The figures of the Spot Overview, one block per panel. The backend answers from the copies its loops keep: asking never
 * starts an upstream read. The route sends an ETag with `Cache-Control: no-cache`, so the browser revalidates each poll by
 * itself and a 304 hands back the copy it holds. A refusal (no copy yet, or the section off) is thrown like any failure,
 * with no transport retry: the page shows one status line with a Retry, and the poll asks again by itself.
 * @param signal Cancels the request.
 */
export const fetchSpotOverview = async (signal?: AbortSignal): Promise<SpotOverview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.SPOT_OVERVIEW, undefined, { signal, retryOnError: false });
    return parseSpotOverview(response.data);
  }, "fetching the spot overview");
};

/**
 * The figures of the Spot Markets tab, one block per panel, every pair in one answer. Read like the Overview: copies on the
 * backend, an ETag, no transport retry.
 * @param signal Cancels the request.
 */
export const fetchSpotMarkets = async (signal?: AbortSignal): Promise<SpotMarkets> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.SPOT_MARKETS, undefined, { signal, retryOnError: false });
    return parseSpotMarkets(response.data);
  }, "fetching the spot markets");
};

/**
 * The figures of the Spot Tokens tab, one block per panel, every token in one answer. Read like the Overview: copies on
 * the backend, an ETag, no transport retry.
 * @param signal Cancels the request.
 */
export const fetchSpotTokens = async (signal?: AbortSignal): Promise<SpotTokensAnswer> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.SPOT_TOKENS, undefined, { signal, retryOnError: false });
    return parseSpotTokens(response.data);
  }, "fetching the spot tokens");
};

/**
 * The Launches tab: the slot of the deploy auction, the past slots and sales, what became of the listed tokens and the
 * latest refused purchases, from the copies the backend keeps. Read like the other tabs (ETag, no transport retry).
 * @param signal Cancels the request.
 */
export const fetchSpotLaunches = async (signal?: AbortSignal): Promise<SpotLaunches> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.SPOT_LAUNCHES, undefined, { signal, retryOnError: false });
    return parseSpotLaunches(response.data);
  }, "fetching the spot launches");
};

/**
 * The Order flow tab: the running spot TWAP orders, what became of those of the day, the large trades and the latest
 * trades of the busiest pairs, from the copies the backend keeps. Read like the other tabs (ETag, no transport retry).
 * @param signal Cancels the request.
 */
export const fetchSpotOrderFlow = async (signal?: AbortSignal): Promise<SpotOrderFlow> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.SPOT_ORDER_FLOW, undefined, { signal, retryOnError: false });
    return parseSpotOrderFlow(response.data);
  }, "fetching the spot order flow");
};

/**
 * The page of one token, by its index: who it is, its pairs with their books and latest trades, the pairs it is the quote
 * of, its supply, its origin and its perpetual, from the copies the backend keeps. Read like the tabs (ETag, no transport
 * retry). A number with no listed token (404 `SPOT_TOKEN_UNKNOWN`) and a text that is no number (400) come back as
 * `{ known: false }`; any other failure is thrown.
 * @param index The token's index in Hyperliquid's list.
 * @param signal Cancels the request.
 */
export const fetchSpotToken = async (index: number, signal?: AbortSignal): Promise<SpotTokenRead> => {
  return withErrorHandling(async (): Promise<SpotTokenRead> => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.SPOT_TOKEN}/${index}`, undefined, { signal, retryOnError: false });
      return { known: true, page: parseSpotToken(response.data) };
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 404 && code === SPOT_TOKEN_CODE.unknown) return { known: false, why: "unknown" };
      if (status === 400) return { known: false, why: "bad" };
      throw error;
    }
  }, "fetching a spot token");
};

/**
 * The candles of one pair of a token: hours over 14 days or days over 90, in the quote token. The first ask of a pair
 * starts the read in the backend and answers `SPOT_CANDLES_NOT_READ`: the caller asks again. A pair the token no longer
 * has (404) comes back as `{ known: false }`.
 * @param index The token's index.
 * @param pair The coin of one of its pairs: `@107`, `PURR/USDC`.
 * @param interval `1h` or `1d`.
 * @param signal Cancels the request.
 */
export const fetchSpotCandles = async (index: number, pair: string, interval: SpotCandleInterval, signal?: AbortSignal): Promise<SpotCandlesRead> => {
  return withErrorHandling(async (): Promise<SpotCandlesRead> => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.SPOT_TOKEN}/${index}/candles`, { pair, interval }, { signal, retryOnError: false });
      return { known: true, answer: parseSpotCandles(response.data) };
    } catch (error) {
      if (failureOf(error).status === 404) return { known: false };
      throw error;
    }
  }, "fetching the candles of a spot pair");
};
