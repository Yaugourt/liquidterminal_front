/**
 * The front's copy of the contracts of the HYPE section (API repo: `src/contracts/hype/*.ts`): `GET /hype/overview`,
 * `/hype/supply`, `/hype/buybacks` and `/hype/revenue`, one block per panel.
 *
 * Units: dollars (`...Usd`, `usd`), HYPE (`...Hype`, `hype`), fractions for shares and changes, epoch ms for times
 * (`...At`), `YYYY-MM-DD` UTC for days. A figure that cannot be known is null, never 0, and `reasons` says why.
 */
import * as z from "@/lib/zod-mini";

const num = z.number();
const nullableNumber = z.nullable(z.number());
const count = z.int();
const time = z.int();
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));
const nullableDay = z.nullable(day);
const address = z.string().check(z.regex(/^0x[0-9a-f]{40}$/));

/* ---- blocks ---- */

export const hypeStatusSchema = z.enum(["ok", "partial", "stale", "unavailable"]);
export type HypeStatus = z.infer<typeof hypeStatusSchema>;
/** `explorer` is a public block explorer's lists: the panel foot has no name for it (see `useHypePanel`). */
export const hypeSourceSchema = z.enum(["hyperliquid", "hypedexer", "explorer", "liquidterminal"]);
export type HypeSource = z.infer<typeof hypeSourceSchema>;

/** One panel's worth of data: `readAt` is the read of its OLDEST input, `readTo` of its newest. */
export interface HypeBlock<T> {
  status: HypeStatus;
  readAt: number | null;
  readTo: number | null;
  source: HypeSource[];
  reasons: string[];
  data: T | null;
}

function hypeBlock<T extends z.ZodMiniType>(data: T): z.ZodMiniType<HypeBlock<z.infer<T>>> {
  const shape: z.ZodMiniType = z.object({
    status: hypeStatusSchema,
    readAt: z.nullable(time),
    readTo: z.nullable(time),
    source: z.array(hypeSourceSchema),
    reasons: z.array(z.string()),
    data: z.nullable(data),
  });
  return shape.check(
    z.refine(
      (raw) => {
        const block = raw as { status: string; data: unknown };
        return (block.status === "unavailable") === (block.data === null);
      },
      { message: "data is null exactly when the block is unavailable" }
    )
  ) as z.ZodMiniType<HypeBlock<z.infer<T>>>;
}

/** The freshness of the whole page: fresh only when nothing is stale and nothing is unavailable. */
export const hypePageSchema = z.object({
  oldestReadAt: z.nullable(time),
  oldestBlock: z.nullable(z.string()),
  newestReadAt: z.nullable(time),
  stale: z.boolean(),
  staleBlocks: z.array(z.string()),
  partialBlocks: z.array(z.string()),
  unavailableBlocks: z.array(z.string()),
});
export type HypePage = z.infer<typeof hypePageSchema>;

/* ---- pieces several pages share ---- */

export const INCOME_ORIGINS = ["perp", "spot", "hip4", "hip1", "hip3", "priority", "reserve"] as const;
export type IncomeOrigin = (typeof INCOME_ORIGINS)[number];
const originSchema = z.enum(INCOME_ORIGINS);
const originShape = <T extends z.ZodMiniType>(cell: T) => ({ perp: cell, spot: cell, hip1: cell, hip3: cell, hip4: cell, priority: cell, reserve: cell });
/** Dollars by origin; null before the origin's first known day or when it was not read (never 0). */
export const byOriginSchema = z.object(originShape(nullableNumber));
export type ByOrigin = z.infer<typeof byOriginSchema>;

/** An amount of HYPE with its dollars, each day at that day's close. */
export const valuedHypeSchema = z.object({ hype: num, usd: nullableNumber, valuation: z.literal("dayClose"), valuedFrom: nullableDay, valuedTo: nullableDay });
export type ValuedHype = z.infer<typeof valuedHypeSchema>;

