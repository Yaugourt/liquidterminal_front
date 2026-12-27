import * as z from "@/lib/zod-mini";
import { blockSchema, type Block } from "@/services/perps/types";
import { auctionSchema, deployRowSchema, spotTokenRefSchema } from "./types";

/**
 * Contract of `GET /spot/launches`: the front's own copy of the backend schemas (`src/contracts/spot/launches.ts` in the
 * API repo). `scripts/check-spot-contract.mjs` parses the recorded answers with it.
 *
 * Units: auction prices are HYPE since `SpotSales.splitAt` and USDC before: the two are never added nor compared. Times
 * are epoch milliseconds; a month is named by its first instant (UTC). Absence is `null`, a true zero stays 0.
 */

const time = z.int();
const count = z.int();
const nullableNumber = z.nullable(z.number());

/** Why a past sale gives no token: not in the list of tokens, a name no rule ties to one, or no market reading. */
export const spotSaleTokenReasonSchema = z.enum(["not_listed", "unmatched", "market_unread"]);
export type SpotSaleTokenReason = z.infer<typeof spotSaleTokenReasonSchema>;

/** A past sale named in a figure: `token` is null exactly when `tokenReason` is not. */
const saleRefSchema = z.object({ at: time, paidHype: z.number(), token: z.nullable(spotTokenRefSchema), tokenReason: z.nullable(spotSaleTokenReasonSchema) });
export type SpotSaleRef = z.infer<typeof saleRefSchema>;

/**
 * `auction`: the slot of the deploy auction as the Overview gives it, and what stands around it. `slotSale` is null while
 * the slot is open, and while its sale is not listed yet. `next` is what the rule gives (not announced). `newest` is the
 * token with the highest index. `lastSale` is the latest sale in HYPE.
 */
export const spotLaunchAuctionSchema = z.object({
  ...auctionSchema.shape,
  slotSale: z.nullable(saleRefSchema),
  next: z.object({ startAt: time, startHype: z.number() }),
  newest: z.nullable(deployRowSchema),
  lastSale: z.nullable(saleRefSchema),
});
export type SpotLaunchAuction = z.infer<typeof spotLaunchAuctionSchema>;

/**
 * One slot of 31 hours. `sale` null: no sale in it. `startHype` is computed by the rule (read for the open slot), null
 * when the sale shows the rule did not hold (`offRule`).
 */
const slotSchema = z.object({ startAt: time, endAt: time, startHype: nullableNumber, sale: z.nullable(saleRefSchema), offRule: z.boolean() });
export type SpotSlot = z.infer<typeof slotSchema>;

/**
 * `slots`: the last slots, the oldest first, the open one last. `slotsWithoutSale` counts the ended slots and the open one
 * since the last sale (0 while the open one is sold). `medianSoldAfterMs` is over every sale in HYPE.
 */
export const spotSlotsSchema = z.object({ slotMs: time, floorHype: z.number(), rows: z.array(slotSchema), slotsWithoutSale: count, medianSoldAfterMs: nullableNumber });
export type SpotSlots = z.infer<typeof spotSlotsSchema>;

export const spotLaunchWindowSchema = z.enum(["30d", "90d", "hype", "usdc"]);
/** The last 30 days, the last 90, every sale in HYPE, every sale in USDC. */
export type SpotLaunchWindow = z.infer<typeof spotLaunchWindowSchema>;

/** `atFloor` and `aboveFloor` are HYPE windows only; `free` is the USDC era only. */
const paidWindowSchema = z.object({
  window: spotLaunchWindowSchema,
  sales: count,
  medianPaid: nullableNumber,
  highest: z.nullable(z.object({ paid: z.number(), at: time })),
  totalPaid: z.number(),
  atFloor: z.nullable(count),
  aboveFloor: z.nullable(count),
  free: z.nullable(count),
});
export type SpotPaidWindow = z.infer<typeof paidWindowSchema>;

export const spotPaidSchema = z.object({ floorHype: z.number(), windows: z.array(paidWindowSchema) });
export type SpotPaid = z.infer<typeof spotPaidSchema>;

/**
 * `months`: in HYPE, the slots ENDED that started in the month (at the floor, above it, with no sale); in USDC, the sales
 * of the month and those that paid 0. `hype` is null when the slots cannot be counted.
 */
export const spotMonthsSchema = z.object({
  hype: z.nullable(z.array(z.object({ month: time, ended: count, atFloor: count, aboveFloor: count, noSale: count }))),
  usdc: z.array(z.object({ month: time, sales: count, free: count })),
});
export type SpotMonths = z.infer<typeof spotMonthsSchema>;

/**
 * One band of prices paid. `floor` and `free` hold the sales at `min` (500 HYPE, 0 USDC). A `range` holds the sales from
 * `min` to under `max` (the last one has no `max`); the first range is above `min`, not at it.
 */
const bandSchema = z.object({ kind: z.enum(["floor", "free", "range"]), min: z.number(), max: nullableNumber, sales: count, share: nullableNumber, medianPaid: nullableNumber });
export type SpotBand = z.infer<typeof bandSchema>;

export const spotBandsSchema = z.object({ hype: z.object({ sales: count, bands: z.array(bandSchema) }), usdc: z.object({ sales: count, bands: z.array(bandSchema) }) });
export type SpotBands = z.infer<typeof spotBandsSchema>;

/**
 * `outcomes`: what became of the tokens of the sales of each window, as the market reading shows them now. `tokens` is
 * the three states together; the sales no token is tied to are `unmatched`.
 */
