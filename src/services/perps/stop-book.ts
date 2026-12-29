import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { failureOf, withErrorHandling } from "@/services/api/error-handler";
import { blockSchema, type Block } from "./types";

/**
 * `GET /perps/stop-book` (API repo: `src/contracts/perps/stop-book.ts`): the stop orders of three markets not yet
 * triggered, by price level. The read is a paid one of the data source, so the service collects nothing until its switch
 * is on: each block is then `unavailable`, reason `OFF`.
 */
export const STOP_BOOK_REASON = {
  OFF: "PERPS_STOP_BOOK_OFF",
  WAITING: "PERPS_STOP_BOOK_WAITING",
  CEILING: "PERPS_STOP_BOOK_CEILING",
  UNREADABLE: "PERPS_STOP_BOOK_UNREADABLE",
} as const;

export const STOP_BOOK_COINS = ["BTC", "ETH", "HYPE"] as const;
export type StopBookCoin = (typeof STOP_BOOK_COINS)[number];

const side = z.object({ count: z.int(), usd: z.number() });
const levelSchema = z.object({ offset: z.number(), sell: side, buy: side });
export type StopBookLevel = z.infer<typeof levelSchema>;

const dataSchema = z.object({
  price: z.number(),
  stops: z.int(),
  noSize: z.int(),
  beyond: z.object({ sell: side, buy: side }),
  levels: z.array(levelSchema),
});
export type StopBookData = z.infer<typeof dataSchema>;

export const stopBookSchema = z.object({ markets: z.array(z.object({ coin: z.string(), block: blockSchema(dataSchema) })) });
export type StopBook = z.infer<typeof stopBookSchema>;

/** `route: false`: a backend that has no such route yet. The panel is then not drawn. */
export type StopBookRead = (StopBook & { route: true }) | { route: false };

const NOT_THERE: Block<StopBookData> = { status: "unavailable", readAt: null, source: [], reasons: [], data: null };

export const stopBookOf = (answer: StopBookRead, coin: StopBookCoin): Block<StopBookData> =>
  (answer.route ? answer.markets.find((market) => market.coin === coin)?.block : undefined) ?? NOT_THERE;

export const fetchStopBook = (signal?: AbortSignal): Promise<StopBookRead> =>
  withErrorHandling(async (): Promise<StopBookRead> => {
    try {
      const response = await get<{ data: unknown }>(ENDPOINTS.PERPS_STOP_BOOK, undefined, { signal, retryOnError: false });
      return { ...stopBookSchema.parse(response.data), route: true };
    } catch (error) {
      if (failureOf(error).status === 404) return { route: false };
      throw error;
    }
  }, "fetching the stop orders by price level");

/** The books are read every six hours: a read every ten minutes is mostly a 304 (docs/DATA_BUDGET.md FR-301). */
export const STOP_BOOK_POLL_MS = 600_000;
export const useStopBook = () => useDataFetching<StopBookRead>({ fetchFn: fetchStopBook, refreshInterval: STOP_BOOK_POLL_MS, dependencies: [], maxRetries: 0 });
