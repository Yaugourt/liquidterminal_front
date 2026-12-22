import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import type { Hip4Deployers } from "./deployers-types";
import { parseHip4Deployers, parseHip4Overview } from "./parse";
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