const originMetaShape = {
  origin: originSchema,
  family: z.enum(["fees", "auctions", "priority", "reserve"]),
  basis: z.enum(["measured", "estimated"]),
  rule: z.enum(["counted", "paid", "doubledShare", "dayClose", "paidAndDayClose"]),
  state: z.enum(["ok", "stale", "behind", "not_read"]),
  source: hypeSourceSchema,
  readAt: z.nullable(time),
  firstDay: nullableDay,
  lastDay: nullableDay,
};
export const originMetaSchema = z.object(originMetaShape);
export type OriginMeta = z.infer<typeof originMetaSchema>;

/** `totalUsd` contains the reserve payments, `totalExcludingReserveUsd` does not: the page always names which. */
const totalsShape = { measuredUsd: num, measuredExcludingReserveUsd: num, estimatedUsd: num, reserveUsd: num, totalUsd: num, totalExcludingReserveUsd: num };
export const incomeTotalsSchema = z.object(totalsShape);
export type IncomeTotals = z.infer<typeof incomeTotalsSchema>;

const windowKeySchema = z.enum(["lastFullDay", "7d", "30d", "52w", "all"]);
export type IncomeWindowKey = z.infer<typeof windowKeySchema>;
export const incomeWindowSchema = z.object({
  ...totalsShape,
  key: windowKeySchema,
  from: day,
  to: day,
  days: count,
  completeDays: count,
  perDayUsd: nullableNumber,
  perDayExcludingReserveUsd: nullableNumber,
  byOrigin: byOriginSchema,
  hypeAmounts: z.object({ hip1: z.nullable(valuedHypeSchema), hip3: z.nullable(valuedHypeSchema), priority: z.nullable(valuedHypeSchema) }),
});
export type IncomeWindow = z.infer<typeof incomeWindowSchema>;

export const incomeDaySchema = z.object({
  ...totalsShape,
  day,
  byOrigin: byOriginSchema,
  hype: z.object({ hip1: nullableNumber, hip3: nullableNumber, priority: nullableNumber }),
  closeUsd: nullableNumber,
  missing: z.array(originSchema),
});
export type IncomeDay = z.infer<typeof incomeDaySchema>;

const intervalShape = { index: count, from: day, to: day };
/** The reserve yield paid on USDC to the protocol. `next` is always inferred from the past payments, never published. */
export const reserveYieldSchema = z.object({
  payments: z.array(
    z.object({
      paidAt: time,
      day,
      usd: num,
      interval: z.nullable(z.object({ ...intervalShape, dueDay: day })),
      sentToFund: z.nullable(z.object({ at: time, usd: num })),
    })
  ),
  paidInAllUsd: num,
  sentNextDay: z.object({ count, of: count }),
  daysSinceLast: z.nullable(count),
  next: z.object({
    expectedDay: day,
    basis: z.literal("inferredFromPastPayments"),
    interval: z.object(intervalShape),
    overdue: z.boolean(),
    paymentsMatchingRule: count,
    paymentsSeen: count,
    rule: z.object({ firstDate: day, intervalDates: count, payoutLagDays: count }),
  }),
});
export type ReserveYield = z.infer<typeof reserveYieldSchema>;

const stakingShape = {
  stakedHype: num,
  /** Of the TOTAL supply, never of the circulating one. */
  shareOfTotalSupply: nullableNumber,
  validators: z.object({ active: count, jailed: count, inactive: count, total: count }),
  rewardYearEstimate: nullableNumber,
  top5ShareOfActiveStake: nullableNumber,
};
export const stakingSchema = z.object(stakingShape);
export type Staking = z.infer<typeof stakingSchema>;

/* ---- GET /hype/overview ---- */

export const hypeGlanceSchema = z.object({
  priceUsd: num,
  change24h: nullableNumber,
  marketCapUsd: num,
  circulatingHype: num,
  fullyDilutedUsd: nullableNumber,
  maxSupplyHype: nullableNumber,
  totalSupplyHype: num,
  spotVolume24h: z.object({ totalUsd: num, usdcPairUsd: num, usdcPairShare: nullableNumber, otherPairs: z.object({ count, usd: num, share: nullableNumber }) }),
  staked: z.nullable(z.object({ hype: num, shareOfTotalSupply: nullableNumber })),
});
export type HypeGlance = z.infer<typeof hypeGlanceSchema>;

