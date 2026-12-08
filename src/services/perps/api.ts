import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import type { StandardError } from "@/services/api/types";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseFunding, parseLiquidations, parseOverview } from "./parse";
import type { PerpsFunding } from "./funding-types";
import type { PerpsLiquidations, PerpsLiquidationsParams } from "./liquidations-types";
import { marketsResponseSchema, perpsSeriesSchema, type MarketsResponse, type PerpsMarketsParams, type PerpsOverview, type PerpsSeries } from "./types";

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

/** True for the backend's answer before the first copy of a period exists. */
function hasNoCopyYet(error: StandardError): boolean {
  const body = error.response?.data as { code?: unknown } | undefined;
  return error.response?.status === 503 && body?.code === "PERPS_LIQUIDATIONS_UNAVAILABLE";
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
    throw hasNoCopyYet(error as StandardError) ? { ...(error as StandardError), message: LIQUIDATIONS_NOT_READY } : error;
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
