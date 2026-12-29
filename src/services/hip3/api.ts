import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import type { StandardError } from "@/services/api/types";
import type { Hip3AuctionHistorySize, Hip3AuctionWindow, Hip3Auctions } from "./auctions-types";
import { HIP3_AUCTIONS_UNAVAILABLE, HIP3_DISABLED } from "./auctions-types";
import type { Hip3Dexs } from "./dexs-types";
import type {
  Hip3DexEvents,
  Hip3DexHistory,
  Hip3DexRead,
  Hip3DexRegistrations,
  Hip3DexTraders,
  Hip3RegistrationStatusFilter,
} from "./dex-types";
import type { Hip3Share } from "./share-types";
import { parseHip3Auctions, parseHip3Dex, parseHip3DexEvents, parseHip3DexHistory, parseHip3DexRegistrations, parseHip3DexTraders, parseHip3Dexs, parseHip3History, parseHip3Overview, parseHip3Share, unavailableBlock } from "./parse";
import type { Hip3History, Hip3HistoryRange, Hip3Overview } from "./types";

/** The standard envelope of the backend: `{ success: true, data }`. */
interface Envelope {
  data: unknown;
}

/** Reasons the history block carries when the backend answers 503 instead of a block. */
export const HIP3_HISTORY_WARMING = "HIP3_HISTORY_WARMING";
export const HIP3_HISTORY_OFF = "HIP3_HISTORY_OFF";
/** Reasons the two blocks of `/hip3/share` carry when there is no answer: the table was not read, or the back has no such route. */
export const HIP3_SHARE_UNREAD = "HIP3_SHARE_UNAVAILABLE";
export const HIP3_SHARE_NOT_SERVED = "HIP3_SHARE_NOT_SERVED";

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

/** The status and `code` of a failed read, or nulls for a failure that carries none (the shared HTTP layer hands errors over as `StandardError`). */
function failureOf(error: unknown): { status: number | null; code: string | null } {
  const failure = error as Partial<StandardError> | null;
  const status = failure?.response?.status;
  const code = (failure?.response?.data as { code?: unknown } | undefined)?.code;
  return { status: typeof status === "number" ? status : null, code: typeof code === "string" ? code : null };
}

/** The path segment of a DEX code: the registry's codes are letters, digits, `_` and `-`, so encoding is a guard, not a change. */
const dexSegment = (dex: string) => encodeURIComponent(dex);

/**
 * The page of one DEX: identity, ribbon, caps, markets, oracle, settings and roles, one block each, from the same copies
 * as the DEXs tab (nothing is read upstream when asking). The code is matched against the registry in any case. A code
 * the registry does not list is a 404 `HIP3_DEX_UNKNOWN`: it comes back as `{ known: false }`, an answer, not a failure.
 * Any other failure (including 503 `HIP3_DEX_UNAVAILABLE`, the snapshot not built yet) is thrown for the page to retry.
 * @param dex The DEX code, any case.
 * @param signal Cancels the request.
 */
export const fetchHip3Dex = async (dex: string, signal?: AbortSignal): Promise<Hip3DexRead> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_DEXS}/${dexSegment(dex)}`, undefined, { signal });
      return { known: true, page: parseHip3Dex(response.data) } as const;
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 404 && code === "HIP3_DEX_UNKNOWN") return { known: false } as const;
      throw error;
    }
  }, "fetching the HIP-3 DEX");
};

/*
 * The four lazy reads of the DEX page (history, traders, events, registrations) pass `retryOnError: false`: a 503 there is
 * an answer with a code (warming, switched off, no copy) that the hooks and panels read, and the transport's own
 * three retries would multiply the reads of a service that said "ask again in 5 s".
 */

/**
 * The daily volume and open interest of one DEX over a window, a slice of the section's view. A 503 that says the table
 * is warming, switched off or not built is an answer ("not ready", "off"), not a failure: it comes back as an
 * unavailable block carrying the reason (so does a 404, which the page never reaches for a DEX it has read).
 * @param dex The DEX code.
 * @param range The window: `7d`, `30d`, `90d` or `all`.
 * @param signal Cancels the request.
 */
export const fetchHip3DexHistory = async (dex: string, range: Hip3HistoryRange, signal?: AbortSignal): Promise<Hip3DexHistory> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_DEXS}/${dexSegment(dex)}/history?range=${range}`, undefined, { signal, retryOnError: false });
      return parseHip3DexHistory(response.data);
    } catch (error) {
      const { status, code } = failureOf(error);
      if ((status === 503 || status === 404) && code !== null) {
        return { updatedAt: Date.now(), range, dex, history: unavailableBlock(code) };
      }
      throw error;
    }
  }, "fetching the HIP-3 DEX history");
};

