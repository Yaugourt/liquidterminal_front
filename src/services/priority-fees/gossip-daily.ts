import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /priority-fees/gossip/daily` (API repo: `src/contracts/priorityFees/gossip-days.ts`): per closed UTC day, the HYPE
 * burned by the gossip auctions of each slot, added up from the auctions the service recorded. A floor: an auction that was
 * not read is not in it, and each day says how many it holds.
 */
export const GOSSIP_DAILY_REASON = {
  OFF: "PRIORITY_FEES_GOSSIP_DAILY_OFF",
  WAITING: "PRIORITY_FEES_GOSSIP_DAILY_WAITING",
  STALE: "PRIORITY_FEES_GOSSIP_DAILY_STALE",
  NO_DATA: "PRIORITY_FEES_GOSSIP_DAILY_NO_DATA",
} as const;

const hype = z.nullable(z.number());
const gossipDaySchema = z.object({
  day: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  /** By slot, in the order of `slots`. Null: no auction of it was recorded. */
  hype: z.array(hype),
  total: hype,
  /** Auctions recorded, and those somebody bought. */
  read: z.int(),
  sold: z.int(),
  /** At least 90 % of its auctions are recorded. */
  whole: z.boolean(),
});
export type GossipDay = z.infer<typeof gossipDaySchema>;

const gossipByDaySchema = z.object({
  slots: z.array(z.int()),
  /** Auctions of a whole day, every slot together. */
  expected: z.int(),
  /** From the first day recorded to the last one over, one entry a day. */
  days: z.array(gossipDaySchema),
  /** Whole days, and their median burn. */
  summary: z.object({ days: z.int(), median: hype }),
});
export type GossipByDay = z.infer<typeof gossipByDaySchema>;

export const gossipDailySchema = z.object({ collecting: z.boolean(), block: blockSchema(gossipByDaySchema) });
export type GossipDaily = z.infer<typeof gossipDailySchema>;

export const fetchGossipDaily = (signal?: AbortSignal): Promise<GossipDaily> =>
  withErrorHandling(async () => {
    const response = await get<{ data: unknown }>(ENDPOINTS.PRIORITY_FEES_GOSSIP_DAILY, undefined, { signal, retryOnError: false });
    return gossipDailySchema.parse(response.data);
  }, "fetching the gossip burn of each day");

/** A day is added once a day: a read every ten minutes is a 304 but for one (docs/DATA_BUDGET.md FR-315). */
export const GOSSIP_DAILY_POLL_MS = 600_000;
/** `enabled` false while nothing on screen draws it: nothing asked, nothing polled. */
export const useGossipDaily = (enabled = true) => useDataFetching<GossipDaily>({ fetchFn: fetchGossipDaily, refreshInterval: GOSSIP_DAILY_POLL_MS, dependencies: [], maxRetries: 0, enabled });
