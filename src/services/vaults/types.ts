/**
 * The front's copy of the contracts of the Vaults section (API repo: `src/contracts/vaults/*.ts`): `GET /vaults/overview`,
 * `/vaults/hlp`, `/vaults/user-vaults` and `/vaults/vault`, one block per panel.
 *
 * Units: dollars (`...Usd`, `usd`), fractions for shares and returns, epoch ms for times. A figure that cannot be known is
 * null, never 0, and a code says why. Value, net flow, gain and return are four separate figures, each with its window; a
 * return is never annualised. A name or a description is the text its leader wrote: a label, printed as plain text.
 */
import * as z from "@/lib/zod-mini";

const num = z.number();
const nullableNumber = z.nullable(num);
const count = z.int();
const time = z.int();
const nullableTime = z.nullable(time);
const text = z.string();
const nullableText = z.nullable(text);
const flag = z.boolean();
const address = z.string().check(z.regex(/^0x[0-9a-f]{40}$/));

/* ---- blocks ---- */

export const vaultsStatusSchema = z.enum(["ok", "partial", "stale", "unavailable"]);
export type VaultsStatus = z.infer<typeof vaultsStatusSchema>;

/** One panel's worth of data: `readAt` is the read of its OLDEST input, `readTo` of its newest. Everything comes from Hyperliquid. */
export interface VaultsBlock<T> {
  status: VaultsStatus;
  readAt: number | null;
  readTo: number | null;
  reasons: string[];
  data: T | null;
}

export function vaultsBlock<T extends z.ZodMiniType>(data: T): z.ZodMiniType<VaultsBlock<z.infer<T>>> {
  const shape: z.ZodMiniType = z.object({ status: vaultsStatusSchema, readAt: nullableTime, readTo: nullableTime, reasons: z.array(text), data: z.nullable(data) });
  return shape.check(
    z.refine(
      (raw) => {
        const block = raw as { status: string; data: unknown };
        return (block.status === "unavailable") === (block.data === null);
      },
      { message: "data is null exactly when the block is unavailable" }
    )
  ) as z.ZodMiniType<VaultsBlock<z.infer<T>>>;
}

/** The freshness of the whole page. `listWrittenAt`: when Hyperliquid wrote the list of all vaults the page uses. */
export const vaultsPageSchema = z.object({
  oldestReadAt: nullableTime,
  oldestBlock: nullableText,
  newestReadAt: nullableTime,
  stale: flag,
  staleBlocks: z.array(text),
  partialBlocks: z.array(text),
  unavailableBlocks: z.array(text),
  listWrittenAt: nullableTime,
});
export type VaultsPage = z.infer<typeof vaultsPageSchema>;

/* ---- pieces several pages share ---- */

export const VAULT_WINDOWS = ["day", "week", "month"] as const;
export type VaultWindow = (typeof VAULT_WINDOWS)[number];
export type HistoryWindow = VaultWindow | "allTime";

const countAndUsd = { vaults: count, usd: num };
const countAndUsdSchema = z.object(countAndUsd);
export type CountAndUsd = z.infer<typeof countAndUsdSchema>;
const withShareSchema = z.object({ ...countAndUsd, share: nullableNumber });
const usdShareSchema = z.object({ usd: num, share: nullableNumber });

/** One window of the series of a vault. `changeUsd` is the net flow plus the gain. */
const windowFiguresSchema = z.object({
  from: time,
  to: time,
  points: count,
  startUsd: num,
  endUsd: num,
  changeUsd: num,
  netFlowUsd: nullableNumber,
  netFlowReason: nullableText,
  gainUsd: num,
  return: nullableNumber,
  returnReason: nullableText,
});
export type WindowFigures = z.infer<typeof windowFiguresSchema>;

/** `[time, value, gain since the start of the window]`, oldest first. */
const seriesSchema = z.array(z.tuple([time, num, num]));
const historyFigures = z.nullable(windowFiguresSchema);
const valueHistorySchema = z.object({
  valueUsd: num,
  windows: z.object({ day: historyFigures, week: historyFigures, month: historyFigures, allTime: historyFigures }),
  series: z.object({ day: seriesSchema, week: seriesSchema, month: seriesSchema, allTime: seriesSchema }),
});
export type ValueHistory = z.infer<typeof valueHistorySchema>;