/**
 * The ten top traders of one DEX, over the provider's rolling window. 503 `HIP3_TRADERS_WARMING` (the first look at a
 * DEX starts the read) and the other 503 codes come back as an unavailable block carrying the code, which the hook
 * reads to ask again a few times.
 * @param dex The DEX code.
 * @param signal Cancels the request.
 */
export const fetchHip3DexTraders = async (dex: string, signal?: AbortSignal): Promise<Hip3DexTraders> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_DEXS}/${dexSegment(dex)}/traders`, undefined, { signal, retryOnError: false });
      return parseHip3DexTraders(response.data);
    } catch (error) {
      const { status, code } = failureOf(error);
      if ((status === 503 || status === 404) && code !== null) {
        return { updatedAt: null, dex, status: null, traders: unavailableBlock(code) };
      }
      throw error;
    }
  }, "fetching the HIP-3 DEX traders");
};

/**
 * The journal of what changed on one DEX and its markets (at most 50 rows, newest first). A 503 (warming, switched off,
 * no snapshot) is an unavailable block carrying the code.
 * @param dex The DEX code.
 * @param signal Cancels the request.
 */
export const fetchHip3DexEvents = async (dex: string, signal?: AbortSignal): Promise<Hip3DexEvents> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_EVENTS}?dex=${dexSegment(dex)}`, undefined, { signal, retryOnError: false });
      return parseHip3DexEvents(response.data);
    } catch (error) {
      const { status, code } = failureOf(error);
      if ((status === 503 || status === 404) && code !== null) {
        return { updatedAt: Date.now(), events: unavailableBlock(code) };
      }
      throw error;
    }
  }, "fetching the HIP-3 DEX events");
};

/**
 * One page of the attempts to register a market on one DEX, newest first, 50 a page, over every row the backend keeps.
 * A 503 (no copy yet) is an unavailable block carrying the code.
 * @param dex The DEX code.
 * @param status `all`, `ok` (registered) or `failed`.
 * @param page The page, from 1.
 * @param signal Cancels the request.
 */
