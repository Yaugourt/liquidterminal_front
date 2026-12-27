import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import type { SpotMarkets } from "./markets-types";
import { parseSpotMarkets, parseSpotOverview, parseSpotTokens } from "./parse";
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
