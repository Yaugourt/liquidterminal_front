/**
 * The front's copy of the contracts of the Stablecoins section (API repo: `src/contracts/stable/*.ts`): `GET /stablecoins/overview`,
 * `/supply`, `/peg`, `/flows`, `/reserve-yield` and `/stablecoin?symbol=`, one block per panel, and `/flows/history`, one
 * block alone.
 *
 * Units: dollars (`...Usd`; one unit of a counted stablecoin is one dollar in the totals), fractions for shares and changes,
 * basis points (`...Bp`), epoch ms for times, `YYYY-MM-DD` for UTC days. A figure that cannot be known is null, never 0, and
 * a code says why. No date is a constant: a figure is live, or `stale` with the time of its last reading.
 */
import * as z from "@/lib/zod-mini";

const num = z.number();
const nullableNumber = z.nullable(num);
const count = z.int();
const nullableCount = z.nullable(count);
const time = z.int();
const nullableTime = z.nullable(time);
const text = z.string();
const nullableText = z.nullable(text);
const flag = z.boolean();
const address = z.string().check(z.regex(/^0x[0-9a-f]{40}$/));
const day = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/));

export const COUNTED_SYMBOLS = ["USDC", "USDT0", "USDE"] as const;
export type CountedSymbol = (typeof COUNTED_SYMBOLS)[number];
const countedSymbol = z.enum(COUNTED_SYMBOLS);
/** The two whose supply on HyperCore can be read; USDC is counted by its reserve. */
const supplySymbol = z.enum(["USDT0", "USDE"]);
export type SupplySymbol = z.infer<typeof supplySymbol>;
const basis = z.enum(["reserve", "realSupply"]);

/* ---- blocks ---- */

export const stableStatusSchema = z.enum(["ok", "partial", "stale", "unavailable"]);
export type StableStatus = z.infer<typeof stableStatusSchema>;

/** One panel's worth of data: `readAt` is the read of its OLDEST input, `readTo` of its newest; both null when nothing was read. */
export interface StableBlock<T> {
  status: StableStatus;
  readAt: number | null;
  readTo: number | null;
  reasons: string[];
  data: T | null;
}

function block<T extends z.ZodMiniType>(data: T): z.ZodMiniType<StableBlock<z.infer<T>>> {
  const shape: z.ZodMiniType = z.object({ status: stableStatusSchema, readAt: nullableTime, readTo: nullableTime, reasons: z.array(text), data: z.nullable(data) });
  return shape.check(
    z.refine(
      (raw) => {
        const one = raw as { status: string; data: unknown };
        return (one.status === "unavailable") === (one.data === null);
      },
      { message: "data is null exactly when the block is unavailable" }
    )
  ) as z.ZodMiniType<StableBlock<z.infer<T>>>;
}

/** The freshness of the whole page. */
export const stablePageSchema = z.object({
  oldestReadAt: nullableTime,
  oldestBlock: nullableText,
  newestReadAt: nullableTime,
  stale: flag,
  staleBlocks: z.array(text),
  partialBlocks: z.array(text),
  unavailableBlocks: z.array(text),
});
export type StablePage = z.infer<typeof stablePageSchema>;

/* ---- dollars counted ---- */

const countedSchema = z.object({
  totalUsd: num,
  /** `proved` is null for USDC: the proof by the system address does not exist for it. */
  parts: z.array(z.object({ symbol: countedSymbol, basis, usd: num, shareOfTotal: nullableNumber, proved: z.nullable(flag) })),
  others: z.object({ usd: num, shareOfTotal: nullableNumber }),
  stablecoins: z.object({ counted: count, listed: count, notCounted: count }),
});
export type Counted = z.infer<typeof countedSchema>;

/* ---- the USDC reserve ---- */

