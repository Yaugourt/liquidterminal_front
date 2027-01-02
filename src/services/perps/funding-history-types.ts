import * as z from "@/lib/zod-mini";
import { fundingBasisSchema } from "./funding-types";
import { blockSchema, type Block } from "./types";

/**
 * Contract of `GET /perps/funding/heat` and `GET /perps/funding/history`: the front's own copy of the backend
 * schemas (`src/contracts/perps/funding-history.ts` in the API repo), in the units of `GET /perps/funding`: a
 * rate is a fraction per hour (0.0000125 is 0.00125 % an hour), positive means longs pay shorts, times are
 * epoch milliseconds, absence is `null` and never 0. `scripts/check-perps-contract.mjs` parses recorded answers.
 *
 * An hour's value is the rate PAID at the end of the hour when the table holds it, else the rate SAMPLED near
 * its end, else null. `paid` says which, hour by hour (one character per time slot, `1` paid, `0` sampled or
 * none). The window ends with the latest CLOSED hour: the hour in progress is the present, which
 * `GET /perps/funding` serves live.
 */

/** The windows of the heat grid, in days. */
export type FundingHeatDays = 7 | 14;
/** The windows of one market's series, in days. */
export type FundingHistoryDays = 7 | 14 | 30 | 90;

const nullableNumber = z.nullable(z.number());
const count = z.int();

export const hourlyGapSchema = z.object({ fromMs: count, toMs: count });
/** A run of hours with no rate, after the first hour that has one. */
export type HourlyGap = z.infer<typeof hourlyGapSchema>;

export const hourlyCoverageSchema = z.object({
  /** The first and the last hour of the window that have a figure; null when none has. */
  firstHourMs: z.nullable(count),
  lastHourMs: z.nullable(count),
  /** Hours of the window, and how many of them have a figure. */
  hours: count,
  present: count,
  /** Hours without a figure since `firstHourMs`: the sum of the gaps. */
  missingHours: count,
});
export type HourlyCoverage = z.infer<typeof hourlyCoverageSchema>;

/** One market of the grid: a row of the heat map. */
export const fundingHeatMarketSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** The HIP-3 DEX; null for a native market. */
  dex: z.nullable(z.string()),
  /** Open interest in dollars when the grid was built: what the rows are ordered by. */
  oiUsd: nullableNumber,
  /** One rate per entry of `times`; null where the hour has no rate. */
  rates: z.array(nullableNumber),
  /** One character per entry of `times`: `1` where the rate is the paid one, `0` where it is a sampled one or there is none. */
  paid: z.string(),
  /** `paid` when every hour with a rate is paid, `sampled` when none is, `mixed` otherwise; null when no hour has a rate. */
  basis: z.nullable(fundingBasisSchema),
  hours: count,
  paidHours: count,
  /** Hours with a rate over the hours of the window, 0 to 1. */
  coverage: z.number(),
});
export type FundingHeatMarket = z.infer<typeof fundingHeatMarketSchema>;

/** The grid: the largest markets by open interest on one shared axis of hours. */
export const fundingHeatGridSchema = z.object({
  /** Hour labels, epoch ms, one hour apart, oldest first: the axis every market's `rates` and `paid` follow. */
  times: z.array(count),
  /** The largest open interest first, at most 60. */
  markets: z.array(fundingHeatMarketSchema),
  /** The basis the whole grid shares, `mixed` otherwise; null when no market has a rate. */
  basis: z.nullable(fundingBasisSchema),
  coverage: hourlyCoverageSchema,
  /** Hours with no rate for any market, after the first that has one. */
  gaps: z.array(hourlyGapSchema),
});
export type FundingHeatGrid = z.infer<typeof fundingHeatGridSchema>;

/** The envelope of `GET /perps/funding/heat`, outside its block. */
export const fundingHeatEnvelopeSchema = z.object({
  /** When the grid was built (the backend's hourly pass), not when it was asked for. */
  updatedAt: count,
  days: z.union([z.literal(7), z.literal(14)]),
});

/** The answer of `GET /perps/funding/heat`: one block, `grid`. */
export interface PerpsFundingHeat {
  updatedAt: number;
  days: FundingHeatDays;
  grid: Block<FundingHeatGrid>;
}

/** One market's hourly rates, as parallel arrays with the gaps and what the table covers. */
export const fundingHourlySeriesSchema = z.object({
  /** Hour labels, epoch ms, one hour apart, oldest first; the last is the latest closed hour. */
  times: z.array(count),
  /** The hour's rate; null where the hour has none. Hours before `coverage.firstHourMs` are null and not gaps. */
  rates: z.array(nullableNumber),
  /** One character per entry of `times`: `1` paid, `0` sampled or none. */
  paid: z.string(),
  basis: z.nullable(fundingBasisSchema),
  /** Hours of the window that are paid rates. */
  paidHours: count,
  gaps: z.array(hourlyGapSchema),
  coverage: hourlyCoverageSchema,
});
export type FundingHourlySeries = z.infer<typeof fundingHourlySeriesSchema>;

/** The envelope of `GET /perps/funding/history`, outside its block. */
export const fundingHistoryEnvelopeSchema = z.object({
  updatedAt: count,
  /** The market as the market list names it (`xyz:SOXL`), whatever case the request used. */
  market: z.string(),
  days: z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(90)]),
});

/** The answer of `GET /perps/funding/history`: one block, `series`. */
export interface PerpsFundingHistory {
  updatedAt: number;
  market: string;
  days: FundingHistoryDays;
  series: Block<FundingHourlySeries>;
}

/** The schema of the one block of each answer. */
export const FUNDING_HEAT_BLOCK_SCHEMA = blockSchema(fundingHeatGridSchema);
export const FUNDING_HISTORY_BLOCK_SCHEMA = blockSchema(fundingHourlySeriesSchema);