/** Falls of the cumulative gain, never of the value. `fallShare` is null exactly when `lostEverything` is set. */
const drawdownSchema = z.object({
  largestFallUsd: num,
  peakAt: nullableTime,
  troughAt: nullableTime,
  nowUsd: num,
  fallShare: nullableNumber,
  sharePeakAt: nullableTime,
  shareTroughAt: nullableTime,
  lostEverything: z.nullable(z.object({ at: time, heldUsd: num })),
  largestGapDays: num,
  curve: z.array(z.tuple([time, num])),
});
export type DrawdownFigures = z.infer<typeof drawdownSchema>;

/** Deposits and withdrawals of a window, event by event, of this very vault. The first and the last bucket are partial. */
const ledgerWindowSchema = z.object({
  from: time,
  to: time,
  step: z.enum(["hour", "day"]),
  depositedUsd: num,
  deposits: count,
  withdrawnUsd: num,
  withdrawals: count,
  netUsd: num,
  buckets: z.array(z.object({ at: time, depositedUsd: num, withdrawnUsd: num, deposits: count, withdrawals: count })),
  withdrawers: z.object({ addresses: count, topShare: nullableNumber, top: z.array(z.object({ address, usd: num, share: num, withdrawals: count })) }),
  leftOut: z.object({ rows: count, outUsd: num, backUsd: num }),
});
export type LedgerWindow = z.infer<typeof ledgerWindowSchema>;
const ledgerFigures = z.nullable(ledgerWindowSchema);
const ledgerWindowsSchema = z.object({ day: ledgerFigures, week: ledgerFigures, month: ledgerFigures });
export type LedgerWindows = z.infer<typeof ledgerWindowsSchema>;

/** The depositors with a balance Hyperliquid lists. `total` is null when the list is not complete. */
const depositorsSchema = z.object({
  listed: count,
  leaderIncluded: flag,
  complete: flag,
  total: z.nullable(count),
  listedUsd: num,
  listedShare: nullableNumber,
  topTenUsd: num,
  gainSinceEntryUsd: num,
  stillLocked: count,
  rows: z.array(z.object({ address, leader: flag, valueUsd: num, share: nullableNumber, gainSinceEntryUsd: num, days: count, enteredAt: time, lockedUntil: time })),
});
export type Depositors = z.infer<typeof depositorsSchema>;
export type Depositor = Depositors["rows"][number];

const positionSchema = z.object({
  account: address,
  market: text,
  side: z.enum(["long", "short"]),
  size: num,
  valueUsd: num,
  shareOfAccount: nullableNumber,
  entryPrice: nullableNumber,
  unrealizedUsd: num,
  leverage: num,
  marginMode: z.enum(["cross", "isolated"]),
  marginUsedUsd: num,
  liquidationPrice: nullableNumber,
});
export type VaultPosition = z.infer<typeof positionSchema>;
const book = {
  accountValueUsd: num,
  grossUsd: num,
  longUsd: num,
  shortUsd: num,
  leverage: nullableNumber,
  marginUsedUsd: num,
  marginShare: nullableNumber,
  anyLiquidationPrice: flag,
  total: count,
  rows: z.array(positionSchema),
};

/* ---- GET /vaults/overview ---- */

const overviewGlanceSchema = z.object({
  totalUsd: num,
  hlp: z.object({ usd: num, share: nullableNumber, innerVaults: count }),
  userVaults: z.object({ usd: num, open: count }),
  topTen: z.object({ usd: num, shareOfUserVaults: nullableNumber }),
});
export type OverviewGlance = z.infer<typeof overviewGlanceSchema>;

const sizesSchema = z.object({
  open: count,
  worth10k: z.object({ ...countAndUsd, shareOfVaults: nullableNumber }),
  classes: z.array(z.object({ key: z.enum(["1m", "100k", "10k", "1k", "under1k", "empty"]), fromUsd: num, vaults: count, usd: num, share: nullableNumber })),
});
export type VaultSizes = z.infer<typeof sizesSchema>;

/** Which vaults a block covers: those worth `floorUsd` or more, read one by one. Nothing is extrapolated. */
const readSetSchema = z.object({ floorUsd: num, read: count, expected: count, usd: num, shareOfUserVaults: nullableNumber });
export type ReadSet = z.infer<typeof readSetSchema>;

const flowRowSchema = z.object({ address, name: text, usd: num });
const flowWindowSchema = z.object({ netUsd: num, in: countAndUsdSchema, out: countAndUsdSchema, largestIn: z.array(flowRowSchema), largestOut: z.array(flowRowSchema) });
const gainRowSchema = z.object({ address, name: text, usd: num, return: nullableNumber, returnReason: nullableText });
const gainWindowSchema = z.object({ netUsd: num, gained: countAndUsdSchema, lost: countAndUsdSchema, largestGains: z.array(gainRowSchema), largestLosses: z.array(gainRowSchema) });
export type MoveRow = z.infer<typeof flowRowSchema> & { return?: number | null; returnReason?: string | null };