const accountAmount = z.object({ address, usd: num, shareOfReserve: nullableNumber });
/** The reserve less the USDC of the spot balances, both of the same moment: `reserveUsd` is the reserve of THAT moment. Inferred. */
const outsideSpotSchema = z.object({ usd: num, spotUsd: num, reserveUsd: num, spotReadAt: time, reserveReadAt: time, basis: z.literal("inferred") });
export type OutsideSpot = z.infer<typeof outsideSpotSchema>;
const reserveShape = {
  usd: num,
  treasury: accountAmount,
  linkedContract: accountAmount,
  ratio: nullableNumber,
  erc20: z.object({ contract: address, supplyUsd: num, reserveShareOfErc20: nullableNumber, outsideReserveUsd: num, outsideReserveShareOfErc20: nullableNumber }),
  block: z.object({ number: count, at: time }),
  outsideSpot: z.nullable(outsideSpotSchema),
  outsideSpotReason: nullableText,
};
const reserveSchema = z.object(reserveShape);
export type Reserve = z.infer<typeof reserveSchema>;

/* ---- the real supply of USDT0 and USDE ---- */

const realSupplySchema = z.object({
  symbol: supplySymbol,
  units: num,
  declaredMaximum: nullableNumber,
  declaredMaximumReason: nullableText,
  /** The accounts taken off the maximum. Their amounts are placeholders and are not given. */
  takenOff: z.array(z.object({ address, role: z.enum(["systemAddress", "genesisHolder"]) })),
  proof: z.object({ onHyperEvmUnits: num, differenceUnits: num, toleranceUnits: num, result: z.enum(["matches", "matchesWithin", "differs"]), withinUnits: count }),
  erc20: z.object({ contract: address, supplyUnits: num, freeUnits: num, freeShareOfErc20: nullableNumber, systemShareOfErc20: nullableNumber }),
});
export type RealSupply = z.infer<typeof realSupplySchema>;

/* ---- daily series ---- */

const dayValue = z.object({ day, value: num });
/** `peak` is the highest DAY of the window, at every screen width. */
const seriesWindowSchema = z.object({ from: dayValue, to: dayValue, change: num, changeShare: nullableNumber, peak: dayValue, fromPeakShare: num, daysWithoutReading: count });
export type SeriesWindow = z.infer<typeof seriesWindowSchema>;
const dailyHistorySchema = z.object({
  /** UTC day of `values[0]`; then one value a day, null for a day without a reading (a gap, never bridged). */
  from: day,
  values: z.array(nullableNumber),
  lastAt: time,
  /** Against the last reading of the day before, at `at`: not 24 hours. */
  sincePreviousDay: z.nullable(z.object({ change: num, changeShare: nullableNumber, at: time })),
  windows: z.object({ d30: z.nullable(seriesWindowSchema), d90: z.nullable(seriesWindowSchema), y1: z.nullable(seriesWindowSchema), all: z.nullable(seriesWindowSchema) }),
});
export type DailyHistory = z.infer<typeof dailyHistorySchema>;
export type HistoryWindowId = keyof DailyHistory["windows"];

/* ---- order books ---- */

/** `floor`: the 20 levels read stop inside the band. `notDecided`: a floor under the requirement. */
const depthBandSchema = z.object({ usd: num, floor: flag, requirement: z.enum(["met", "below", "notDecided"]) });
export type DepthBand = z.infer<typeof depthBandSchema>;
const twoSides = z.object({ requiredUsd: num, bid: depthBandSchema, ask: depthBandSchema });
export type DepthSides = z.infer<typeof twoSides>;
const orderCostSchema = z.object({ orderUsd: num, bp: nullableNumber, reason: nullableText });
export type OrderCost = z.infer<typeof orderCostSchema>;
const bookShape = {
  coin: text,
  bookAt: time,
  bid: nullableNumber,
  ask: nullableNumber,
  mid: nullableNumber,
  midReason: nullableText,
  gapBp: nullableNumber,
  spreadBp: nullableNumber,
  within20bp: twoSides,
  within100bp: twoSides,
  sell: z.array(orderCostSchema),
  buy: z.array(orderCostSchema),
  levels: z.object({ bids: count, asks: count }),
  endsAtBp: z.object({ bid: nullableNumber, ask: nullableNumber }),
};
export const bookFiguresSchema = z.object(bookShape);
export type BookFigures = z.infer<typeof bookFiguresSchema>;

/* ---- deviation of the closes from $1 ---- */

