import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /traders/win-rate` (API repo: `src/contracts/traders/win-rate.ts`): how often each tracked address won over 24 hours and
 * what it earned. The addresses are the 50 with the most volume and the 50 with the most trades: chosen by activity, never
 * by result. Lists the service already reads every minute for the site: this costs nothing more.
 */
const traderSchema = z.object({
  address: z.string(),
  /** Winning trades over trades, 0 to 1. */
  winRate: z.number(),
  result: z.number(),
  volume: z.number(),
  trades: z.int(),
  /** Null when the list of vaults could not be read. */
  vault: z.nullable(z.boolean()),
});
export type WinRateTrader = z.infer<typeof traderSchema>;
const sideSchema = z.object({ traders: z.int(), gained: z.int(), medianResult: z.nullable(z.number()) });
export type WinRateSide = z.infer<typeof sideSchema>;

const winRateSchema = z.object({
  hours: z.int(),
  minTrades: z.int(),
  /** Addresses in the lists, and those left out for too few trades. */
  listed: z.int(),
  tooFewTrades: z.int(),
  traders: z.array(traderSchema),
  /** Those that won more than half of their trades, and the others. */
  often: sideSchema,
  others: sideSchema,
});
export type WinRate = z.infer<typeof winRateSchema>;

export const tradersWinRateSchema = z.object({ block: blockSchema(winRateSchema) });
export type TradersWinRate = z.infer<typeof tradersWinRateSchema>;

export const fetchTradersWinRate = (signal?: AbortSignal): Promise<TradersWinRate> =>
  withErrorHandling(async () => {
    const response = await get<{ data: unknown }>(ENDPOINTS.TRADERS_WIN_RATE, undefined, { signal, retryOnError: false });
    return tradersWinRateSchema.parse(response.data);
  }, "fetching the win rates");

/** The lists move every minute (docs/DATA_BUDGET.md FR-306). */
export const WIN_RATE_POLL_MS = 60_000;
export const useTradersWinRate = () => useDataFetching<TradersWinRate>({ fetchFn: fetchTradersWinRate, refreshInterval: WIN_RATE_POLL_MS, dependencies: [], maxRetries: 0 });