const flowsSchema = z.object({ set: readSetSchema, windows: z.object({ day: flowWindowSchema, week: flowWindowSchema, month: flowWindowSchema }) });
export type VaultFlows = z.infer<typeof flowsSchema>;
const gainsSchema = z.object({ set: readSetSchema, windows: z.object({ day: gainWindowSchema, week: gainWindowSchema, month: gainWindowSchema }) });
export type VaultGains = z.infer<typeof gainsSchema>;

const largestSchema = z.object({
  rows: z.array(
    z.object({
      address,
      name: text,
      leader: address,
      valueUsd: num,
      createdAt: time,
      depositsOpen: z.nullable(flag),
      leaderShare: nullableNumber,
      netFlow30dUsd: nullableNumber,
      gain30dUsd: num,
      return30d: nullableNumber,
      returnReason: nullableText,
    })
  ),
});
export type LargestVaults = z.infer<typeof largestSchema>;
export type LargestVault = LargestVaults["rows"][number];

/** The 30 days of every vault read, largest first. `deepestFall`: from an earlier high of the compounded return, 0 to -1; a lower bound. */
const resultsSchema = z.object({
  set: readSetSchema,
  hoursBetweenPoints: nullableNumber,
  rows: z.array(z.object({ address, name: text, valueUsd: num, gainUsd: num, return: nullableNumber, returnReason: nullableText, deepestFall: nullableNumber, netFlowUsd: num })),
});
export type VaultResults = z.infer<typeof resultsSchema>;
export type VaultResult = VaultResults["rows"][number];

export const VAULTS_OVERVIEW_BLOCKS = {
  glance: vaultsBlock(overviewGlanceSchema),
  hlp: vaultsBlock(valueHistorySchema),
  sizes: vaultsBlock(sizesSchema),
  flows: vaultsBlock(flowsSchema),
  gains: vaultsBlock(gainsSchema),
  results: vaultsBlock(resultsSchema),
  largest: vaultsBlock(largestSchema),
};

/* ---- GET /vaults/hlp ---- */

const hlpGlanceSchema = z.object({ address, valueUsd: num, depositsOpen: flag, lockupDays: count, innerVaults: count, netFlow30dUsd: nullableNumber, return30d: nullableNumber });
export type HlpGlance = z.infer<typeof hlpGlanceSchema>;

const compositionSchema = z.object({
  valueUsd: num,
  earnUsd: nullableNumber,
  earnShare: nullableNumber,
  otherInnerUsd: nullableNumber,
  otherInnerShare: nullableNumber,
  rows: z.array(
    z.object({
      kind: z.enum(["inner", "own"]),
      address,
      name: text,
      valueUsd: num,
      shareOfHlp: nullableNumber,
      earnUsd: nullableNumber,
      perpAccountUsd: nullableNumber,
      gain30dUsd: nullableNumber,
      gainSinceCreationUsd: nullableNumber,
      gainReason: nullableText,
    })
  ),
});
export type HlpComposition = z.infer<typeof compositionSchema>;
export type HlpPart = HlpComposition["rows"][number];

const hlpBookSchema = z.object({ ...book, accounts: count, markets: count, netLongUsd: num, netShortUsd: num, marketsBothWays: count });
export type HlpBook = z.infer<typeof hlpBookSchema>;

export const VAULTS_HLP_BLOCKS = {
  glance: vaultsBlock(hlpGlanceSchema),
  history: vaultsBlock(valueHistorySchema),
  composition: vaultsBlock(compositionSchema),
  positions: vaultsBlock(hlpBookSchema),
  flows: vaultsBlock(ledgerWindowsSchema),
  depositors: vaultsBlock(depositorsSchema),
};

/* ---- GET /vaults/user-vaults ---- */

export const SIZE_KEYS = ["1m", "100k", "10k", "1k", "under1k", "empty"] as const;
export type SizeKey = (typeof SIZE_KEYS)[number];
export const AGE_KEYS = ["under30d", "30to90d", "90to180d", "180to365d", "1to2y", "over2y"] as const;
export type AgeKey = (typeof AGE_KEYS)[number];
export const TABLE_SORTS = ["value", "name", "gain", "gainAll", "return", "netFlow", "leaderShare", "age"] as const;
export type TableSort = (typeof TABLE_SORTS)[number];