const deviationPoint = z.object({ at: time, gapBp: num, usd: num, trades: count });
const deviationWindowSchema = z.object({
  from: time,
  to: time,
  slots: count,
  traded: count,
  counted: count,
  notCounted: count,
  withoutTrade: count,
  beyond20bp: count,
  beyond100bp: count,
  largestCounted: z.nullable(deviationPoint),
  largestAny: z.nullable(deviationPoint),
  volumeUsd: num,
  trades: count,
  medianTrades: nullableNumber,
});
export type DeviationWindow = z.infer<typeof deviationWindowSchema>;
export const HISTORY_RANGES = ["7d", "14d", "30d", "90d", "all"] as const;
const historyRange = z.enum(HISTORY_RANGES);
export type HistoryRange = z.infer<typeof historyRange>;
const nullableDeviationWindow = z.nullable(deviationWindowSchema);
const deviationSchema = z.object({
  symbol: supplySymbol,
  countedFrom: z.object({ trades: count, usd: num }),
  windows: z.object({ "7d": nullableDeviationWindow, "14d": nullableDeviationWindow, "30d": nullableDeviationWindow, "90d": nullableDeviationWindow, all: nullableDeviationWindow }),
  /** `[bucket start, gap to $1 in bp, dollars traded, trades]`, oldest first; a missing bucket had no trade. */
  series: z.object({ range: historyRange, step: z.enum(["hour", "day"]), points: z.array(z.tuple([time, num, num, count])) }),
});
export type Deviation = z.infer<typeof deviationSchema>;

/* ---- the reserve yield ---- */

const intervalShape = { index: count, from: day, to: day };
const paymentSchema = z.object({
  paidAt: time,
  day,
  usd: num,
  payer: z.nullable(address),
  hash: nullableText,
  interval: z.nullable(z.object({ ...intervalShape, dueDay: day })),
  sentToFund: z.nullable(z.object({ at: time, usd: num, nextDay: flag })),
  keptUsd: nullableNumber,
});
export type Payment = z.infer<typeof paymentSchema>;
/** `late`: the expected day is over and no payment was seen. The schedule is inferred from the payments seen. */
const nextPaymentSchema = z.object({
  expectedDay: day,
  state: z.enum(["expected", "late"]),
  interval: z.object(intervalShape),
  basis: z.literal("inferredFromPastPayments"),
  rule: z.object({ firstDate: day, intervalDates: count, payoutLagDays: count }),
  paymentsOnExpectedDay: count,
  paymentsSeen: count,
});
export type NextPayment = z.infer<typeof nextPaymentSchema>;
const reserveYieldShape = { payments: z.array(paymentSchema), paidInAllUsd: num, sentToFundUsd: num, sentNextDay: z.object({ count, of: count }), next: nextPaymentSchema };
const reserveYieldSchema = z.object(reserveYieldShape);
export type ReserveYield = z.infer<typeof reserveYieldSchema>;

/* ---- roles and holders ---- */

const hip3UseShape = { markets: count, liveMarkets: count, volumeUsd: num, openInterestUsd: num };
const roleShape = {
  symbol: countedSymbol,
  pairs: count,
  activePairs: count,
  volumeUsd: num,
  shareOfSpotVolume: nullableNumber,
  hip3: z.nullable(z.object({ dexs: count, ...hip3UseShape })),
  reserveYieldPayments: nullableCount,
};
const roleSchema = z.object(roleShape);
export type Role = z.infer<typeof roleSchema>;

const topHoldersSchema = z.object({
  symbol: supplySymbol,
  setAside: z.array(address),
  /** `shareOfRowsShown`: of the rows shown, NOT of the supply or of all the holders. */
  rows: z.array(z.object({ address, units: num, shareOfRowsShown: nullableNumber })),
  rowsUnits: num,
  rowsShareOfSpotBalances: nullableNumber,
  holders: count,
});
export type TopHolders = z.infer<typeof topHoldersSchema>;

/* ---- USDC over the HyperEVM route ---- */

const creditedShape = { window: z.object({ from: time, to: time, hours: count }), usd: num, credits: count };
const notRead = z.object({ withdrawals: text, netFlow: text, mintsAndBurns: text });
const creditedSchema = z.object({ ...creditedShape, notRead });
export type Credited = z.infer<typeof creditedSchema>;

/* ---- GET /stablecoins/overview ---- */

