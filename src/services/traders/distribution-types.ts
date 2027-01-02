import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { neverTradedSchema, SIZE_CLASS_KEYS } from "./types";

/**
 * Contract of `GET /traders/distribution`: the front's copy of the backend schema (`src/contracts/traders/distribution.ts`
 * in the API repo). Every figure is of the accounts listed in Hyperliquid's ranking file, never of all of Hyperliquid;
 * accounts are placed in a size class by their value now. The answer holds the four windows of the file. Dollars USD,
 * shares fractions. No address and no name.
 */

const int = z.int();
const nullableNumber = z.nullable(z.number());
const windowsOf = <T extends z.ZodMiniType>(schema: T) => z.object({ day: schema, week: schema, month: schema, allTime: schema });

export const distributionGlanceSchema = z.object({
  listed: int,
  valueListed: z.number(),
  median: z.number(),
  mean: z.number(),
  atZero: int,
  millionPlus: z.object({ accounts: int, value: z.number(), accountShare: nullableNumber, valueShare: nullableNumber }),
  neverTraded: z.optional(z.object({ accounts: int, value: z.number(), valueShare: nullableNumber })),
});
export type DistributionGlance = z.infer<typeof distributionGlanceSchema>;

export const distributionSizeClassSchema = z.object({
  key: z.enum(SIZE_CLASS_KEYS),
  min: z.number(),
  max: nullableNumber,
  accounts: int,
  value: z.number(),
  atZero: int,
  accountShare: nullableNumber,
  valueShare: nullableNumber,
  vaults: z.nullable(int),
  neverTraded: z.optional(neverTradedSchema),
});
export type DistributionSizeClass = z.infer<typeof distributionSizeClassSchema>;
export const distributionSizesSchema = z.object({ classes: z.array(distributionSizeClassSchema) });
export type DistributionSizes = z.infer<typeof distributionSizesSchema>;

export const distributionMeasureSchema = z.object({
  population: int,
  total: z.number(),
  half: z.nullable(int),
  tops: z.array(z.object({ top: int, share: nullableNumber })),
});
export type DistributionMeasure = z.infer<typeof distributionMeasureSchema>;
export const distributionConcentrationSchema = z.object({
  value: distributionMeasureSchema,
  /** The value again, without the accounts that never traded. */
  valueTraded: z.optional(distributionMeasureSchema),
  windows: windowsOf(z.object({ volume: distributionMeasureSchema, gains: distributionMeasureSchema, losses: distributionMeasureSchema })),
});
export type DistributionConcentration = z.infer<typeof distributionConcentrationSchema>;

export const distributionResultClassSchema = z.object({ key: z.enum(SIZE_CLASS_KEYS), traded: int, inGain: int, inLoss: int, net: z.number(), volume: z.number() });
export type DistributionResultClass = z.infer<typeof distributionResultClassSchema>;
export const distributionResultBySizeSchema = z.object({ windows: windowsOf(z.object({ traded: int, classes: z.array(distributionResultClassSchema) })) });
export type DistributionResultBySize = z.infer<typeof distributionResultBySizeSchema>;

export const RESULT_CLASS_KINDS = ["loss", "zero", "gain"] as const;
export const distributionSpreadClassSchema = z.object({ kind: z.enum(RESULT_CLASS_KINDS), min: nullableNumber, max: nullableNumber, accounts: int, sum: z.number() });
export type DistributionSpreadClass = z.infer<typeof distributionSpreadClassSchema>;
export const distributionSpreadSchema = z.object({
  nearZeroUsd: z.number(),
  windows: windowsOf(z.object({ traded: int, median: nullableNumber, nearZero: int, atZero: int, classes: z.array(distributionSpreadClassSchema) })),
});
export type DistributionSpread = z.infer<typeof distributionSpreadSchema>;

export const TRADERS_DISTRIBUTION_BLOCK_SCHEMAS = {
  glance: blockSchema(distributionGlanceSchema),
  sizes: blockSchema(distributionSizesSchema),
  concentration: blockSchema(distributionConcentrationSchema),
  resultBySize: blockSchema(distributionResultBySizeSchema),
  spread: blockSchema(distributionSpreadSchema),
};

export interface TradersDistribution {
  glance: Block<DistributionGlance>;
  sizes: Block<DistributionSizes>;
  concentration: Block<DistributionConcentration>;
  resultBySize: Block<DistributionResultBySize>;
  spread: Block<DistributionSpread>;
}