const closes = z.array(nullableNumber);
export const hypePriceSchema = z.object({
  lastFullDay: day,
  lastCloseUsd: num,
  highestClose: z.object({ day, usd: num }),
  fromHighestClose: num,
  closes: z.object({ days: z.array(day), hype: closes, btc: closes, eth: closes, sol: closes }),
  /** The rest of the HYPE/USDC candle of the same `days`: null for a day without it. An older answer has none of it. */
  candles: z.optional(z.object({ high: closes, low: closes, volumeHype: closes })),
});
export type HypePrice = z.infer<typeof hypePriceSchema>;

export const hypeSupplyPartsSchema = z.object({
  maxSupplyHype: num,
  parts: z.array(
    z.object({ key: z.enum(["circulating", "emissionsReserve", "nonCirculatingAddress", "heldByAssistanceFund", "burnAddresses", "removedFromMaxSupply"]), hype: num, shareOfMax: num })
  ),
});
export type HypeSupplyParts = z.infer<typeof hypeSupplyPartsSchema>;

export const otherTokensSchema = z.object({ count, valued: count, valueUsd: num, shareOfValue: nullableNumber });
export type OtherTokens = z.infer<typeof otherTokensSchema>;
export const averageEntrySchema = z.object({ usd: num, basis: z.literal("computedByHyperliquid"), costBasisUsd: num });
export type AverageEntry = z.infer<typeof averageEntrySchema>;
export const fundBarSchema = z.object({ day, usd: num, hype: num, fills: count, readAt: time });
export type FundBar = z.infer<typeof fundBarSchema>;

export const hypeFundSchema = z.object({
  heldHype: num,
  shareOfMaxSupply: nullableNumber,
  valueUsd: nullableNumber,
  otherTokens: z.nullable(otherTokensSchema),
  averageEntry: z.nullable(averageEntrySchema),
  buybacks: z.nullable(
    z.object({ from: day, to: day, meanDayUsd: nullableNumber, daysRead: count, daysExpected: count, days: z.array(fundBarSchema), missingDays: z.array(day), today: z.nullable(fundBarSchema) })
  ),
});
export type HypeFund = z.infer<typeof hypeFundSchema>;

export const hypeOverviewIncomeSchema = z.object({ lastDay: day, windows: z.array(incomeWindowSchema), days: z.array(incomeDaySchema), origins: z.array(originMetaSchema) });
export type HypeOverviewIncome = z.infer<typeof hypeOverviewIncomeSchema>;
export const hypeHoldersCountSchema = z.object({ holders: count, heldHype: num });
export type HypeHoldersCount = z.infer<typeof hypeHoldersCountSchema>;

export const HYPE_OVERVIEW_BLOCKS = {
  glance: hypeBlock(hypeGlanceSchema),
  price: hypeBlock(hypePriceSchema),
  supplyParts: hypeBlock(hypeSupplyPartsSchema),
  fund: hypeBlock(hypeFundSchema),
  income: hypeBlock(hypeOverviewIncomeSchema),
  staking: hypeBlock(stakingSchema),
  holders: hypeBlock(hypeHoldersCountSchema),
  reserveYield: hypeBlock(reserveYieldSchema),
} as const;

/* ---- GET /hype/supply ---- */

export const supplyGlanceSchema = z.object({
  circulatingHype: num,
  circulatingShareOfMax: num,
  totalHype: num,
  totalShareOfMax: num,
  maxHype: num,
  emissionsReserveHype: num,
  emissionsReserveShareOfMax: num,
  removedFromMaxHype: num,
  removedShareOfMax: num,
  systemAddress: z.nullable(z.object({ address, hype: num, shareOfCirculating: nullableNumber, readAt: time })),
});
export type SupplyGlance = z.infer<typeof supplyGlanceSchema>;

