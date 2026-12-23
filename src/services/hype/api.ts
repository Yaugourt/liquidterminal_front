import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { parseHypeBuybacks, parseHypeOverview, parseHypeRevenue, parseHypeSupply } from "./parse";
import type { HypeBuybacks, HypeOverview, HypeRevenue, HypeSupply } from "./types";

const read = <T>(endpoint: string, parse: (raw: unknown) => T, context: string) => (signal?: AbortSignal): Promise<T> =>
  withErrorHandling(async () => {
    const response = await get<{ data: unknown }>(endpoint, undefined, { signal, retryOnError: false });
    return parse(response.data);
  }, context);

/** The four routes of the HYPE section; every block is checked against the contract. */
export const fetchHypeOverview: (signal?: AbortSignal) => Promise<HypeOverview> = read(ENDPOINTS.HYPE_OVERVIEW, parseHypeOverview, "fetching the HYPE overview");
export const fetchHypeSupply: (signal?: AbortSignal) => Promise<HypeSupply> = read(ENDPOINTS.HYPE_SUPPLY, parseHypeSupply, "fetching the HYPE supply");
export const fetchHypeBuybacks: (signal?: AbortSignal) => Promise<HypeBuybacks> = read(ENDPOINTS.HYPE_BUYBACKS, parseHypeBuybacks, "fetching the HYPE buybacks");
export const fetchHypeRevenue: (signal?: AbortSignal) => Promise<HypeRevenue> = read(ENDPOINTS.HYPE_REVENUE, parseHypeRevenue, "fetching the HYPE revenue");
