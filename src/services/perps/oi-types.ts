import * as z from "@/lib/zod-mini";
import { hourlyCoverageSchema, hourlyGapSchema } from "./funding-history-types";
import { blockSchema, marketRowSchema, type Block } from "./types";

/**
 * Contract of `GET /perps/oi` and `GET /perps/oi/history`: the front's own copy of the backend schemas
 * (`src/contracts/perps/oi.ts` in the API repo). Money is dollars, a change and a share are fractions (0.012 is
 * 1.2 %), `capUsedPct` is percent, a ratio is a plain number, times are epoch milliseconds, absence is `null`
 * and never 0. Open interest has no direction: nothing here is good or bad. `scripts/check-perps-contract.mjs`
 * parses recorded answers with it.
 *
 * What a figure is made of. The live figures (totals, shares, ratios, the cuts, the concentration, the caps) come
 * from the market snapshot of the moment and cover every tradable market. The changes compare that live figure
 * with the sample the hourly table holds nearest to the moment the change looks back to (`windows` says which
 * hour), so they exist only for the markets the table has history for: every other market's change is `null`,
 * and a group's change says over how many markets it is computed.
 */

/** The three perimeters of the page. */
export type OiScope = "all" | "native" | "hip3";
/** How far back a change looks. */
export type OiWindow = "1h" | "24h" | "7d";
/** The windows of a history request, in hours: 24 h, 7 d, 30 d, 90 d, 1 year. */
export type OiHistoryHours = 24 | 168 | 720 | 2160 | 8760;

const nullableNumber = z.nullable(z.number());
const count = z.int();

/** Which sample a window compares with. */
const windowSampleSchema = z.object({
  /** The hour label of the row the change looks back to. Null when no row is near enough: every change of the window is null. */
  fromHourMs: z.nullable(count),
  /** True when the row is not the one the window normally uses (that hour is missing): the figure is a little less exact. */
  nearest: z.boolean(),
});
export type OiWindowSample = z.infer<typeof windowSampleSchema>;

/** The change of a group's open interest over a window. */
const groupChangeSchema = z.object({
  /** Open interest now over open interest then, minus 1, over the markets that have a figure at both ends. Null when there are none. */
  value: nullableNumber,
  /** Markets that have a figure at both ends: the count the change is computed over. */
  markets: count,
});
export type OiGroupChange = z.infer<typeof groupChangeSchema>;

/** One perimeter of the ribbon. */
const groupSchema = z.object({
  /** Tradable markets of the group. Null for `all` without both sources. */
  markets: z.nullable(count),
  /** Of them, those that have an open interest figure: `oiUsd` is the sum over them. */
  withOi: z.nullable(count),
  oiUsd: nullableNumber,
  /** This group's part of the open interest of every market. Null for `all` (it is the whole). */
  share: nullableNumber,
  volumeUsd: nullableNumber,
  /** 24 h volume over open interest of the group (never an average of the markets' ratios). */
  volumeOverOi: nullableNumber,
  change24h: groupChangeSchema,
  change7d: groupChangeSchema,
});
export type OiGroup = z.infer<typeof groupSchema>;

/** I1: the ribbon. */
export const oiRibbonSchema = z.object({
  all: groupSchema,
  native: z.nullable(groupSchema),
  hip3: z.nullable(groupSchema),
  /** Markets left out of every sum because their open interest is missing. */
  skipped: count,
});
export type OiRibbon = z.infer<typeof oiRibbonSchema>;

/** One DEX. */
const dexRowSchema = z.object({
  /** The DEX's name, `native` for the main one. */
  dex: z.string(),
  /** `Hyperliquid` for the main DEX; null when the caps copy does not list the DEX. */
  fullName: z.nullable(z.string()),
  markets: count,
  oiUsd: nullableNumber,
  share: nullableNumber,
  /** Part of the open interest of the HIP-3 markets; null for the native entry. */
  shareOfHip3: nullableNumber,
  volumeUsd: nullableNumber,
  volumeOverOi: nullableNumber,
  /** Tradable markets of the DEX at their cap; null when the DEX's at-cap list was not read. */
  atCap: z.nullable(z.array(z.string())),
});
export type OiDexRow = z.infer<typeof dexRowSchema>;

