import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import type { StandardError } from "@/services/api/types";
import type { Hip3Dexs } from "./dexs-types";
import { parseHip3Dexs, parseHip3History, parseHip3Overview } from "./parse";
import type { Hip3History, Hip3HistoryRange, Hip3Overview } from "./types";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/** Reasons the history block carries when the backend answers 503 instead of a block. */
export const HIP3_HISTORY_WARMING = "HIP3_HISTORY_WARMING";
export const HIP3_HISTORY_OFF = "HIP3_HISTORY_OFF";

/**
 * The figures of the HIP-3 Overview, one block per panel (glance, byDex, history, oracleGap, auction, halted,
 * registrations). The backend answers from copies it keeps: asking never starts an upstream read. The route sends an
 * ETag with `Cache-Control: no-cache`, so the browser revalidates each poll by itself and a 304 hands back the copy it
 * holds (setting the header by hand would need it in the backend's CORS lists).
 * @param signal Cancels the request.
 */
export const fetchHip3Overview = async (signal?: AbortSignal): Promise<Hip3Overview> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.HIP3_OVERVIEW, undefined, { signal });
    return parseHip3Overview(response.data);
  }, "fetching the HIP-3 overview");
};

/** The reason a 503 of `/hip3/history` carries (its `code`), or null for any other failure. The shared HTTP layer hands errors over as `StandardError`. */
function historyUnavailableReason(error: unknown): string | null {
  const failure = error as Partial<StandardError> | null;
  if (failure?.response?.status !== 503) return null;
  const code = (failure.response.data as { code?: unknown } | undefined)?.code;
  if (code === "HIP3_HISTORY_WARMING") return HIP3_HISTORY_WARMING;
  if (code === "HIP3_HISTORY_DISABLED") return HIP3_HISTORY_OFF;
  return null;
}

/**
 * The daily volume and open interest of every DEX over a window, from the backend's own daily table. A 503 that says
 * the table is warming or switched off is an answer ("not ready", "off"), not a failure to retry: it comes back as an
 * unavailable history block carrying the reason.
 * @param range The window: `7d`, `30d`, `90d` or `all`.
 * @param signal Cancels the request.
 */
export const fetchHip3History = async (range: Hip3HistoryRange, signal?: AbortSignal): Promise<Hip3History> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_HISTORY}?range=${range}`, undefined, { signal });
      return parseHip3History(response.data);
    } catch (error) {
      const reason = historyUnavailableReason(error);
      if (reason === null) throw error;
      return parseHip3History({ updatedAt: Date.now(), range, history: { status: "unavailable", readAt: null, source: [], reasons: [reason], data: null } });
    }
  }, "fetching the HIP-3 history");
};

/**
 * The DEXs tab: the ribbon, the registry of every DEX, the growth-mode split, the shared addresses and the deployers'
 * stake, one block each. Like the Overview, the backend answers from copies it keeps (asking never starts an upstream
 * read) and sends an ETag with `Cache-Control: no-cache`, so a poll that finds nothing new is a 304.
 * @param signal Cancels the request.
 */
export const fetchHip3Dexs = async (signal?: AbortSignal): Promise<Hip3Dexs> => {
  return withErrorHandling(async () => {
    const response = await get<Envelope>(ENDPOINTS.HIP3_DEXS, undefined, { signal });
    return parseHip3Dexs(response.data);
  }, "fetching the HIP-3 DEXs");
};
