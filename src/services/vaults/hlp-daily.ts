import { useDataFetching } from "@/hooks/useDataFetching";
import * as z from "@/lib/zod-mini";
import { get } from "@/services/api/axios-config";
import { ENDPOINTS } from "@/services/api/constants";
import { withErrorHandling } from "@/services/api/error-handler";
import { vaultsBlock } from "./types";

/**
 * `GET /vaults/hlp/daily` (API repo: `src/contracts/vaults/hlp-daily.ts`): what HLP earned each day against what was
 * liquidated that day, and its followers against its value. The results cost nothing and are always kept. The follower counts
 * are a paid read of the data source, not collected until a switch is on: their block is then `unavailable`, reason `OFF`.
 */
export const HLP_DAILY_REASON = {
  OFF: "VAULTS_HLP_DAILY_OFF",
  WAITING: "VAULTS_HLP_DAILY_WAITING",
  NOT_COVERED: "VAULTS_HLP_DAILY_NOT_COVERED",
  UNREADABLE: "VAULTS_HLP_DAILY_UNREADABLE",
} as const;

const time = z.int();
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
/** A closed UTC day, between two readings of HLP (`from`, `to`). `resultUsd`: its own gain, inner vaults included, deposits out. `liquidatedUsd` is null when the table of liquidations does not cover it. */
const resultDaySchema = z.object({ day, from: time, to: time, resultUsd: z.number(), liquidatedUsd: z.nullable(z.number()) });
export type HlpResultDay = z.infer<typeof resultDaySchema>;

const group = { days: z.int(), up: z.int(), medianUsd: z.number() };
const resultsSchema = z.object({
  days: z.array(resultDaySchema),
  daysWithoutLiquidations: z.int(),
  daysMissing: z.int(),
  /** The oldest stored liquidation (`at` null: none is stored); null when the service has not read its table yet. */
  liquidationsSince: z.nullable(z.object({ at: z.nullable(time) })),
  /** The quarter of the days with most liquidations (`fromUsd` or more) against the others; null under 20 days. */
  compare: z.nullable(z.object({ heavy: z.object({ ...group, fromUsd: z.number() }), others: z.object(group) })),
});
export type HlpResults = z.infer<typeof resultsSchema>;

const followersSchema = z.object({
  followers: z.array(z.object({ at: time, count: z.int() })),
  value: z.array(z.object({ at: time, usd: z.number() })),
  /** Both, between the first and the last reading of the value that has a count within a day. */
  change: z.nullable(z.object({ from: time, to: time, followers: z.tuple([z.number(), z.number()]), valueUsd: z.tuple([z.number(), z.number()]) })),
});
export type HlpFollowers = z.infer<typeof followersSchema>;

export const hlpDailySchema = z.object({ results: vaultsBlock(resultsSchema), followers: vaultsBlock(followersSchema) });
export type HlpDaily = z.infer<typeof hlpDailySchema>;

export const fetchHlpDaily = (signal?: AbortSignal): Promise<HlpDaily> =>
  withErrorHandling(async () => {
    const response = await get<{ data: unknown }>(ENDPOINTS.VAULTS_HLP_DAILY, undefined, { signal, retryOnError: false });
    return hlpDailySchema.parse(response.data);
  }, "fetching the days of HLP");

/** The record is made once a day: a read every ten minutes is a 304 but for one (docs/DATA_BUDGET.md FR-293). */
export const HLP_DAILY_POLL_MS = 600_000;
export const useHlpDaily = () => useDataFetching<HlpDaily>({ fetchFn: fetchHlpDaily, refreshInterval: HLP_DAILY_POLL_MS, dependencies: [], maxRetries: 0 });