/** I2: by DEX, the largest open interest first. */
export const oiByDexSchema = z.object({
  rows: z.array(dexRowSchema),
  /** All the HIP-3 DEXs together; null without a HIP-3 copy. */
  hip3: z.nullable(z.object({ oiUsd: nullableNumber, markets: z.nullable(count) })),
  /** HIP-3 DEXs with at least one tradable market. */
  activeDexes: z.nullable(count),
  haltedDexes: z.nullable(z.array(z.string())),
  haltedMarkets: z.nullable(count),
  /** The HIP-3 DEX with the most open interest and its part of the HIP-3 total. */
  largestHip3: z.nullable(z.object({ dex: z.string(), share: z.number() })),
});
export type OiByDex = z.infer<typeof oiByDexSchema>;

/** One category. */
const categoryRowSchema = z.object({
  /** Lower-case key: `crypto`, `stocks`, ... and `other` for HIP-3 markets the categories copy lists no entry for. */
  key: z.string(),
  markets: count,
  oiUsd: nullableNumber,
  /** The native and the HIP-3 part of `oiUsd`. */
  nativeOiUsd: nullableNumber,
  hip3OiUsd: nullableNumber,
  share: nullableNumber,
  volumeUsd: nullableNumber,
  volumeOverOi: nullableNumber,
});
export type OiCategoryRow = z.infer<typeof categoryRowSchema>;

/** I3: by category, the largest open interest first. */
export const oiByCategorySchema = z.object({
  rows: z.array(categoryRowSchema),
  unclassified: count,
  /** Everything but `crypto`. */
  outsideCrypto: z.object({
    oiUsd: nullableNumber,
    share: nullableNumber,
    largest: z.nullable(z.object({ key: z.string(), oiUsd: z.number() })),
  }),
});
export type OiByCategory = z.infer<typeof oiByCategorySchema>;

const marketRefSchema = z.object({ id: z.string(), oiUsd: z.number(), share: nullableNumber });

/** The `k` largest markets together. */
const cumulativeSchema = z.object({
  k: count,
  oiUsd: z.number(),
  share: nullableNumber,
  native: count,
  hip3: count,
});
export type OiCumulative = z.infer<typeof cumulativeSchema>;

/** One size class of a market's open interest. */
const sizeClassSchema = z.object({
  key: z.string(),
  /** The class holds the markets from this open interest up (and below the next class's floor). */
  minUsd: z.number(),
  markets: count,
  oiUsd: z.number(),
  share: nullableNumber,
});
export type OiSizeClass = z.infer<typeof sizeClassSchema>;

/** I4: how the open interest is spread over the markets that have one. */
export const oiConcentrationSchema = z.object({
  /** Markets with an open interest figure, which every figure below is made of. */
  markets: count,
  totalUsd: z.number(),
  largest: z.nullable(marketRefSchema),
  next: z.nullable(marketRefSchema),
  /** The smallest number of markets that hold at least half of the total. */
  halfOfTotal: z.nullable(count),
  median: nullableNumber,
  cumulative: z.array(cumulativeSchema),
  sizeClasses: z.array(sizeClassSchema),
});
export type OiConcentration = z.infer<typeof oiConcentrationSchema>;

/** One market in a list of movers. */
const moverRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  dex: z.nullable(z.string()),
  oiUsd: z.number(),
  /** The sample the change compares with. */
  oiBeforeUsd: z.number(),
  change: z.number(),
  deltaUsd: z.number(),
});
export type OiMoverRow = z.infer<typeof moverRowSchema>;

/** I5: the markets whose open interest moved most over 24 hours (only markets with history can be in it). */
export const oiMoversSchema = z.object({
  window: z.literal("24h"),
  /** A market needs this much open interest (dollars) at both ends to enter. */
  floorUsd: z.number(),
  /** Markets that entered. */
  eligible: count,
  /** The largest rise first, and the largest fall first. */
  up: z.array(moverRowSchema),
  down: z.array(moverRowSchema),
});
export type OiMovers = z.infer<typeof oiMoversSchema>;

