import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";

/**
 * Contract of `GET /hip3/share`: the front's own copy of the backend schema (`src/contracts/hip3/share.ts` in the API
 * repo). HIP-3 against all perpetuals, one value per complete UTC day, and the volume of the last weeks by category.
 * Units: dollars, `YYYY-MM-DD` UTC days, epoch milliseconds. A share is `hip3Usd / totalUsd`. A day that cannot be
 * compared is `null` with its `gap`, never 0.
 */

const nullableNumber = z.nullable(z.number());
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
const gap = z.nullable(z.enum(["not_sampled", "markets_missing"]));
export type Hip3ShareGap = "not_sampled" | "markets_missing";

const measureSchema = z.object({ hip3Usd: z.array(nullableNumber), totalUsd: z.array(nullableNumber), gap: z.array(gap) });
export type Hip3ShareMeasure = z.infer<typeof measureSchema>;

export const hip3ShareDataSchema = z.object({
  days: z.array(day),
  volume: measureSchema,
  openInterest: measureSchema,
  markets: z.object({ native: z.array(z.nullable(z.int())), hip3: z.array(z.nullable(z.int())) }),
  coverage: z.object({ maxMissingShare: z.number(), days: z.int() }),
});
export type Hip3ShareData = z.infer<typeof hip3ShareDataSchema>;

export const hip3ShareMixDataSchema = z.object({
  days: z.array(day),
  /** `oiUsd` and `openInterest` below are the open interest at the end of each day; an older back sends neither. */
  categories: z.array(z.object({ key: z.string(), volumeUsd: z.array(nullableNumber), oiUsd: z.optional(z.array(nullableNumber)) })),
  totalUsd: z.array(nullableNumber),
  gap: z.array(gap),
  /** The open interest of the categories together, with its own gaps: a day can be whole for one figure and not the other. */
  openInterest: z.optional(z.object({ totalUsd: z.array(nullableNumber), gap: z.array(gap) })),
  /** When the category list applied to EVERY day was read. */
  categoriesReadAt: z.int(),
});
export type Hip3ShareMixData = z.infer<typeof hip3ShareMixDataSchema>;

export const HIP3_SHARE_BLOCK_SCHEMAS = {
  share: blockSchema(hip3ShareDataSchema),
  mix: blockSchema(hip3ShareMixDataSchema),
} as const;

export const hip3ShareEnvelopeSchema = z.object({ updatedAt: z.int() });

/** What `parseHip3Share` hands the page. */
export interface Hip3Share {
  updatedAt: number;
  share: Block<Hip3ShareData>;
  mix: Block<Hip3ShareMixData>;
}