export const fetchHip3DexRegistrations = async (dex: string, status: Hip3RegistrationStatusFilter, page: number, signal?: AbortSignal): Promise<Hip3DexRegistrations> => {
  return withErrorHandling(async () => {
    try {
      const query = `status=${status}&dex=${dexSegment(dex)}&window=all&page=${page}`;
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_REGISTRATIONS}?${query}`, undefined, { signal, retryOnError: false });
      return parseHip3DexRegistrations(response.data);
    } catch (error) {
      const failure = failureOf(error);
      if ((failure.status === 503 || failure.status === 404) && failure.code !== null) return unavailableBlock(failure.code);
      throw error;
    }
  }, "fetching the HIP-3 DEX registrations");
};

/** The codes of a 503 of `/hip3/auctions` that say the whole tab is not readable (no copy at all, the section switched off). */
const AUCTIONS_UNREADABLE: ReadonlySet<string> = new Set([HIP3_AUCTIONS_UNAVAILABLE, HIP3_DISABLED]);

/**
 * The Auctions tab: the ribbon, the slot in progress, the past slots, the registrations by DEX and the failed causes of a
 * window, one block each. Like the other tabs, the backend answers from copies it keeps (asking never starts an upstream
 * read) and sends an ETag with `Cache-Control: no-cache`, so a poll that finds nothing new is a 304. A 503
 * `HIP3_AUCTIONS_UNAVAILABLE` or `HIP3_DISABLED` is an answer, not a failure to retry (the poll asks again in a minute):
 * it comes back as an answer whose five blocks are unavailable and carry the code.
 * @param window The window of the registrations by DEX and of the failed causes: `30d`, `90d` or `all`.
 * @param history How many past slots the history holds: 20, 50 or 100.
 * @param signal Cancels the request.
 */
export const fetchHip3Auctions = async (window: Hip3AuctionWindow, history: Hip3AuctionHistorySize, signal?: AbortSignal): Promise<Hip3Auctions> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_AUCTIONS}?window=${window}&history=${history}`, undefined, { signal, retryOnError: false });
      return parseHip3Auctions(response.data);
    } catch (error) {
      const { status, code } = failureOf(error);
      if (status === 503 && code !== null && AUCTIONS_UNREADABLE.has(code)) {
        const block = unavailableBlock<never>(code);
        return { updatedAt: Date.now(), query: { window, history }, ribbon: block, current: block, history: block, byDex: block, causes: block };
      }
      throw error;
    }
  }, "fetching the HIP-3 auctions");
};

/**
 * One page of the attempts to register a market, newest first, 50 a page: every DEX (`dex` null), one DEX, or the
 * attempts that name none (`"none"`). The same route and parser as the page of one DEX, with the filters the Auctions
 * tab needs. A 503 (no copy yet) is an unavailable block carrying the code.
 * @param status `all`, `ok` (registered) or `failed`.
 * @param dex A DEX code, `none`, or null for every DEX.
 * @param window `30d`, `90d` or `all`.
 * @param page The page, from 1.
 * @param signal Cancels the request.
 */
export const fetchHip3Registrations = async (status: Hip3RegistrationStatusFilter, dex: string | null, window: Hip3AuctionWindow, page: number, signal?: AbortSignal): Promise<Hip3DexRegistrations> => {
  return withErrorHandling(async () => {
    try {
      const query = `status=${status}${dex === null ? "" : `&dex=${dexSegment(dex)}`}&window=${window}&page=${page}`;
      const response = await get<Envelope>(`${ENDPOINTS.HIP3_REGISTRATIONS}?${query}`, undefined, { signal, retryOnError: false });
      return parseHip3DexRegistrations(response.data);
    } catch (error) {
      const failure = failureOf(error);
      if ((failure.status === 503 || failure.status === 404) && failure.code !== null) return unavailableBlock(failure.code);
      throw error;
    }
  }, "fetching the HIP-3 registrations");
};

/** The reason a failed `/hip3/share` stands for when it is an answer (503 with its code, or an older back without the route), or null. */
function shareUnavailableReason(error: unknown): string | null {
  const { status, code } = failureOf(error);
  if (status === 404) return HIP3_SHARE_NOT_SERVED;
  if (status !== 503) return null;
  if (code === "HIP3_SHARE_UNAVAILABLE") return HIP3_SHARE_UNREAD;
  return code === "HIP3_HISTORY_DISABLED" ? HIP3_HISTORY_OFF : null;
}

/**
 * HIP-3 against all perpetuals day by day, and the volume by category, from the backend's own hourly table: nothing is
 * read upstream. An older back without the route (404), a history switched off and a table that could not be read come
 * back as unavailable blocks carrying the reason.
 * @param signal Cancels the request.
 */
export const fetchHip3Share = async (signal?: AbortSignal): Promise<Hip3Share> => {
  return withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(ENDPOINTS.HIP3_SHARE, undefined, { signal });
      return parseHip3Share(response.data);
    } catch (error) {
      const reason = shareUnavailableReason(error);
      if (reason === null) throw error;
      return { updatedAt: Date.now(), share: unavailableBlock(reason), mix: unavailableBlock(reason) };
    }
  }, "fetching the HIP-3 share");
};
