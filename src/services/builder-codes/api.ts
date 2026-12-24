import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseBuilderCodesTrends, parseBuilderCodesBuilder, parseBuilderCodesBuilders, parseBuilderCodesOverview } from "./parse";
import type { BuilderCodesTrends, BuilderCodesTrendsRange, BuilderCodesBuilder, BuilderCodesBuilders, BuilderCodesOverview, BuilderCodesSort, BuilderCodesWindow } from "./types";

interface Envelope {
  data: unknown;
}

/**
 * The figures of the Builder codes Overview, one block per panel. The backend reads its inputs together and keeps them a
 * minute; the route sends an ETag with `Cache-Control: no-cache`, so a poll inside the minute gets a 304. A 503
 * (`BUILDER_CODES_OVERVIEW_UNAVAILABLE`, nothing read yet; `BUILDER_CODES_DISABLED`, the section is off) is thrown like any
 * failure, with no transport retry: the hook polls again by itself.
 * @param signal Cancels the request.
 */
export const fetchBuilderCodesOverview = async (signal?: AbortSignal): Promise<BuilderCodesOverview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.BUILDER_CODES_OVERVIEW, undefined, { signal, retryOnError: false });
    return parseBuilderCodesOverview(response.data);
  }, "fetching the builder codes overview");
};

/**
 * The 100 largest builders of one window, sorted by the data source on `sort`. Each pair of window and sort is its own
 * read on the backend (kept a minute); a 503 (`BUILDER_CODES_BUILDERS_UNAVAILABLE`) is thrown like any failure.
 */
export const fetchBuilderCodesBuilders = async (window: BuilderCodesWindow, sort: BuilderCodesSort, signal?: AbortSignal): Promise<BuilderCodesBuilders> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.BUILDER_CODES_BUILDERS, { window, sort }, { signal, retryOnError: false });
    return parseBuilderCodesBuilders(response.data);
  }, "fetching the builder ranking");
};

/** One builder over one window: its totals, markets and largest users. A 503 (`BUILDER_CODES_BUILDER_UNAVAILABLE`) is thrown like any failure. */
export const fetchBuilderCodesBuilder = async (address: string, window: BuilderCodesWindow, signal?: AbortSignal): Promise<BuilderCodesBuilder> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(`${ENDPOINTS.BUILDER_CODES_BUILDERS}/${encodeURIComponent(address)}`, { window }, { signal, retryOnError: false });
    return parseBuilderCodesBuilder(response.data);
  }, "fetching the builder");
};

/**
 * The daily history of builder fees over one range. The backend reads its table at most once a minute per range; a 503
 * (`BUILDER_CODES_TRENDS_UNAVAILABLE`) is thrown like any failure, with no transport retry: the hook polls again by itself.
 */
export const fetchBuilderCodesTrends = async (range: BuilderCodesTrendsRange, signal?: AbortSignal): Promise<BuilderCodesTrends> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.BUILDER_CODES_TRENDS, { range }, { signal, retryOnError: false });
    return parseBuilderCodesTrends(response.data);
  }, "fetching the builder trends");
};
