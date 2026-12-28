import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import type { StandardError } from "@/services/api/types";
import type { Hip4Activity, Hip4ActivityHistory } from "./activity-types";
import type { Hip4DeployerRead } from "./deployer-types";
import type { Hip4Deployers } from "./deployers-types";
import { HIP4_MARKET_SORT_DIR, HIP4_MARKETS_DEFAULT_QUERY, type Hip4MarketsQuery, type Hip4MarketsRead } from "./markets-types";
import { HIP4_FILLS_MAX, type Hip4Fills } from "./fills-types";
import { parseHip4Activity, parseHip4ActivityHistory, parseHip4Candles, parseHip4Deployer, parseHip4Deployers, parseHip4Fills, parseHip4Market, parseHip4Markets, parseHip4Overview, parseHip4Settled } from "./parse";
import { HIP4_MARKET_REASON, type Hip4CandlesRead, type Hip4MarketRead, type Hip4MarketRef } from "./market-types";
import { HIP4_SETTLED_DEFAULT_QUERY, type Hip4SettledQuery, type Hip4SettledRead } from "./settled-types";
import type { Hip4Overview } from "./types";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/**
 * The figures of the HIP-4 Overview, one block per panel (glance, mostTraded, byCategory, byDeployer, closingSoon). The
 * backend answers from the copies a loop keeps: asking never starts an upstream read. The route sends an ETag with
 * `Cache-Control: no-cache`, so the browser revalidates each poll by itself and a 304 hands back the copy it holds
 * (setting the header by hand would need it in the backend's CORS lists). A 503 (`HIP4_OVERVIEW_UNAVAILABLE`, no copy yet,
 * `Retry-After: 5`; `HIP4_DISABLED`, the section is off) is thrown like any failure, with no transport retry (the hook polls again by itself): the page shows one status line with
 * a Retry, and the poll asks again by itself.
 * @param signal Cancels the request.
 */
export const fetchHip4Overview = async (signal?: AbortSignal): Promise<Hip4Overview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.HIP4_OVERVIEW, undefined, { signal, retryOnError: false });
    return parseHip4Overview(response.data);
  }, "fetching the HIP-4 overview");
};

/**
 * The figures of the HIP-4 Deployers tab, one block per panel (glance, table, shares, delegations, fees). Read like the
 * Overview: from the copies the backend's loop keeps, revalidated by the browser with the ETag, with no transport retry
 * (503 `HIP4_DEPLOYERS_UNAVAILABLE` or `HIP4_DISABLED` is one status line with a Retry, and the poll asks again).
 * @param signal Cancels the request.
 */
export const fetchHip4Deployers = async (signal?: AbortSignal): Promise<Hip4Deployers> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.HIP4_DEPLOYERS, undefined, { signal, retryOnError: false });
    return parseHip4Deployers(response.data);
  }, "fetching the HIP-4 deployers");
};

/** The status and the code of a refused call, to tell an unknown name from a failure. */
function failureOf(error: unknown): { status: number | null; code: string | null } {
  const failure = error as Partial<StandardError> | null;
  const status = failure?.response?.status;
  const code = (failure?.response?.data as { code?: unknown } | undefined)?.code;
  return { status: typeof status === "number" ? status : null, code: typeof code === "string" ? code : null };
}

/**
 * The page of one deployer (head, markets, delegations, fees), read like the tab: from the copies the backend's loop
 * keeps, revalidated by the browser with the ETag, with no transport retry. The name is matched in any case. A name the
 * registry does not list (404 `HIP4_DEPLOYER_UNKNOWN`) and a text that cannot be a name (400) come back as
 * `{ known: false }`; any other failure (503 `HIP4_DEPLOYER_UNAVAILABLE` or `HIP4_DISABLED` included) is thrown.
 * @param venue The deployer's name, as the address says it.
 * @param signal Cancels the request.
 */
