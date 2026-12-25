import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseSpotOverview } from "./parse";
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
