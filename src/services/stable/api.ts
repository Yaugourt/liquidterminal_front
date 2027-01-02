import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseFlowsHistory, parseStablecoin, parseStableFlows, parseStableOverview, parseStablePeg, parseStableReserveYield, parseStableSupply } from "./parse";
import type { FlowsHistory, HistoryRange, StableBlock, StablecoinRead, StableFlows, StableOverview, StablePeg, StableReserveYield, StableSupply } from "./types";

interface Envelope {
  data: unknown;
}

/** Prefix of the message of a "not ready" failure: the seconds the service asks to wait follow it. */
const NOT_READY = "STABLE_NOT_READY:";
const DEFAULT_WAIT_S = 5;
/** The message of a section that is switched off: asking again at once is of no use. */
const SWITCHED_OFF = "STABLE_SWITCHED_OFF";

/** The seconds to wait when a failure says the service has no reading yet (503 with `Retry-After`), else null. */
export function notReadySeconds(error: Error | null): number | null {
  if (!error?.message.startsWith(NOT_READY)) return null;
  return Number(error.message.slice(NOT_READY.length)) || DEFAULT_WAIT_S;
}
export const isSwitchedOff = (error: Error | null): boolean => error?.message === SWITCHED_OFF;

interface HttpFailure {
  response?: { status?: number; data?: { code?: string; stablecoin?: { symbol?: unknown; tokenId?: unknown } }; headers?: Record<string, unknown> };
}

/**
 * A 503 `STABLE_UNAVAILABLE` is "ask again in N seconds" and a 503 `STABLE_DISABLED` is "off", not a breakdown: each is thrown
 * under a message the pages read. `Retry-After` is only readable when the API exposes it across origins; without it, five
 * seconds.
 */
function asStatus(error: unknown): unknown {
  const response = (error as HttpFailure).response;
  if (response?.status !== 503) return error;
  if (response.data?.code === "STABLE_DISABLED") return new Error(SWITCHED_OFF);
  if (response.data?.code !== "STABLE_UNAVAILABLE") return error;
  const seconds = Number(response.headers?.["retry-after"]);
  return new Error(`${NOT_READY}${Number.isFinite(seconds) && seconds > 0 ? Math.min(60, seconds) : DEFAULT_WAIT_S}`);
}

const read = <T>(url: string, parse: (raw: unknown) => T, context: string, signal?: AbortSignal): Promise<T> =>
  withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(url, undefined, { signal, retryOnError: false });
      return parse(response.data);
    } catch (error) {
      throw asStatus(error);
    }
  }, context);

/** The six routes of the Stablecoins section; every block is checked against the contract. */
export const fetchStableOverview = (signal?: AbortSignal): Promise<StableOverview> => read(ENDPOINTS.STABLE_OVERVIEW, parseStableOverview, "fetching the stablecoins overview", signal);
export const fetchStableSupply = (signal?: AbortSignal): Promise<StableSupply> => read(ENDPOINTS.STABLE_SUPPLY, parseStableSupply, "fetching the stablecoin supplies", signal);
/** @param range The series drawn; the figures of the five windows come with every answer. */
export const fetchStablePeg = (range: HistoryRange, signal?: AbortSignal): Promise<StablePeg> => read(`${ENDPOINTS.STABLE_PEG}?history=${range}`, parseStablePeg, "fetching the stablecoin pairs", signal);
export const fetchStableFlows = (signal?: AbortSignal): Promise<StableFlows> => read(ENDPOINTS.STABLE_FLOWS, parseStableFlows, "fetching the stablecoin flows", signal);
/** The same route by day and by hour, from our own record. */
export const fetchFlowsHistory = (signal?: AbortSignal): Promise<StableBlock<FlowsHistory>> => read(ENDPOINTS.STABLE_FLOWS_HISTORY, parseFlowsHistory, "fetching the stablecoin flows by day", signal);
export const fetchStableReserveYield = (signal?: AbortSignal): Promise<StableReserveYield> => read(ENDPOINTS.STABLE_RESERVE_YIELD, parseStableReserveYield, "fetching the reserve yield", signal);

/** One stablecoin. A listed one that is not counted and a symbol no stablecoin has (404) come back as answers. */
export const fetchStablecoin = (symbol: string, range: HistoryRange, signal?: AbortSignal): Promise<StablecoinRead> =>
  withErrorHandling(async () => {
    try {
      const response = await get<Envelope>(`${ENDPOINTS.STABLE_STABLECOIN}?symbol=${encodeURIComponent(symbol)}&history=${range}`, undefined, { signal, retryOnError: false });
      return { kind: "stablecoin", stablecoin: parseStablecoin(response.data) } as const;
    } catch (error) {
      const response = (error as HttpFailure).response;
      const listed = response?.data?.stablecoin;
      if (response?.status === 404 && response.data?.code === "STABLE_NOT_COUNTED" && typeof listed?.symbol === "string" && typeof listed.tokenId === "string") return { kind: "notCounted", symbol: listed.symbol, tokenId: listed.tokenId } as const;
      // 400: a text the service refuses as a symbol is no stablecoin either.
      if (response?.status === 400 || (response?.status === 404 && response.data?.code === "STABLE_UNKNOWN_SYMBOL")) return { kind: "unknown" } as const;
      throw asStatus(error);
    }
  }, "fetching the stablecoin");
