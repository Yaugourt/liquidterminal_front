import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parsePriorityFeesOverview } from "./parse";
import type { PriorityFeesOverview } from "./types";

interface Envelope {
  data: unknown;
}

/** `GET /priority-fees/overview`: the blocks of the Priority fees Overview, each checked against the contract. */
export const fetchPriorityFeesOverview = async (signal?: AbortSignal): Promise<PriorityFeesOverview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.PRIORITY_FEES_OVERVIEW, undefined, { signal, retryOnError: false });
    return parsePriorityFeesOverview(response.data);
  }, "fetching the priority fees overview");
};
