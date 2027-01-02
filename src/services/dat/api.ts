import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { datOverviewSchema, type DatOverview } from "./types";

/** The message of a page that is switched off on the service (503 `DAT_DISABLED`). */
const SWITCHED_OFF = "DAT_SWITCHED_OFF";
export const isSwitchedOff = (error: Error | null): boolean => error?.message === SWITCHED_OFF;

/** The DAT page, checked against the contract. */
export const fetchDatOverview = (signal?: AbortSignal): Promise<DatOverview> =>
  withErrorHandling(async () => {
    try {
      const response = await get<{ data: unknown }>(ENDPOINTS.DAT_OVERVIEW, undefined, { signal, retryOnError: false });
      return datOverviewSchema.parse(response.data);
    } catch (error) {
      const { response } = error as { response?: { status?: number; data?: { code?: string } } };
      throw response?.status === 503 && response.data?.code === "DAT_DISABLED" ? new Error(SWITCHED_OFF) : error;
    }
  }, "fetching the DAT page");
