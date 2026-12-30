import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { auctionSchema, registrationsByMonthSchema, type Hip3Auction, type Hip3RegistrationsByMonth } from "./types";

/**
 * Contract of `GET /hip3/auctions?window=&history=`: the front's own copy of `src/contracts/hip3/auctions.ts` in the API
 * repo. `scripts/check-hip3-contract.mjs` parses the recorded answers with it. Five blocks, each with the usual envelope;
 * the `current` block is the very object the Overview's `auction` block carries (`auctionSchema` in `types.ts`).
 *
 * Units: HYPE amounts, times in epoch milliseconds (durations in seconds), shares as fractions. A figure that cannot be
 * known is `null`, never 0. Hyperliquid's price is the price AT THE READ: the body does not move between two reads.
 */

const count = z.int();
const nullableNumber = z.nullable(z.number());

/** The windows of the `byDex` and `causes` blocks (and of the registrations table). */
export const HIP3_AUCTION_WINDOWS = ["30d", "90d", "all"] as const;
export type Hip3AuctionWindow = (typeof HIP3_AUCTION_WINDOWS)[number];

/** The sizes of the history the route serves: the slots of the table. */
export const HIP3_AUCTION_HISTORY_SIZES = [20, 50, 100] as const;
export type Hip3AuctionHistorySize = (typeof HIP3_AUCTION_HISTORY_SIZES)[number];

const slotSchema = z.object({ startsAt: count, endsAt: count, durationS: count, startGasHype: z.number(), floorHype: z.number() });

/** `ribbon`: the five cells of the head of the tab. Each figure is `null` when its input was not read. */
export const auctionRibbonSchema = z.object({
  slot: z.nullable(slotSchema),
  priceAtReadHype: nullableNumber,
  timeLeftAtReadS: z.nullable(count),
  lastCleared: z.nullable(z.object({ priceHype: z.number(), endedAt: count })),
  medianClearedHype: nullableNumber,
  closed: z.nullable(count),
  expired: z.nullable(count),
  registered30d: z.nullable(count),
  failed30d: z.nullable(count),
});
export type Hip3AuctionRibbon = z.infer<typeof auctionRibbonSchema>;

/** One past slot, newest first. `winner` and `market` are null on most cleared rows (the source gives none): never guessed, never paired with a registration. */
export const auctionHistoryRowSchema = z.object({
  startedAt: count,
  endedAt: count,
  durationS: count,
  startPriceHype: z.number(),
  status: z.enum(["closed", "expired"]),
  clearedPriceHype: nullableNumber,
  winner: z.nullable(z.string()),
  market: z.nullable(z.string()),
  takenAfterS: z.nullable(count),
  takenAfterEstimated: z.literal(true),
});
export type Hip3AuctionHistoryRow = z.infer<typeof auctionHistoryRowSchema>;

export const auctionHistorySchema = z.object({
  rows: z.array(auctionHistoryRowSchema),
  stats: z.object({
    closed: count,
    expired: count,
    medianClearedHype: nullableNumber,
    highestCleared: z.nullable(z.object({ priceHype: z.number(), endedAt: count })),
    medianTakenAfterS: z.nullable(count),
  }),
  unreadRows: count,
});
export type Hip3AuctionHistory = z.infer<typeof auctionHistorySchema>;

/** `byDex`: the registered markets of the window, by DEX (`dex` is null for a market whose name does not carry its DEX). */
export const auctionByDexSchema = z.object({
  window: z.enum(HIP3_AUCTION_WINDOWS),
  startsAt: z.nullable(count),
  endsAt: z.nullable(count),
  total: count,
  rows: z.array(z.object({ dex: z.nullable(z.string()), registered: count, share: nullableNumber })),
});
export type Hip3AuctionByDex = z.infer<typeof auctionByDexSchema>;

/** `causes`: the failed attempts of the window, by cause and by group. */
export const auctionCausesSchema = z.object({
  window: z.enum(HIP3_AUCTION_WINDOWS),
  startsAt: z.nullable(count),
  endsAt: z.nullable(count),
  failed: count,
  causes: z.array(z.object({ cause: z.string(), group: z.string(), count, share: nullableNumber })),
  groups: z.array(z.object({ group: z.string(), count, share: nullableNumber })),
});
export type Hip3AuctionCauses = z.infer<typeof auctionCausesSchema>;

/** The blocks of the answer with their schema: the contract check walks it. */
export const HIP3_AUCTIONS_BLOCK_SCHEMAS = {
  ribbon: blockSchema(auctionRibbonSchema),
  current: blockSchema(auctionSchema),
  history: blockSchema(auctionHistorySchema),
  byDex: blockSchema(auctionByDexSchema),
  causes: blockSchema(auctionCausesSchema),
} as const;

/** The block an older back does not send: read only when the answer has it. The window of the query does not apply to it. */
export const HIP3_AUCTIONS_OPTIONAL_BLOCK_SCHEMAS = {
  registrationsByMonth: blockSchema(registrationsByMonthSchema),
} as const;

/** The part of the answer that must be right for it to be read at all. */
export const hip3AuctionsEnvelopeSchema = z.object({
  updatedAt: count,
  query: z.object({ window: z.enum(HIP3_AUCTION_WINDOWS), history: z.int() }),
});

/** What `parseHip3Auctions` hands the page. */
export interface Hip3Auctions {
  updatedAt: number;
  query: { window: Hip3AuctionWindow; history: number };
  ribbon: Block<Hip3AuctionRibbon>;
  current: Block<Hip3Auction>;
  history: Block<Hip3AuctionHistory>;
  byDex: Block<Hip3AuctionByDex>;
  causes: Block<Hip3AuctionCauses>;
  registrationsByMonth?: Block<Hip3RegistrationsByMonth>;
}

/** The reasons that say the whole tab cannot be read (a 503): `HIP3_AUCTIONS_UNAVAILABLE` (no copy at all) and `HIP3_DISABLED`. */
export const HIP3_AUCTIONS_UNAVAILABLE = "HIP3_AUCTIONS_UNAVAILABLE";
export const HIP3_DISABLED = "HIP3_DISABLED";