export const fetchHip4Deployer = async (venue: string, signal?: AbortSignal): Promise<Hip4DeployerRead> => {
  return withErrorHandling(async (): Promise<Hip4DeployerRead> => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP4_DEPLOYERS}/${encodeURIComponent(venue)}`, undefined, { signal, retryOnError: false });
      return { known: true, page: parseHip4Deployer(response.data) };
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 404 && code === "HIP4_DEPLOYER_UNKNOWN") return { known: false, why: "unknown" };
      if (status === 400) return { known: false, why: "not-a-name" };
      throw error;
    }
  }, "fetching a HIP-4 deployer");
};

/**
 * The figures of the HIP-4 Activity tab that move by the minute (glance, where, mostTraded, sizes), read like the other
 * tabs: from the copies the backend keeps, revalidated by the browser with the ETag, with no transport retry.
 * @param signal Cancels the request.
 */
export const fetchHip4Activity = async (signal?: AbortSignal): Promise<Hip4Activity> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.HIP4_ACTIVITY, undefined, { signal, retryOnError: false });
    return parseHip4Activity(response.data);
  }, "fetching the HIP-4 activity");
};

/**
 * The days and the hours of the day of the Activity tab (days, hours). They move once an hour at most, so the page asks
 * for them apart and rarely.
 * @param signal Cancels the request.
 */
export const fetchHip4ActivityHistory = async (signal?: AbortSignal): Promise<Hip4ActivityHistory> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.HIP4_ACTIVITY_HISTORY, undefined, { signal, retryOnError: false });
    return parseHip4ActivityHistory(response.data);
  }, "fetching the HIP-4 activity history");
};

/**
 * The newest trade lines of the live fills, from the memory of the backend's stream consumer: the splits, merges and
 * negations are left out by the route's default.
 * @param min Keeps the lines of at least this amount, USDC; 0 keeps all.
 * @param signal Cancels the request.
 */
export const fetchHip4Fills = async (min: number, signal?: AbortSignal, market: Hip4MarketRef | null = null): Promise<Hip4Fills> => {
  return withErrorHandling(async () => {
    const params = { limit: HIP4_FILLS_MAX, ...(min > 0 ? { min } : {}), ...(market ? { market: `${market.kind}:${market.id}` } : {}) };
    const response = await get<Envelope>(ENDPOINTS.HIP4_FILLS, params, { signal, retryOnError: false });
    return parseHip4Fills(response.data);
  }, "fetching the HIP-4 fills");
};

/** The parameters of a query: what differs from the route's defaults, so the plain page asks the plain address. */
function settledParams(query: Hip4SettledQuery): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(query) as Array<[keyof Hip4SettledQuery, string | number | null]>) {
    if (value !== null && value !== HIP4_SETTLED_DEFAULT_QUERY[name]) params[name] = value;
  }
  return params;
}

/**
 * The Settled tab (glance, days, awaiting, breakdown, table): one request, its filters, sort and page applying to the
 * table alone. Read like the other tabs: from the copies the backend keeps, revalidated by the browser with the ETag,
 * with no transport retry. A deployer the back no longer knows (404 `HIP4_DEPLOYER_UNKNOWN`) comes back as
 * `{ known: false }`; any other failure (503 `HIP4_SETTLED_UNAVAILABLE` or `HIP4_DISABLED` included) is thrown.
 * @param signal Cancels the request.
 */
export const fetchHip4Settled = async (query: Hip4SettledQuery, signal?: AbortSignal): Promise<Hip4SettledRead> => {
  return withErrorHandling(async (): Promise<Hip4SettledRead> => {
    try {
      const response = await get<Envelope>(ENDPOINTS.HIP4_SETTLED, settledParams(query), { signal, retryOnError: false });
      return { known: true, answer: parseHip4Settled(response.data) };
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 404 && code === "HIP4_DEPLOYER_UNKNOWN") return { known: false };
      throw error;
    }
  }, "fetching the HIP-4 settled markets");
};

/** The parameters of a query: what differs from the route's defaults, the direction judged against the sort's own. */
function marketsParams(query: Hip4MarketsQuery): Record<string, string | number> {
  const { dir, ...rest } = query;
  const params: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(rest) as Array<[keyof typeof rest, string | number | null]>) {
    if (value !== null && value !== HIP4_MARKETS_DEFAULT_QUERY[name]) params[name] = value;
  }
  if (dir !== HIP4_MARKET_SORT_DIR[query.sort]) params.dir = dir;
  return params;
}

/**
 * The Markets tab (glance, schedule, awaiting, table): one request, its filters, search, sort and page applying to the
 * table alone. Read like the other tabs: from the copies the backend keeps, revalidated by the browser with the ETag,
 * with no transport retry. A deployer the back no longer knows (404 `HIP4_DEPLOYER_UNKNOWN`) comes back as
 * `{ known: false }`; any other failure (503 `HIP4_MARKETS_UNAVAILABLE` or `HIP4_DISABLED` included) is thrown.
 * @param signal Cancels the request.
 */
export const fetchHip4Markets = async (query: Hip4MarketsQuery, signal?: AbortSignal): Promise<Hip4MarketsRead> => {
  return withErrorHandling(async (): Promise<Hip4MarketsRead> => {
    try {
      const response = await get<Envelope>(ENDPOINTS.HIP4_MARKETS, marketsParams(query), { signal, retryOnError: false });
      return { known: true, answer: parseHip4Markets(response.data) };
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 404 && code === "HIP4_DEPLOYER_UNKNOWN") return { known: false };
      throw error;
    }
  }, "fetching the HIP-4 markets");
};

/** The address of one market under the route: `/hip4/market/question/816`. */
const marketPath = ({ kind, id }: Hip4MarketRef): string => `${ENDPOINTS.HIP4_MARKET}/${kind}/${id}`;

/**
 * The page of one market (head, outcomes, rules, result), read like the tabs: from the copies the backend keeps,
 * revalidated by the browser with the ETag, with no transport retry. A number no market has (404) and a text that cannot
 * be one (400) come back as `{ known: false }`; any other failure (503 included) is thrown.
 * @param market The pair of the address.
 * @param signal Cancels the request.
 */
export const fetchHip4Market = async (market: Hip4MarketRef, signal?: AbortSignal): Promise<Hip4MarketRead> => {
  return withErrorHandling(async (): Promise<Hip4MarketRead> => {
    try {
      const response = await get<Envelope>(marketPath(market), undefined, { signal, retryOnError: false });
      return { known: true, page: parseHip4Market(response.data) };
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 404 && (code === HIP4_MARKET_REASON.marketUnknown || code === HIP4_MARKET_REASON.outcomeUnknown)) return { known: false, why: "unknown" };
      if (status === 400) return { known: false, why: "not-an-id" };
      throw error;
    }
  }, "fetching a HIP-4 market");
};

/**
 * The hourly trade prices of one outcome of a market, over 14 days. The first ask of an outcome starts the read in the
 * backend and answers `HIP4_CANDLES_NOT_READ`: the caller asks again. An outcome the market does not list (404) comes
 * back as `{ known: false }`.
 * @param market The market the outcome belongs to.
 * @param outcomeId The outcome.
 * @param signal Cancels the request.
 */
export const fetchHip4MarketCandles = async (market: Hip4MarketRef, outcomeId: number, signal?: AbortSignal): Promise<Hip4CandlesRead> => {
  return withErrorHandling(async (): Promise<Hip4CandlesRead> => {
    try {
      const response = await get<Envelope>(`${marketPath(market)}/candles`, { outcome: outcomeId }, { signal, retryOnError: false });
      return { known: true, answer: parseHip4Candles(response.data) };
    } catch (error) {
      if (failureOf(error).status === 404) return { known: false };
      throw error;
    }
  }, "fetching the trade prices of a HIP-4 market");
};