const overviewRowSchema = z.object({
  symbol: countedSymbol,
  basis,
  contract: address,
  supplyUsd: nullableNumber,
  price: nullableNumber,
  gapBp: nullableNumber,
  volume24hUsd: nullableNumber,
  priceReason: nullableText,
  holders: nullableCount,
  onSpotUnits: nullableNumber,
});
export type OverviewRow = z.infer<typeof overviewRowSchema>;
const overviewHistorySchema = z.object({ usdc: dailyHistorySchema, others: dailyHistorySchema });
export type OverviewHistory = z.infer<typeof overviewHistorySchema>;
const overviewBookSchema = z.object({ ...bookShape, symbol: supplySymbol });
export type OverviewBook = z.infer<typeof overviewBookSchema>;
export const STABLE_OVERVIEW_BLOCKS = {
  counted: block(countedSchema),
  history: block(overviewHistorySchema),
  reserve: block(reserveSchema),
  table: block(z.object({ rows: z.array(overviewRowSchema) })),
  books: block(z.object({ rows: z.array(overviewBookSchema) })),
  credited: block(creditedSchema),
  reserveYield: block(reserveYieldSchema),
  roles: block(z.object({ rows: z.array(roleSchema) })),
};

/* ---- GET /stablecoins/supply ---- */

const listedRowSchema = z.object({
  symbol: text,
  name: nullableText,
  tokenId: text,
  status: z.enum(["counted", "linkedNotChecked", "notLinked"]),
  contract: z.nullable(address),
  realSupplyUnits: nullableNumber,
  realSupplyReason: nullableText,
  declaredMaximum: nullableNumber,
  declaredMaximumReason: nullableText,
  price: nullableNumber,
  priceReason: nullableText,
  volume24hUsd: nullableNumber,
});
export type ListedRow = z.infer<typeof listedRowSchema>;
const mintSideSchema = z.object({
  usd: num,
  count,
  largestUsd: num,
  addresses: count,
  top: z.array(z.object({ address, usd: num, count })),
  rest: z.object({ addresses: count, usd: num, count }),
});
export type MintSide = z.infer<typeof mintSideSchema>;
/** USDC minted and burned over the last 900 blocks, about 15 minutes: no net, no trend, no figure a day. */
const mintsSchema = z.object({ blocks: z.object({ from: count, to: count, count }), from: time, to: time, minted: mintSideSchema, burned: mintSideSchema });
export type Mints = z.infer<typeof mintsSchema>;
const nullableHistory = z.nullable(dailyHistorySchema);
const historyBySymbolSchema = z.object({ USDC: nullableHistory, USDT0: nullableHistory, USDE: nullableHistory });
export type HistoryBySymbol = z.infer<typeof historyBySymbolSchema>;
const supplyReserveSchema = z.object({ ...reserveShape, hip2Usd: nullableNumber });
export type SupplyReserve = z.infer<typeof supplyReserveSchema>;
const realSuppliesSchema = z.object({ usdcReason: text, rows: z.array(realSupplySchema) });
export type RealSupplies = z.infer<typeof realSuppliesSchema>;
const listedSchema = z.object({ rows: z.array(listedRowSchema), notLinked: count });
export type Listed = z.infer<typeof listedSchema>;
const topHolderListsSchema = z.object({ rows: z.array(topHoldersSchema), notRead: z.array(z.object({ symbol: countedSymbol, reason: text })) });
export type TopHolderLists = z.infer<typeof topHolderListsSchema>;
export const STABLE_SUPPLY_BLOCKS = {
  counted: block(countedSchema),
  realSupply: block(realSuppliesSchema),
  history: block(historyBySymbolSchema),
  reserve: block(supplyReserveSchema),
  mints: block(mintsSchema),
  listed: block(listedSchema),
  holders: block(historyBySymbolSchema),
  topHolders: block(topHolderListsSchema),
};

/* ---- GET /stablecoins/peg ---- */

