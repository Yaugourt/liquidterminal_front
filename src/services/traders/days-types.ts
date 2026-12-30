import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /traders/days`: the front's copy of the backend schema (`src/contracts/traders/days.ts` in the API
 * repo). One row per CLOSED UTC day, oldest first, one block per source; `day` is the first moment of the UTC day, epoch
 * milliseconds. A day a source does not have has no row: it is missing, never 0. Dollars USD.
 */

const int = z.int();

/** Addresses with at least one fill in the UTC day: the 24 hour count sampled in the last hour of the day. */
export const activeDaysSchema = z.object({ rows: z.array(z.object({ day: int, count: int })) });
export type ActiveDays = z.infer<typeof activeDaysSchema>;

/** Fees paid on Hyperliquid in the UTC day, spot and perpetuals, sampled in the same hour. */
export const feesDaysSchema = z.object({ rows: z.array(z.object({ day: int, usd: z.number() })) });
export type FeesDays = z.infer<typeof feesDaysSchema>;

export const liquidatedDaySchema = z.object({ day: int, wallets: int, events: int, usd: z.number() });
export type LiquidatedDay = z.infer<typeof liquidatedDaySchema>;
/** From our own liquidation table. `leftOut`: days whose hours are not all in it, given no figure. */
export const liquidatedDaysSchema = z.object({ rows: z.array(liquidatedDaySchema), leftOut: z.array(int) });
export type LiquidatedDays = z.infer<typeof liquidatedDaysSchema>;

/** Daily closes of Hyperliquid's BTC perpetual, one day more than the counts at the start. */
export const btcDaysSchema = z.object({ rows: z.array(z.object({ day: int, close: z.number() })) });
export type BtcDays = z.infer<typeof btcDaysSchema>;

export const TRADERS_DAYS_BLOCK_SCHEMAS = {
  active: blockSchema(activeDaysSchema),
  fees: blockSchema(feesDaysSchema),
  liquidated: blockSchema(liquidatedDaysSchema),
  btc: blockSchema(btcDaysSchema),
} as const;

export interface TradersDays {
  active: Block<ActiveDays>;
  fees: Block<FeesDays>;
  liquidated: Block<LiquidatedDays>;
  btc: Block<BtcDays>;
}