export const spotOutcomesSchema = z.object({
  windows: z.array(z.object({ window: spotLaunchWindowSchema, tokens: count, trading: count, noTrade: count, noPair: count, unmatched: count })),
});
export type SpotOutcomes = z.infer<typeof spotOutcomesSchema>;
export type SpotOutcomeWindow = SpotOutcomes["windows"][number];

export const spotRefusalCauseSchema = z.enum(["unified_account", "auction_completed", "price_too_low", "other"]);
export type SpotRefusalCause = z.infer<typeof spotRefusalCauseSchema>;

/**
 * `refused`: the purchases of a slot among the latest deploy actions, which cover `from` to `to` (not 30 days).
 * `refused` of `attempts` failed; `causes` groups them, the most frequent first.
 */
export const spotRefusedSchema = z.object({
  from: z.nullable(time),
  to: z.nullable(time),
  actions: count,
  attempts: count,
  refused: count,
  causes: z.array(z.object({ cause: spotRefusalCauseSchema, attempts: count })),
});
export type SpotRefused = z.infer<typeof spotRefusedSchema>;

export const spotMaxSupplyReasonSchema = z.enum(["details_unread", "no_details", "placeholder_supply"]);
export type SpotMaxSupplyReason = z.infer<typeof spotMaxSupplyReasonSchema>;

/** A token bought in the last 30 days. `pairs` are their names (`ABC/USDC`). `evmLinked` null: not read. */
const unpairedRowSchema = z.object({
  token: spotTokenRefSchema,
  soldAt: time,
  paidHype: z.number(),
  pairs: z.array(z.string()),
  maxSupply: nullableNumber,
  maxSupplyReason: z.nullable(spotMaxSupplyReasonSchema),
  evmLinked: z.nullable(z.boolean()),
});
export type SpotUnpairedRow = z.infer<typeof unpairedRowSchema>;

/**
 * `unpaired`: the HYPE sales since `since` (30 days), `unmatched` of them with no token. `rows` are the others, those
 * with no pair first. `withoutPair` counts them; `oldestWithoutPairAt` is the sale of the one waiting longest.
 */
export const spotUnpairedSchema = z.object({
  since: time,
  sold: count,
  unmatched: count,
  withoutPair: count,
  oldestWithoutPairAt: z.nullable(time),
  rows: z.array(unpairedRowSchema),
});
export type SpotUnpaired = z.infer<typeof spotUnpairedSchema>;

export const spotCurrencySchema = z.enum(["HYPE", "USDC"]);
export type SpotCurrency = z.infer<typeof spotCurrencySchema>;

export const spotOutcomeSchema = z.enum(["trading", "no_trade", "no_pair"]);
export type SpotOutcome = z.infer<typeof spotOutcomeSchema>;

export const spotSaleVolumeReasonSchema = z.enum(["not_listed", "unmatched", "no_pair", "unpriced_quote", "no_context"]);
export type SpotSaleVolumeReason = z.infer<typeof spotSaleVolumeReasonSchema>;

/**
 * The slot a HYPE sale was made in. `soldAfterMs` from its start. `startHype` is null when the sale does not fit the
 * rule (`offRule`); `ruleHype` is what the rule gives at the instant of the sale.
 */
const saleSlotSchema = z.object({ startAt: time, soldAfterMs: time, startHype: nullableNumber, ruleHype: z.number(), offRule: z.boolean() });
export type SpotSaleSlot = z.infer<typeof saleSlotSchema>;

/**
 * One past sale. `paid` is in `currency`. `deployerName` names a known bridge deployer. `slot` is null for a USDC sale
 * and when the slots cannot be counted. `outcome` is null with no token; `volume24h` 0 is a true zero.
 */
const saleSchema = z.object({
  at: time,
  paid: z.number(),
  currency: spotCurrencySchema,
  token: z.nullable(spotTokenRefSchema),
  tokenReason: z.nullable(spotSaleTokenReasonSchema),
  deployer: z.string(),
  deployerName: z.nullable(z.string()),
  slot: z.nullable(saleSlotSchema),
  outcome: z.nullable(spotOutcomeSchema),
  volume24h: nullableNumber,
  volumeReason: z.nullable(spotSaleVolumeReasonSchema),
});
export type SpotSale = z.infer<typeof saleSchema>;

/** `sales`: every past sale, the latest first. `splitAt`: the instant the auction started to take HYPE. */
export const spotSalesSchema = z.object({ splitAt: time, rows: z.array(saleSchema) });
export type SpotSales = z.infer<typeof spotSalesSchema>;

export const SPOT_LAUNCHES_BLOCK_SCHEMAS = {
  auction: blockSchema(spotLaunchAuctionSchema),
  slots: blockSchema(spotSlotsSchema),
  paid: blockSchema(spotPaidSchema),
  months: blockSchema(spotMonthsSchema),
  bands: blockSchema(spotBandsSchema),
  outcomes: blockSchema(spotOutcomesSchema),
  refused: blockSchema(spotRefusedSchema),
  unpaired: blockSchema(spotUnpairedSchema),
  sales: blockSchema(spotSalesSchema),
};

export const spotLaunchesEnvelopeSchema = z.object({ asOf: time });

/** The `data` of a `GET /spot/launches` answer. */
export interface SpotLaunches {
  asOf: number;
  auction: Block<SpotLaunchAuction>;
  slots: Block<SpotSlots>;
  paid: Block<SpotPaid>;
  months: Block<SpotMonths>;
  bands: Block<SpotBands>;
  outcomes: Block<SpotOutcomes>;
  refused: Block<SpotRefused>;
  unpaired: Block<SpotUnpaired>;
  sales: Block<SpotSales>;
}