const bookSide = z.array(z.tuple([num, num]));
/** `thin`: a stablecoin that is not counted, behind the switch, with no judgement and in no count. */
const pegBookSchema = z.object({ ...bookShape, symbol: text, thin: flag, volume24hUsd: nullableNumber, bids: bookSide, asks: bookSide });
export type PegBook = z.infer<typeof pegBookSchema>;
const pegTradingSchema = z.object({
  symbol: supplySymbol,
  volume24hUsd: nullableNumber,
  volumeShareOfRealSupply: nullableNumber,
  hoursTraded14d: count,
  volume14dUsd: num,
  trades14d: count,
  medianTradesAnHour: nullableNumber,
});
export type PegTrading = z.infer<typeof pegTradingSchema>;
const pegGlanceSchema = z.object({ pairs: count, midsWithin20bp: count, deepBooks: count, hours14d: z.nullable(z.object({ beyond20bp: count, counted: count })), volume24hUsd: nullableNumber });
export type PegGlance = z.infer<typeof pegGlanceSchema>;
export const STABLE_PEG_BLOCKS = {
  glance: block(pegGlanceSchema),
  books: block(z.object({ rows: z.array(pegBookSchema) })),
  deviation: block(z.object({ rows: z.array(deviationSchema) })),
  trading: block(z.object({ rows: z.array(pegTradingSchema) })),
};

/* ---- GET /stablecoins/flows ---- */

const creditSchema = z.object({ address, linkedContract: flag, at: time, usd: num, shareOfWindow: nullableNumber });
export type CreditRow = z.infer<typeof creditSchema>;
/** One hour of the HyperEVM route: `usd` credited to HyperCore (`linkedUsd` of it to the linked contract), `outUsd` sent to the system address. */
const hourSchema = z.object({ at: time, usd: num, credits: count, linkedUsd: num, outUsd: num, sends: count, netUsd: num });
export type FlowHour = z.infer<typeof hourSchema>;
const flowsGlanceSchema = z.object({
  ...creditedShape,
  receivingAccounts: count,
  busiestHour: z.nullable(z.object({ at: time, usd: num, credits: count })),
  largest: z.nullable(creditSchema),
  toLinkedContract: z.object({ address, usd: num, credits: count, shareOfWindow: nullableNumber }),
  /** USDC sent from HyperCore to the system address, the documented way to HyperEVM. Where it goes next is not read. */
  out: z.object({ usd: num, sends: count }),
  /** Credited less sent out, of this route only. */
  netUsd: num,
  notRead,
  windows: z.array(z.object({ id: z.enum(["24h", "7d"]), live: flag, reason: nullableText })),
});
export type FlowsGlance = z.infer<typeof flowsGlanceSchema>;
const largestCreditsSchema = z.object({ fromUsd: num, total: count, usd: num, from1m: z.object({ count, usd: num }), rows: z.array(creditSchema) });
export type LargestCredits = z.infer<typeof largestCreditsSchema>;
export const STABLE_FLOWS_BLOCKS = {
  glance: block(flowsGlanceSchema),
  hours: block(z.object({ rows: z.array(hourSchema) })),
  largest: block(largestCreditsSchema),
};

/* ---- GET /stablecoins/reserve-yield ---- */

const ledgerShape = { at: time, direction: z.enum(["in", "out"]), amount: num, counterparty: address, hash: nullableText };
const ledgerRowSchema = z.object(ledgerShape);
export type LedgerRow = z.infer<typeof ledgerRowSchema>;
const ledgerSchema = z.object({ rows: z.array(ledgerRowSchema), total: count, from1000: count, otherTokens: z.array(z.object({ ...ledgerShape, token: text })) });
export type InterestLedger = z.infer<typeof ledgerSchema>;
const rateIntervalSchema = z.object({
  ...intervalShape,
  paidUsd: num,
  daysRecorded: count,
  daysNeeded: count,
  averageReserveUsd: nullableNumber,
  /** An ESTIMATE, called "implied". Null with `rateReason` under `daysNeeded` days. */
  impliedYearlyRate: nullableNumber,
  rateReason: nullableText,
});
export type RateInterval = z.infer<typeof rateIntervalSchema>;
const reserveDaysSchema = z.object({
  days: z.array(z.object({ day, treasuryUsd: num, linkedContractUsd: num, reserveUsd: num, at: time })),
  firstDay: z.nullable(day),
  intervals: z.array(rateIntervalSchema),
});
export type ReserveDays = z.infer<typeof reserveDaysSchema>;
const yieldPageSchema = z.object({
  ...reserveYieldShape,
  interestAccount: address,
  assistanceFund: address,
  daysBetweenPayments: z.array(count),
  balances: z.nullable(z.array(z.object({ token: text, amount: num }))),
});
export type YieldFigures = z.infer<typeof yieldPageSchema>;
const otherAccountsSchema = z.object({ rows: z.array(z.object({ symbol: supplySymbol, interestAccount: address, transfers: count, payments: count })) });
export type OtherInterestAccounts = z.infer<typeof otherAccountsSchema>;
export const STABLE_YIELD_BLOCKS = {
  yield: block(yieldPageSchema),
  reserve: block(reserveSchema),
  ledger: block(ledgerSchema),
  rate: block(reserveDaysSchema),
  others: block(otherAccountsSchema),
};

