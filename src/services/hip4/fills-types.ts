import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { gapSchema } from "./activity-types";

/**
 * Contract of `GET /hip4/fills`, the newest lines of the live fills: the front's own copy of the backend schemas
 * (`src/contracts/hip4/fills.ts` in the API repo). A line is ONE SIDE of a trade: the two lines of a trade share their
 * `tid`. `px` is the price of the line's own side (0 to 1), `sz` contracts, `notionalUsdc` their product, `feeUsdc` the
 * fee that side paid; times are epoch milliseconds.
 */

const time = z.int();
const count = z.int();

/** The most lines the route answers in one call. */
export const HIP4_FILLS_MAX = 50;

export const fillMarketSchema = z.object({
  kind: z.enum(["question", "outcome"]),
  id: count,
  /** Third-party data, verbatim. */
  title: z.string(),
  /** The outcome's name within its question; null when the outcome is the market. */
  outcomeName: z.nullable(z.string()),
});
export type Hip4FillMarket = z.infer<typeof fillMarketSchema>;

export const fillRowSchema = z.object({
  time,
  coin: z.string(),
  outcomeId: count,
  /** 0 is the Yes side, 1 the No side. */
  outcomeSide: z.union([z.literal(0), z.literal(1)]),
  kind: z.enum(["trade", "split", "merge", "negate", "other"]),
  /** Null on the technical lines. */
  dir: z.nullable(z.enum(["Buy", "Sell"])),
  px: z.number(),
  sz: z.number(),
  notionalUsdc: z.number(),
  feeUsdc: z.nullable(z.number()),
  user: z.string(),
  tid: z.nullable(z.number()),
  /** True when this side took the liquidity; null when the source does not say. */
  crossed: z.nullable(z.boolean()),
  /** Both null when the market list does not know the outcome. */
  market: z.nullable(fillMarketSchema),
  deployer: z.nullable(z.string()),
});
export type Hip4FillRow = z.infer<typeof fillRowSchema>;

export const fillsDataSchema = z.object({
  /** Newest first. */
  rows: z.array(fillRowSchema),
  source: z.nullable(z.enum(["stream", "rest", "mixed"])),
  /** Since when the list has followed the stream: an empty list says nothing about before. */
  since: z.nullable(time),
  /** The latest interval the stream missed among those the rows cover. */
  gap: z.nullable(gapSchema),
});
export type Hip4FillsData = z.infer<typeof fillsDataSchema>;

export const HIP4_FILLS_BLOCK_SCHEMA = blockSchema(fillsDataSchema);

/** The filters as the back understood them: the page shows an answer only under the filter it was asked with. */
export const hip4FillsEnvelopeSchema = z.object({
  filters: z.object({
    /** The market asked for, as the back understood it (a named outcome is its question); null when none was. */
    market: z.nullable(z.object({ kind: z.enum(["question", "outcome"]), id: count })),
    min: z.number(),
    kind: z.enum(["trade", "all"]),
    limit: count,
  }),
});

/** What `parseHip4Fills` hands the page. */
export interface Hip4Fills {
  filters: z.infer<typeof hip4FillsEnvelopeSchema>["filters"];
  fills: Block<Hip4FillsData>;
}
