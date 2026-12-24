import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parsePmAccountsPage, parsePmHistory, parsePmOverview } from "./parse";
import type { PmAccountsPage, PmHistory, PmOverview, PmView } from "./types";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/**
 * The figures of the Portfolio margin page, one block per panel (glance, reserves, accounts). The route sends an ETag with
 * `Cache-Control: no-cache`, so the browser revalidates each poll by itself. A 503 (`PM_OVERVIEW_UNAVAILABLE`, nothing can
 * be read yet) is thrown like any failure, with no transport retry: the page shows one status line with a Retry, and the
 * poll asks again by itself.
 */
export const fetchPmOverview = async (signal?: AbortSignal): Promise<PmOverview> =>
  withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PM_OVERVIEW, undefined, { signal, retryOnError: false });
    return parsePmOverview(response.data);
  }, "fetching the Portfolio margin overview");

/** One page (from 1) of a view of the accounts found, 20 rows. */
export const fetchPmAccountsPage = async (view: PmView, page: number, signal?: AbortSignal): Promise<PmAccountsPage> =>
  withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PM_ACCOUNTS, { view, page }, { signal, retryOnError: false });
    return parsePmAccountsPage(response.data);
  }, "fetching the Portfolio margin accounts");

/** The 4 hour samples of one reserve since the relay began keeping them. */
export const fetchPmHistory = async (token: number, signal?: AbortSignal): Promise<PmHistory> =>
  withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PM_HISTORY, { token }, { signal, retryOnError: false });
    return parsePmHistory(response.data);
  }, "fetching the Portfolio margin history");
