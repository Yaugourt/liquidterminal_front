import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { tradersLiquidatedSchema, type TradersLiquidated } from "./types";

/**
 * Contract of `GET /traders/exposure`: the front's copy of the backend schema (`src/contracts/traders/exposure.ts` in the
 * API repo). The open positions of the wallets of the positioning cohort (up to 80, native perpetual markets only):
 * "Top traders", never the market. Dollars USD, shares and distances fractions, times epoch ms. A liquidation price
 * Hyperliquid does not give is `null`, never 0.
 */

const int = z.int();
const nullableNumber = z.nullable(z.number());
const sideSchema = z.enum(["long", "short"]);
export type ExposureSide = z.infer<typeof sideSchema>;

export const exposureGlanceSchema = z.object({
  cohortSize: int,
  addressesRead: int,
  withPosition: int,
  longPositions: int,
  shortPositions: int,
  longValue: z.number(),
  shortValue: z.number(),
  largest: z.nullable(z.object({ coin: z.string(), side: sideSchema, value: z.number() })),
});
export type ExposureGlance = z.infer<typeof exposureGlanceSchema>;

const bucketSchema = z.object({ value: z.number(), positions: int });

export const exposureLeverageSchema = z.object({
  median: nullableNumber,
  weightedMedian: nullableNumber,
  buckets: z.array(z.object({ ...bucketSchema.shape, key: z.string(), min: z.number(), max: nullableNumber })),
});
export type ExposureLeverage = z.infer<typeof exposureLeverageSchema>;

export const exposureMarginSchema = z.object({ cross: bucketSchema, isolated: bucketSchema });
export type ExposureMargin = z.infer<typeof exposureMarginSchema>;

export const exposureDistanceSchema = z.object({
  counted: int,
  buckets: z.array(z.object({ ...bucketSchema.shape, key: z.string(), min: z.number(), max: z.number() })),
  noPrice: int,
  above: int,
  pastMark: int,
});
export type ExposureDistance = z.infer<typeof exposureDistanceSchema>;

export const exposureWalletSchema = z.object({ address: z.string(), readAt: int, vault: z.nullable(z.boolean()), name: z.nullable(z.string()) });
export type ExposureWallet = z.infer<typeof exposureWalletSchema>;

export const exposurePositionRowSchema = z.object({
  wallet: int,
  coin: z.string(),
  side: sideSchema,
  size: z.number(),
  value: z.number(),
  leverage: z.number(),
  margin: z.enum(["cross", "isolated"]),
  entryPx: nullableNumber,
  unrealizedPnl: nullableNumber,
  liquidationPx: nullableNumber,
  markPx: z.number(),
  distance: nullableNumber,
  marginUsed: nullableNumber,
});
export type ExposurePositionRow = z.infer<typeof exposurePositionRowSchema>;

export const exposurePositionsSchema = z.object({ wallets: z.array(exposureWalletSchema), rows: z.array(exposurePositionRowSchema) });
export type ExposurePositions = z.infer<typeof exposurePositionsSchema>;

export const exposureMarketRowSchema = z.object({
  coin: z.string(),
  value: z.number(),
  longValue: z.number(),
  shortValue: z.number(),
  longShare: nullableNumber,
  longs: int,
  shorts: int,
  largestShare: nullableNumber,
  wallets: int,
});
export type ExposureMarketRow = z.infer<typeof exposureMarketRowSchema>;

export const exposureMarketsSchema = z.object({
  markets: int,
  topTenShare: nullableNumber,
  largest: z.nullable(z.object({ coin: z.string(), value: z.number() })),
  singleAddress: int,
  rows: z.array(exposureMarketRowSchema),
});
export type ExposureMarkets = z.infer<typeof exposureMarketsSchema>;

/** What the read positions receive (above 0) or pay (under 0) in funding, dollars an hour, if the current rate held. Not the funding paid. */
export const exposureFundingRowSchema = z.object({ coin: z.string(), rate: z.number(), received: z.number(), paid: z.number(), net: z.number() });
export type ExposureFundingRow = z.infer<typeof exposureFundingRowSchema>;
export const exposureFundingSchema = z.object({
  received: z.number(),
  paid: z.number(),
  net: z.number(),
  value: z.number(),
  noRate: int,
  walletsReceiving: int,
  walletsPaying: int,
  rows: z.array(exposureFundingRowSchema),
});
export type ExposureFunding = z.infer<typeof exposureFundingSchema>;

export const TRADERS_EXPOSURE_BLOCK_SCHEMAS = {
  glance: blockSchema(exposureGlanceSchema),
  leverage: blockSchema(exposureLeverageSchema),
  margin: blockSchema(exposureMarginSchema),
  distance: blockSchema(exposureDistanceSchema),
  positions: blockSchema(exposurePositionsSchema),
  markets: blockSchema(exposureMarketsSchema),
  funding: blockSchema(exposureFundingSchema),
  liquidated: blockSchema(tradersLiquidatedSchema),
} as const;

export interface TradersExposure {
  glance: Block<ExposureGlance>;
  leverage: Block<ExposureLeverage>;
  margin: Block<ExposureMargin>;
  distance: Block<ExposureDistance>;
  positions: Block<ExposurePositions>;
  markets: Block<ExposureMarkets>;
  funding: Block<ExposureFunding>;
  liquidated: Block<TradersLiquidated>;
}