export const supplyWalkSchema = z.object({
  rows: z.array(
    z.object({
      key: z.enum(["max", "removedFromMaxSupply", "total", "emissionsReserve", "nonCirculatingAddress", "heldByAssistanceFund", "zeroAddress", "deadAddress", "otherNonCirculating", "circulating"]),
      sign: z.enum(["start", "minus", "subtotal", "result"]),
      hype: num,
      shareOfMax: num,
      address: z.nullable(address),
    })
  ),
  residualHype: num,
});
export type SupplyWalk = z.infer<typeof supplyWalkSchema>;

export const supplyValuesSchema = z.object({
  priceUsd: num,
  priceReadAt: time,
  rows: z.array(z.object({ key: z.enum(["max", "total", "circulating", "staked", "heldByAssistanceFund", "emissionsReserve"]), hype: num, usd: num })),
});
export type SupplyValues = z.infer<typeof supplyValuesSchema>;

const delegated = z.nullable(z.object({ address, hype: num, readAt: time }));
export const supplyStakingSchema = z.object({ ...stakingShape, nonCirculatingAddressDelegated: delegated, assistanceFundDelegated: delegated });
export type SupplyStaking = z.infer<typeof supplyStakingSchema>;

export const supplyGenesisSchema = z.object({
  recipients: count,
  totalHype: num,
  shareOfMax: num,
  largest: z.array(z.object({ address, hype: num, shareOfMax: num })),
  largestTotal: z.object({ hype: num, shareOfMax: num }),
  others: z.object({ recipients: count, hype: num, shareOfMax: num }),
});
export type SupplyGenesis = z.infer<typeof supplyGenesisSchema>;

export const supplyCohortsSchema = z.object({
  holders: count,
  heldHype: num,
  cohorts: z.array(z.object({ key: z.enum(["whale", "shark", "dolphin", "fish", "shrimp"]), minHype: num, holders: count, hype: num, shareOfHeld: num, systemAddresses: count })),
  reconciliation: z.nullable(z.object({ totalHype: num, emissionsReserveHype: num, heldByAddressesHype: num, gapHype: num, gapReason: z.string(), supplyReadAt: time, holdersReadAt: time })),
});
export type SupplyCohorts = z.infer<typeof supplyCohortsSchema>;

export const supplyTopHoldersSchema = z.object({
  rows: z.array(z.object({ rank: count, address, role: z.nullable(z.enum(["hyperEvmSystemAddress", "assistanceFund"])), hype: num, stakedHype: num, shareOfMax: nullableNumber })),
});
export type SupplyTopHolders = z.infer<typeof supplyTopHoldersSchema>;

const curveSchema = z.object({ holders: count, hype: num, points: z.array(z.object({ rank: count, hype: num, share: num })) });
/** What the largest addresses hold together, rank by rank: every address, then without the ones of `leftOut` (HyperEVM, the fund, the address that does not circulate). */
export const supplyConcentrationSchema = z.object({ all: curveSchema, others: curveSchema, leftOut: z.array(z.object({ address, hype: num })) });
export type SupplyConcentration = z.infer<typeof supplyConcentrationSchema>;

const launchStateSchema = z.object({ wallets: count, launchHype: num });
/** What is left of a launch balance: `none` under 1 %, `part` under 90 %, `same` 90 % to 110 %, `more` over. */
const launchStatesSchema = z.object({ none: launchStateSchema, part: launchStateSchema, same: launchStateSchema, more: launchStateSchema });
/** What the wallets of the launch hold today on HyperCore, spot and staked. MOVED IS NOT SOLD: HYPE sent to HyperEVM or to another wallet of the same person reads as gone. */
export const supplyLaunchSchema = z.object({
  recipients: count,
  checked: count,
  leftOut: z.array(z.object({ address, launchHype: num })),
  classes: z.array(z.object({ minHype: num, wallets: count, launchHype: num, hype: num, stakedHype: num, states: launchStatesSchema })),
  totals: z.object({ launchHype: num, hype: num, stakedHype: num, states: launchStatesSchema }),
  largestNow: z.nullable(z.object({ address, launchHype: num, hype: num })),
  tokenReadAt: time,
});
export type SupplyLaunch = z.infer<typeof supplyLaunchSchema>;

