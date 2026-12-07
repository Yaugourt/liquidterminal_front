import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseOverview } from "./parse";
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