/* ---- GET /stablecoins/stablecoin?symbol= ---- */

export const identitySchema = z.object({ symbol: countedSymbol, tokenId: text, basis, contract: address, systemAddress: address, symbols: z.array(countedSymbol), alignedReason: text });
export type StablecoinIdentity = z.infer<typeof identitySchema>;
const marketSchema = z.object({ ...bookShape, volume24hUsd: nullableNumber });
export type StablecoinMarket = z.infer<typeof marketSchema>;
const hip3DexSchema = z.object({ ...hip3UseShape, dex: text, name: nullableText, haltedMarkets: count });
export type Hip3CollateralDex = z.infer<typeof hip3DexSchema>;
const stablecoinRoleSchema = z.object({ ...roleShape, dexs: z.nullable(z.array(hip3DexSchema)) });
export type StablecoinRole = z.infer<typeof stablecoinRoleSchema>;
/** The blocks that may be `null`: they do not apply to this stablecoin, so they have no panel. */
export const STABLECOIN_OPTIONAL_BLOCKS = {
  reserve: block(reserveSchema),
  realSupply: block(realSupplySchema),
  market: block(marketSchema),
  deviation: block(deviationSchema),
  topHolders: block(topHoldersSchema),
  reserveYield: block(reserveYieldSchema),
};
export const STABLECOIN_BLOCKS = {
  spotBalances: block(dailyHistorySchema),
  holders: block(dailyHistorySchema),
  role: block(stablecoinRoleSchema),
};
export const topHoldersReasonSchema = nullableText;

/** A page answer: its freshness and its blocks. */
export type StableAnswer<S extends Record<string, z.ZodMiniType>> = { page: StablePage } & { [K in keyof S]: z.infer<S[K]> };
export type StableOverview = StableAnswer<typeof STABLE_OVERVIEW_BLOCKS>;
export type StableSupply = StableAnswer<typeof STABLE_SUPPLY_BLOCKS>;
export type StablePeg = StableAnswer<typeof STABLE_PEG_BLOCKS>;
export type StableFlows = StableAnswer<typeof STABLE_FLOWS_BLOCKS>;
export type StableReserveYield = StableAnswer<typeof STABLE_YIELD_BLOCKS>;
export type Stablecoin = StableAnswer<typeof STABLECOIN_BLOCKS> & { [K in keyof typeof STABLECOIN_OPTIONAL_BLOCKS]: z.infer<(typeof STABLECOIN_OPTIONAL_BLOCKS)[K]> | null } & {
  identity: StablecoinIdentity;
  topHoldersReason: string | null;
};
/** One stablecoin, or why it has no page: listed but not counted, or a text no stablecoin has. */
export type StablecoinRead = { kind: "stablecoin"; stablecoin: Stablecoin } | { kind: "notCounted"; symbol: string; tokenId: string } | { kind: "unknown" };

/* ---- the flows by day: `GET /stablecoins/flows/history`, one block and no page ---- */

const flowSums = { inUsd: num, outUsd: num, netUsd: num, linkedUsd: num };
/** The whole hours kept of the HyperEVM route. A day or an hour without a reading is absent. `since` null: nothing kept yet. */
const flowsHistory = z.object({
  since: z.nullable(day),
  keptHours: count,
  /** `hours`: how many of the 24 hours of the day are kept; under 24 the sums are of part of it. */
  days: z.array(z.object({ day, hours: count, ...flowSums, credits: count, sends: count })),
  hours: z.array(z.object({ at: time, ...flowSums })),
});
export type FlowsHistory = z.infer<typeof flowsHistory>;
export const flowsHistorySchema = block(flowsHistory);