/** The fund's buys by day beside an ESTIMATE of one day of staking rewards, at the rate of the reading: the past rates are not kept. */
export const supplyBuysVsRewardsSchema = z.object({
  from: day,
  to: day,
  days: z.array(z.object({ day, boughtHype: num })),
  missingDays: z.array(day),
  meanBoughtHype: num,
  rewards: z.object({ perDayHype: num, outsidePerDayHype: nullableNumber, activeStakeHype: num, rewardYearEstimate: num, readAt: time }),
});
export type SupplyBuysVsRewards = z.infer<typeof supplyBuysVsRewardsSchema>;

export const HYPE_SUPPLY_BLOCKS = {
  glance: hypeBlock(supplyGlanceSchema),
  walk: hypeBlock(supplyWalkSchema),
  values: hypeBlock(supplyValuesSchema),
  staking: hypeBlock(supplyStakingSchema),
  genesis: hypeBlock(supplyGenesisSchema),
  cohorts: hypeBlock(supplyCohortsSchema),
  topHolders: hypeBlock(supplyTopHoldersSchema),
  concentration: hypeBlock(supplyConcentrationSchema),
  launch: hypeBlock(supplyLaunchSchema),
  buysVsRewards: hypeBlock(supplyBuysVsRewardsSchema),
} as const;

/* ---- GET /hype/buybacks ---- */

export const buybacksGlanceSchema = z.object({
  address,
  heldHype: num,
  shareOfMaxSupply: nullableNumber,
  priceUsd: nullableNumber,
  valueUsd: nullableNumber,
  averageEntry: z.nullable(averageEntrySchema),
  unrealisedUsd: nullableNumber,
  otherTokens: z.nullable(otherTokensSchema),
  bought: z.nullable(z.object({ from: day, to: day, daysRead: count, daysExpected: count, usd: num, hype: num, averagePriceUsd: nullableNumber })),
  today: z.nullable(z.object({ day, usd: num, hype: num, fills: count, averagePriceUsd: nullableNumber, readAt: time, lastFillAt: z.nullable(time) })),
});
export type BuybacksGlance = z.infer<typeof buybacksGlanceSchema>;

export const buybackDaySchema = z.object({
  day,
  usd: num,
  hype: num,
  fills: count,
  averagePriceUsd: nullableNumber,
  firstFillAt: z.nullable(time),
  lastFillAt: z.nullable(time),
  source: z.enum(["hyperliquid", "hypedexer"]),
  readAt: time,
});
export type BuybackDay = z.infer<typeof buybackDaySchema>;

const dayPrice = z.nullable(z.object({ day, usd: num }));
export const buybackWindowSchema = z.object({
  key: z.enum(["7d", "30d", "all"]),
  from: day,
  to: day,
  daysExpected: count,
  daysRead: count,
  totalUsd: num,
  totalHype: num,
  averagePriceUsd: nullableNumber,
  meanDayUsd: nullableNumber,
  meanDayWithoutLargestUsd: nullableNumber,
  medianDayUsd: nullableNumber,
  meanDayHype: nullableNumber,
  medianDayHype: nullableNumber,
  largestDay: z.nullable(z.object({ day, usd: num, hype: num })),
  lowestPriceDay: dayPrice,
  highestPriceDay: dayPrice,
});
export type BuybackWindow = z.infer<typeof buybackWindowSchema>;

export const buybackDaysSchema = z.object({
  days: z.array(buybackDaySchema),
  missing: z.array(z.object({ from: day, to: day, days: count, reason: z.string() })),
  unverifiedDays: z.array(z.object({ day, fills: count, hype: num, usd: num })),
  coverage: z.object({ from: day, to: day, daysExpected: count, daysRead: count }),
  windows: z.array(buybackWindowSchema),
  history: z.object({ state: z.enum(["off", "running", "done"]), from: day }),
});
export type BuybackDays = z.infer<typeof buybackDaysSchema>;

