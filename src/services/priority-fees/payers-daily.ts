import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { blockSchema } from "@/services/perps/types";

/**
 * `GET /priority-fees/payers/daily` (API repo: `src/contracts/priorityFees/payers.ts`): per closed UTC day, how much of the
 * order priority the largest payers paid, and how many of the day's payers were new. The daily read of the payers is a paid
 * one, not made until a switch is on: `collecting` is then false, and a day is there only when the ranking of the page
 * happened to be read just after midnight.
 */
export const PAYERS_DAILY_REASON = {
  OFF: "PRIORITY_FEES_PAYERS_DAILY_OFF",
  WAITING: "PRIORITY_FEES_PAYERS_DAILY_WAITING",
  STALE: "PRIORITY_FEES_PAYERS_DAILY_STALE",
  NO_DATA: "PRIORITY_FEES_PAYERS_DAILY_NO_DATA",
  TOTALS_NO_DATA: "PRIORITY_FEES_PAYERS_DAILY_TOTALS_NO_DATA",
} as const;

const share = z.nullable(z.number());
const count = z.nullable(z.int());
/** A day that was not kept has every figure null. `first`, `topTen`: of the whole HYPE of the day. `fresh`: ranked, and in none of the rankings kept of the 30 days before. */
const payersDaySchema = z.object({
  day: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  readAt: count,
  hype: z.nullable(z.number()),
  payers: count,
  ranked: count,
  first: share,
  topTen: share,
  fresh: count,
  comparedDays: z.int(),
});
export type PayersDay = z.infer<typeof payersDaySchema>;

const payersByDaySchema = z.object({
  limit: z.int(),
  /** From the first day kept to the last, one entry a day. */
  days: z.array(payersDaySchema),
  /** Medians over the days that have the figure. */
  summary: z.object({ days: z.int(), first: share, topTen: share, fresh: z.nullable(z.number()), freshDays: z.int() }),
  daysMissing: z.int(),
});
export type PayersByDay = z.infer<typeof payersByDaySchema>;

export const payersDailySchema = z.object({ collecting: z.boolean(), block: blockSchema(payersByDaySchema) });
export type PayersDaily = z.infer<typeof payersDailySchema>;

export const fetchPayersDaily = (signal?: AbortSignal): Promise<PayersDaily> =>
  withErrorHandling(async () => {
    const response = await get<{ data: unknown }>(ENDPOINTS.PRIORITY_FEES_PAYERS_DAILY, undefined, { signal, retryOnError: false });
    return payersDailySchema.parse(response.data);
  }, "fetching the payers of each day");

/** A day is added once a day: a read every ten minutes is a 304 but for one (docs/DATA_BUDGET.md FR-305). */
export const PAYERS_DAILY_POLL_MS = 600_000;
/** `enabled` false while nothing on screen draws it: nothing asked, nothing polled. */
export const usePayersDaily = (enabled = true) => useDataFetching<PayersDaily>({ fetchFn: fetchPayersDaily, refreshInterval: PAYERS_DAILY_POLL_MS, dependencies: [], maxRetries: 0, enabled });