/** One market of the cap list. */
const capRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  dex: z.nullable(z.string()),
  oiUsd: nullableNumber,
  /** Null for a native market: Hyperliquid publishes no cap in dollars for it. */
  capUsd: nullableNumber,
  capUsedPct: nullableNumber,
  /** Cap minus open interest, never under 0. */
  roomUsd: nullableNumber,
  atCap: z.nullable(z.boolean()),
});
export type OiCapRow = z.infer<typeof capRowSchema>;

/** One class of cap used, among the HIP-3 markets that have a cap. */
const capPressureSchema = z.object({
  key: z.string(),
  /** The class holds the markets from this percent of the cap up. */
  minPct: z.number(),
  markets: count,
  oiUsd: z.number(),
});
export type OiCapPressure = z.infer<typeof capPressureSchema>;

/** I6: markets at their open interest cap and how close the others are. */
export const oiAtCapSchema = z.object({
  /** Tradable markets at their cap, over every DEX whose list was read. */
  count,
  /** False when a tradable market belongs to a DEX whose list was not read: `count` is then a lower bound. */
  complete: z.boolean(),
  /** HIP-3 markets that have a cap in dollars, and of them those that have used at least half of it. */
  withCap: count,
  aboveHalf: count,
  /** The markets at their cap (largest open interest first), then the HIP-3 markets closest to theirs. */
  rows: z.array(capRowSchema),
  pressure: z.array(capPressureSchema),
});
export type OiAtCap = z.infer<typeof oiAtCapSchema>;

/** One DEX's ceiling. */
const limitRowSchema = z.object({
  dex: z.string(),
  fullName: z.nullable(z.string()),
  /** The DEX's total open interest cap, dollars. */
  totalOiCapUsd: z.number(),
  /** The DEX's open interest now over that cap, percent. */
  usedPct: nullableNumber,
  oiUsd: nullableNumber,
});
export type OiLimitRow = z.infer<typeof limitRowSchema>;

/** I7: the DEX ceilings. The backend does not read them yet: the block is always `unavailable`. */
export const oiLimitsSchema = z.object({ rows: z.array(limitRowSchema) });
export type OiLimits = z.infer<typeof oiLimitsSchema>;

/** One tradable market. */
export const oiMarketRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  dex: z.nullable(z.string()),
  category: z.nullable(z.string()),
  oiUsd: nullableNumber,
  share: nullableNumber,
  volume24hUsd: nullableNumber,
  volumeOverOi: nullableNumber,
  capUsd: marketRowSchema.shape.capUsd,
  capUsedPct: marketRowSchema.shape.capUsedPct,
  atCap: marketRowSchema.shape.atCap,
  /** Open interest now over the sample of each window, minus 1. Null for a market the hourly table has no history for. */
  chg1h: nullableNumber,
  chg24h: nullableNumber,
  chg7d: nullableNumber,
});
export type OiMarketRow = z.infer<typeof oiMarketRowSchema>;

/** I8: every tradable market, the largest open interest first. */
export const oiMarketsSchema = z.object({ rows: z.array(oiMarketRowSchema) });
export type OiMarkets = z.infer<typeof oiMarketsSchema>;

/** One market's change of open interest in dollars over a window: `positionsUsd + priceUsd = deltaUsd`. */
const splitRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  dex: z.nullable(z.string()),
  /** `(U1 - U0) x P1`: units opened or closed since the sample, at the price now. */
  positionsUsd: z.number(),
  /** `U0 x (P1 - P0)`: the units of the sample, repriced. */
  priceUsd: z.number(),
  deltaUsd: z.number(),
});
export type OiSplitRow = z.infer<typeof splitRowSchema>;

const splitWindowSchema = z.object({
  /** Markets with units and a price at both ends, and the markets of the list left out for the lack of one. */
  compared: count,
  leftOut: count,
  /** Sums over every compared market, not only the rows. */
  positionsUsd: z.number(),
  priceUsd: z.number(),
  /** The largest changes first, by absolute dollar change. */
  rows: z.array(splitRowSchema),
});
export type OiSplitWindow = z.infer<typeof splitWindowSchema>;

/** I9: open interest moved by positions or by price. A window the hourly table has no sample for is null. */
export const oiSplitSchema = z.object({ "1h": z.nullable(splitWindowSchema), "24h": z.nullable(splitWindowSchema), "7d": z.nullable(splitWindowSchema) });
export type OiSplit = z.infer<typeof oiSplitSchema>;