export const buybackPaceSchema = z.object({
  windows: z.array(
    z.object({
      key: z.enum(["24h", "7d", "30d"]),
      from: time,
      closedHours: count,
      hoursNotRead: count,
      meanHourUsd: nullableNumber,
      busiestHour: z.nullable(z.object({ at: time, usd: num, hype: num, fills: count })),
      hoursWithoutBuy: count,
    })
  ),
  hours: z.array(z.object({ at: time, usd: num, hype: num, fills: count, inProgress: z.boolean() })),
});
export type BuybackPace = z.infer<typeof buybackPaceSchema>;

export const buybacksBesideIncomeSchema = z.object({
  days: z.array(z.object({ day, boughtUsd: num, measuredExcludingReserveUsd: num, estimatedUsd: num, reserveUsd: num })),
  totals: z.object({ days: count, boughtUsd: num, incomeUsd: num, incomeExcludingReserveUsd: num, measuredUsd: num, estimatedUsd: num, reserveUsd: num }),
  daysLeftOut: z.array(day),
});
export type BuybacksBesideIncome = z.infer<typeof buybacksBesideIncomeSchema>;

/** What the fund bought over the HYPE traded on HYPE/USDC, by full UTC day, 90 days at most. Both sides are in HYPE. */
export const buybacksShareOfVolumeSchema = z.object({
  pair: z.literal("HYPE/USDC"),
  from: day,
  to: day,
  days: z.array(z.object({ day, boughtHype: num, volumeHype: num, share: num })),
  /** The buys or the volume of these days are not known: gaps, never zeros. */
  daysLeftOut: z.array(day),
  totals: z.object({ days: count, boughtHype: num, volumeHype: num, share: num }),
  medianShare: num,
  highest: z.object({ day, share: num }),
  lowest: z.object({ day, share: num }),
});
export type BuybacksShareOfVolume = z.infer<typeof buybacksShareOfVolumeSchema>;

export const buybackExecutionsSchema = z.object({
  windows: z.array(
    z.object({
      key: z.enum(["7d", "30d"]),
      from: day,
      to: day,
      daysRead: count,
      daysExpected: count,
      fills: count,
      medianSizeHype: nullableNumber,
      largest: z.nullable(z.object({ hype: num, usd: num })),
      medianGapMs: nullableNumber,
      longestPauseMs: nullableNumber,
      sizeClasses: z.array(z.object({ key: z.enum(["lt1", "1to10", "10to50", "50to100", "gte100"]), fills: count, hype: num, shareOfHype: nullableNumber, averagePriceUsd: nullableNumber })),
    })
  ),
});
export type BuybackExecutions = z.infer<typeof buybackExecutionsSchema>;

export const buybackLatestSchema = z.object({ fills: z.array(z.object({ at: time, hype: num, priceUsd: num, usd: num })) });
export type BuybackLatest = z.infer<typeof buybackLatestSchema>;

/** What the fund paid beside the prices of the day on HYPE/USDC, by UTC day read whole, oldest first. */
export const buybackPricesSchema = z.object({
  pair: z.literal("HYPE/USDC"),
  days: z.array(z.object({ day, boughtHype: num, boughtUsd: num, averagePriceUsd: num, highUsd: num, lowUsd: num, closeUsd: num, change: nullableNumber })),
  daysLeftOut: z.array(day),
  /** Mean place of the average price between the day's lowest (0) and highest (1), each day counting once. */
  meanPlaceInRange: nullableNumber,
});
export type BuybackPrices = z.infer<typeof buybackPricesSchema>;

export const HYPE_BUYBACKS_BLOCKS = {
  glance: hypeBlock(buybacksGlanceSchema),
  days: hypeBlock(buybackDaysSchema),
  shareOfVolume: hypeBlock(buybacksShareOfVolumeSchema),
  pace: hypeBlock(buybackPaceSchema),
  besideIncome: hypeBlock(buybacksBesideIncomeSchema),
  executions: hypeBlock(buybackExecutionsSchema),
  latest: hypeBlock(buybackLatestSchema),
  prices: hypeBlock(buybackPricesSchema),
} as const;

/* ---- GET /hype/revenue ---- */

export const revenueWindowsSchema = z.object({ lastDay: day, windows: z.array(incomeWindowSchema), origins: z.array(originMetaSchema) });
export type RevenueWindows = z.infer<typeof revenueWindowsSchema>;