const userGlanceSchema = z.object({
  open: count,
  usd: num,
  empty: count,
  worth10k: withShareSchema,
  topTen: usdShareSchema,
  topFifty: usdShareSchema,
  topHundred: usdShareSchema,
  /** `[n, share of the value the n largest hold]`, from 1 to every open vault. Absent from an older service. */
  concentration: z.optional(z.array(z.tuple([count, num]))),
  medianAgeDays: nullableNumber,
  medianAgeDaysWorth10k: nullableNumber,
  newestCreatedAt: nullableTime,
  oldestCreatedAt: nullableTime,
});
export type UserGlance = z.infer<typeof userGlanceSchema>;

const readWindowSchema = z.object({
  flow: z.object({ netUsd: num, in: countAndUsdSchema, out: countAndUsdSchema }),
  gain: z.object({ netUsd: num, gained: countAndUsdSchema, lost: countAndUsdSchema }),
});
const userReadSchema = z.object({
  set: readSetSchema,
  windows: z.object({ day: readWindowSchema, week: readWindowSchema, month: readWindowSchema }),
  depositsOff: withShareSchema,
  depositsOn: withShareSchema,
});
export type UserRead = z.infer<typeof userReadSchema>;

const userAgesSchema = z.object({ classes: z.array(z.object({ ...countAndUsd, share: nullableNumber, key: z.enum(AGE_KEYS) })), underOneYear: withShareSchema });
export type UserAges = z.infer<typeof userAgesSchema>;

/** The vaults opened each UTC quarter, none missing, and what they are today. The only block that counts the closed ones. */
const userCohortsSchema = z.object({
  /** An open vault worth this or more is in `openLarge`, else in `openSmall`. */
  floorUsd: num,
  quarters: z.array(z.object({ from: time, closed: count, openSmall: count, openLarge: count })),
});
export type UserCohorts = z.infer<typeof userCohortsSchema>;

const leaderSharesSchema = z.object({
  read: count,
  classes: z.array(z.object({ ...countAndUsd, share: nullableNumber, key: z.enum(["under10", "10to25", "25to50", "50to99", "over99"]) })),
  atMinimum: withShareSchema,
  overHalf: withShareSchema,
});
export type LeaderShares = z.infer<typeof leaderSharesSchema>;

const userGainsSchema = z.object({
  floors: z.array(
    z.object({
      floorUsd: num,
      vaults: count,
      netUsd: num,
      gained: countAndUsdSchema,
      lost: countAndUsdSchema,
      classes: z.array(z.object({ ...countAndUsd, key: z.enum(["loss1m", "loss100k", "loss10k", "lossUnder10k", "none", "gainUnder10k", "gain10k", "gain100k", "gain1m"]) })),
    })
  ),
});
export type UserGains = z.infer<typeof userGainsSchema>;

const leadersSchema = z.object({
  leaders: count,
  floorUsd: num,
  several: z.object({ ...countAndUsd, leaders: count }),
  mostVaults: count,
  rows: z.array(z.object({ leader: address, vaults: count, usd: num })),
});
export type VaultLeaders = z.infer<typeof leadersSchema>;

const userVaultRowSchema = z.object({
  address,
  name: text,
  leader: address,
  valueUsd: num,
  createdAt: time,
  closed: flag,
  gainUsd: nullableNumber,
  gainSinceCreationUsd: nullableNumber,
  /** Null on a vault not read one by one. */
  reading: z.nullable(z.object({ readAt: time, netFlowUsd: nullableNumber, return: nullableNumber, returnReason: nullableText, leaderShare: num, depositsOpen: flag })),
});
export type UserVaultRow = z.infer<typeof userVaultRowSchema>;
const userTableSchema = z.object({
  window: z.enum(VAULT_WINDOWS),
  sort: z.enum(TABLE_SORTS),
  order: z.enum(["asc", "desc"]),
  page: count,
  limit: count,
  /** Open vaults that match: the closed ones are never counted. */
  openMatches: count,
  hasMore: flag,
  rows: z.array(userVaultRowSchema),
});
export type UserVaultTable = z.infer<typeof userTableSchema>;

export const VAULTS_USER_BLOCKS = {
  glance: vaultsBlock(userGlanceSchema),
  read: vaultsBlock(userReadSchema),
  ages: vaultsBlock(userAgesSchema),
  cohorts: vaultsBlock(userCohortsSchema),
  leaderShares: vaultsBlock(leaderSharesSchema),
  /** The only block the parameters of the request change. */
  table: vaultsBlock(userTableSchema),
  gains: vaultsBlock(userGainsSchema),
  leaders: vaultsBlock(leadersSchema),
};