/** The schema of each block of the answer, by name. */
export const OI_BLOCK_SCHEMAS = {
  ribbon: blockSchema(oiRibbonSchema),
  byDex: blockSchema(oiByDexSchema),
  byCategory: blockSchema(oiByCategorySchema),
  concentration: blockSchema(oiConcentrationSchema),
  movers: blockSchema(oiMoversSchema),
  atCap: blockSchema(oiAtCapSchema),
  limits: blockSchema(oiLimitsSchema),
  markets: blockSchema(oiMarketsSchema),
  split: blockSchema(oiSplitSchema),
} as const;

/** The envelope of the answer, outside its blocks. */
export const oiEnvelopeSchema = z.object({
  /** When the backend built this answer. */
  updatedAt: count,
  /** Id of the market snapshot the live figures come from (the `seq` of `GET /perps/markets`). */
  seq: z.nullable(count),
  /** The sample each change looks back to. Every `fromHourMs` is null while the hourly table has none near enough. */
  windows: z.object({ "1h": windowSampleSchema, "24h": windowSampleSchema, "7d": windowSampleSchema }),
});

/**
 * The answer of `GET /perps/oi`. Each block is parsed on its own (see `parseOi`), so a block that drifts shows
 * its panel in error and never takes the page down.
 */
export interface PerpsOi {
  updatedAt: number;
  seq: number | null;
  windows: Record<OiWindow, OiWindowSample>;
  ribbon: Block<OiRibbon>;
  byDex: Block<OiByDex>;
  byCategory: Block<OiByCategory>;
  concentration: Block<OiConcentration>;
  movers: Block<OiMovers>;
  atCap: Block<OiAtCap>;
  limits: Block<OiLimits>;
  markets: Block<OiMarkets>;
  /** Absent from a backend that does not send it yet. */
  split?: Block<OiSplit>;
}

/** The hours of each window of a history, as the switch names them. */
export const OI_HISTORY_HOURS: readonly OiHistoryHours[] = [24, 168, 720, 2160, 8760];

/**
 * One series, as parallel arrays of the same length (one entry per hour, oldest first, the last the latest
 * CLOSED hour). An hour with no figure is `null`, never 0.
 */
export const oiSeriesSchema = z.object({
  /** Hour labels, epoch ms, one hour apart. */
  times: z.array(count),
  /** Open interest in dollars: the sum of the markets of a perimeter, or the market's own. */
  oiUsd: z.array(nullableNumber),
  /** 24 h volume in dollars, summed the same way. */
  volumeUsd: z.array(nullableNumber),
  /** The market's open interest in its own unit; null for a perimeter (units differ per market and cannot be added). */
  oiUnits: z.nullable(z.array(nullableNumber)),
  /** How many markets of the perimeter have an open interest figure that hour; null for one market. */
  markets: z.nullable(z.array(count)),
  /** Missing hours AFTER the first hour that has a figure; the hours before it are not gaps (the table did not exist yet). */
  gaps: z.array(hourlyGapSchema),
  coverage: hourlyCoverageSchema,
});
export type OiSeries = z.infer<typeof oiSeriesSchema>;

/** The envelope of `GET /perps/oi/history`, outside its block. Exactly one of `scope` and `market` is set. */
export const oiHistoryEnvelopeSchema = z.object({
  updatedAt: count,
  scope: z.nullable(z.enum(["all", "native", "hip3"])),
  /** The market as the market list names it (`xyz:SOXL`), whatever case the request used. */
  market: z.nullable(z.string()),
  hours: z.union([z.literal(24), z.literal(168), z.literal(720), z.literal(2160), z.literal(8760)]),
});

/** The answer of `GET /perps/oi/history`: one block, `series`. */
export interface PerpsOiHistory {
  updatedAt: number;
  scope: OiScope | null;
  market: string | null;
  hours: OiHistoryHours;
  series: Block<OiSeries>;
}

/** The schema of the one block of the history answer. */
export const OI_HISTORY_BLOCK_SCHEMA = blockSchema(oiSeriesSchema);

/** What a history request names: a perimeter or one market, and a window. */
export type OiHistoryTarget = { scope: OiScope } | { market: string };