const dayUsd = z.nullable(z.object({ day, usd: num }));
const column = z.array(nullableNumber);
const revenueDailyShape = z.object({
  days: z.array(day),
  usd: z.object(originShape(column)),
  hype: z.object({ hip1: column, hip3: column, priority: column }),
  closeUsd: column,
  /** The day's range of BTC: highest less lowest price over the lowest. An older answer has none of it. */
  btcRange: z.optional(column),
  measured: column,
  estimated: column,
  total: column,
  totalExcludingReserve: column,
  incompleteDays: z.array(z.object({ day, missing: z.array(originSchema) })),
  stats: z.array(
    z.object({
      key: windowKeySchema,
      completeDays: count,
      meanUsd: nullableNumber,
      meanExcludingReserveUsd: nullableNumber,
      medianExcludingReserveUsd: nullableNumber,
      lowestExcludingReserve: dayUsd,
      highestExcludingReserve: dayUsd,
    })
  ),
});
export type RevenueDaily = z.infer<typeof revenueDailyShape>;
export const revenueDailySchema = revenueDailyShape.check(
  z.refine((raw) => {
    const d = raw as RevenueDaily;
    return [...Object.values(d.usd), ...Object.values(d.hype), d.closeUsd, ...(d.btcRange ? [d.btcRange] : []), d.measured, d.estimated, d.total, d.totalExcludingReserve].every((values) => values.length === d.days.length);
  }, { message: "every column has one value per day" })
);

export const revenueStatementSchema = z.object({
  windows: z.array(z.object({ key: windowKeySchema, from: day, to: day, days: count })),
  rows: z.array(
    z.object({ ...originMetaShape, cells: z.array(z.object({ key: windowKeySchema, usd: nullableNumber, share: nullableNumber, hype: z.nullable(valuedHypeSchema), reason: z.nullable(z.string()) })) })
  ),
  totals: z.array(z.object({ ...totalsShape, key: windowKeySchema })),
});
export type RevenueStatement = z.infer<typeof revenueStatementSchema>;

export const revenueQuartersSchema = z.object({
  quarters: z.array(z.object({ ...totalsShape, quarter: z.string(), from: day, to: day, whole: z.boolean(), days: count, completeDays: count, byOrigin: byOriginSchema })),
});
export type RevenueQuarters = z.infer<typeof revenueQuartersSchema>;

export const revenueRecipientsSchema = z.object({
  from: day,
  to: day,
  daysRead: count,
  daysExpected: count,
  rows: z.array(
    z.object({
      key: z.enum(["assistanceFund", "burnedPriority", "hlpVault", "deployers"]),
      hype: nullableNumber,
      usd: nullableNumber,
      valuation: z.nullable(z.enum(["paid", "dayClose"])),
      reason: z.nullable(z.string()),
    })
  ),
});
export type RevenueRecipients = z.infer<typeof revenueRecipientsSchema>;

export const HYPE_REVENUE_BLOCKS = {
  windows: hypeBlock(revenueWindowsSchema),
  daily: hypeBlock(revenueDailySchema),
  statement: hypeBlock(revenueStatementSchema),
  quarters: hypeBlock(revenueQuartersSchema),
  recipients: hypeBlock(revenueRecipientsSchema),
  reserveYield: hypeBlock(reserveYieldSchema),
} as const;

/* ---- what the parser hands the pages ---- */

/** The blocks of a page, typed from its table of schemas. */
export type BlocksOf<S> = { [K in keyof S]: S[K] extends z.ZodMiniType<infer B> ? B : never };
export type HypeAnswer<S> = { page: HypePage } & BlocksOf<S>;
export type HypeOverview = HypeAnswer<typeof HYPE_OVERVIEW_BLOCKS>;
export type HypeSupply = HypeAnswer<typeof HYPE_SUPPLY_BLOCKS>;
export type HypeBuybacks = HypeAnswer<typeof HYPE_BUYBACKS_BLOCKS>;
export type HypeRevenue = HypeAnswer<typeof HYPE_REVENUE_BLOCKS>;