/* ---- GET /vaults/vault ---- */

const identitySchema = z.object({
  address,
  name: text,
  leader: address,
  createdAt: time,
  closed: flag,
  /** Null on a closed vault, and until the vault is read. */
  depositsOpen: z.nullable(flag),
  valueUsd: num,
  gains: z.object({ dayUsd: nullableNumber, weekUsd: nullableNumber, monthUsd: nullableNumber, sinceCreationUsd: nullableNumber }),
  /** `reading`: from this vault's own answer. `list`: from the list of all vaults. */
  from: z.enum(["reading", "list"]),
});
export type VaultIdentity = z.infer<typeof identitySchema>;

const termsSchema = z.object({ leaderShare: num, profitShare: num, lockupDays: count, closesOnWithdraw: flag, description: nullableText, descriptionCut: flag });
export type VaultTerms = z.infer<typeof termsSchema>;

const vaultBookSchema = z.object({ ...book, gapWithVaultUsd: nullableNumber });
export type VaultBook = z.infer<typeof vaultBookSchema>;

const ledgerEventSchema = z.object({ at: time, kind: z.enum(["deposit", "withdrawal", "creation", "distribution"]), usd: num, address: z.nullable(address) });
export type LedgerEvent = z.infer<typeof ledgerEventSchema>;
const vaultFlowsSchema = z.object({
  windows: ledgerWindowsSchema,
  seriesNetUsd: z.object({ day: nullableNumber, week: nullableNumber, month: nullableNumber }),
  events: z.object({ since: time, total: count, rows: z.array(ledgerEventSchema) }),
});
export type VaultLedger = z.infer<typeof vaultFlowsSchema>;

const otherVaultSchema = z.object({ address, name: text, valueUsd: num, createdAt: time });
export type OtherVault = z.infer<typeof otherVaultSchema>;
const sameLeaderSchema = z.object({
  leader: address,
  open: z.object({ vaults: count, usd: num, rows: z.array(otherVaultSchema) }),
  closed: z.object({ vaults: count, rows: z.array(otherVaultSchema) }),
});
export type SameLeader = z.infer<typeof sameLeaderSchema>;

export const VAULT_BLOCKS = {
  identity: vaultsBlock(identitySchema),
  history: vaultsBlock(valueHistorySchema),
  drawdown: vaultsBlock(drawdownSchema),
  terms: vaultsBlock(termsSchema),
  depositors: vaultsBlock(depositorsSchema),
  positions: vaultsBlock(vaultBookSchema),
  flows: vaultsBlock(vaultFlowsSchema),
  sameLeader: vaultsBlock(sameLeaderSchema),
};
/** HLP and its inner vaults have no page of their own: the answer is a door to the HLP page. */
export const hlpDoorSchema = z.object({ kind: z.enum(["hlp", "inner"]), address, parent: address });
export type HlpDoor = z.infer<typeof hlpDoorSchema>;

/* ---- answers ---- */

type BlockShape = Record<string, z.ZodMiniType>;
export type VaultsAnswer<S extends BlockShape> = { page: VaultsPage } & { [K in keyof S]: z.infer<S[K]> };
export type VaultsOverview = VaultsAnswer<typeof VAULTS_OVERVIEW_BLOCKS>;
export type VaultsHlp = VaultsAnswer<typeof VAULTS_HLP_BLOCKS>;
export type VaultsUserVaults = VaultsAnswer<typeof VAULTS_USER_BLOCKS>;
export type VaultDetails = VaultsAnswer<typeof VAULT_BLOCKS>;

/** What an address gives. `unknown` (404) and `invalid` (400) are answers, not failures. */
export type VaultRead = { kind: "user"; vault: VaultDetails } | HlpDoor | { kind: "unknown" } | { kind: "invalid" };

/** The filters, sort and page of the table of all user vaults: every one of them is applied by the service. */
export interface UserVaultsQuery {
  window: VaultWindow;
  sort: TableSort;
  order: "asc" | "desc";
  page: number;
  limit: number;
  q: string;
  size: SizeKey | null;
  age: AgeKey | null;
  deposits: "on" | "off" | null;
  /** Only the vaults read one by one. */
  read: boolean;
  /** Adds the closed vaults, never counted. */
  closed: boolean;
  leader: string | null;
}
