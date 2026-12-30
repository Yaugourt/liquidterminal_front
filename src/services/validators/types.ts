/**
 * The front's copy of the contracts of the Validators section (API repo: `src/contracts/validators/*.ts`): `GET /validators/overview`,
 * `/set`, `/stakers`, `/flows` and `/validator?address=`, one block per panel, and `/queue/history`, one block alone.
 *
 * Units: HYPE for amounts (`hype`, `...Hype`), fractions for shares, rates, commissions and uptimes (0.05 is 5 %), epoch ms
 * for times. A figure that cannot be known is null, never 0, and a code says why. Every date a page prints comes from these
 * times. Rates are Hyperliquid's reward rates, net of commission, each with its window.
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

export const validatorsStatusSchema = z.enum(["ok", "partial", "stale", "unavailable"]);
export type BlockStatus = z.infer<typeof validatorsStatusSchema>;

/** One panel's worth of data: `readAt` is the read of its OLDEST input, `readTo` of its newest; both null when nothing was read. */
export interface ValidatorsBlock<T> {
  status: BlockStatus;
  readAt: number | null;
  readTo: number | null;
  reasons: string[];
  data: T | null;
}

function block<T extends z.ZodMiniType>(data: T): z.ZodMiniType<ValidatorsBlock<z.infer<T>>> {
  const shape: z.ZodMiniType = z.object({ status: validatorsStatusSchema, readAt: nullableTime, readTo: nullableTime, reasons: z.array(text), data: z.nullable(data) });
  return shape.check(
    z.refine(
      (raw) => {
        const one = raw as { status: string; data: unknown };
        return (one.status === "unavailable") === (one.data === null);
      },
      { message: "data is null exactly when the block is unavailable" }
    )
  ) as z.ZodMiniType<ValidatorsBlock<z.infer<T>>>;
}

/** The freshness of the whole page. */
export const validatorsPageSchema = z.object({
  oldestReadAt: nullableTime,
  oldestBlock: nullableText,
  newestReadAt: nullableTime,
  stale: flag,
  staleBlocks: z.array(text),
  partialBlocks: z.array(text),
  unavailableBlocks: z.array(text),
  /** Figures no source gives: no panel is drawn for them. */
  notServed: z.array(z.object({ figure: text, reason: text })),
});
export type ValidatorsPageState = z.infer<typeof validatorsPageSchema>;

/* ---- pieces more than one page uses ---- */

export const WINDOWS = ["day", "week", "month"] as const;
export type WindowId = (typeof WINDOWS)[number];
const perWindow = <T extends z.ZodMiniType>(value: T) => z.object({ day: value, week: value, month: value });

/** Only `active` validators have a share, a rate and an uptime. */
const status = z.enum(["active", "jailed", "inactive"]);
export type ValidatorStatus = z.infer<typeof status>;

/** `withheld`: written "Name withheld" with the short address. `name` null and not withheld: no longer in the register. */
const validatorRef = z.object({ address, name: nullableText, withheld: flag });
export type ValidatorRef = z.infer<typeof validatorRef>;

const counts = z.object({ registered: count, active: count, jailed: count, inactive: count });
export type Counts = z.infer<typeof counts>;

const thresholdKey = z.enum(["third", "half", "twoThirds"]);
export type ThresholdKey = z.infer<typeof thresholdKey>;
/** The active validators, the largest first, against the active stake. Groups are by registered name, not by operator. */
const concentration = z.object({
  thresholds: z.array(z.object({ over: thresholdKey, validators: count, share: num })),
  topTen: z.object({ hype: num, share: nullableNumber }),
  others: z.object({ validators: count, hype: num, share: nullableNumber }),
  groups: z.array(z.object({ key: text, label: text, validators: count, hype: num, share: nullableNumber })),
  outsideGroups: z.object({ validators: count, hype: num, share: nullableNumber }),
});
export type Concentration = z.infer<typeof concentration>;

/** The addresses a block covers: the largest stakers at `listedAt`. `read` under `addresses`: the figures cover only those read. */
const scope = z.object({ read: count, addresses: count, listedAt: time });
export type Scope = z.infer<typeof scope>;

const release = z.object({ hype: num, withdrawals: count });
/** HYPE on its way out of staking, seven days from the request to the release. */
const queueShape = {
  asOf: time,
  hype: num,
  withdrawals: count,
  addresses: count,
  next24h: release,
  released7d: release,
  /** Eight UTC days from the one of `asOf`; the first and the last are partial. */
  days: z.array(z.object({ at: time, hype: num, withdrawals: count, partial: flag })),
  /** The largest first; shorter than `withdrawals` when the rest is not sent. */
  rows: z.array(z.object({ address, hype: num, startedAt: time, releaseAt: time })),
};
const queue = z.object(queueShape);
export type Queue = z.infer<typeof queue>;
export type QueueRow = Queue["rows"][number];

const eventKind = z.enum(["delegated", "undelegated", "moved"]);
export type EventKind = z.infer<typeof eventKind>;
/** One event. `moved` is one row, from a validator to another: never new stake. `rest`: what is left of an event moved in part. */
const stakeEvent = z.object({ at: time, kind: eventKind, address, hype: num, from: z.nullable(address), to: z.nullable(address), startedAt: nullableTime, rest: flag });
export type StakeEvent = z.infer<typeof stakeEvent>;

/* ---- overview ---- */

const overviewGlance = z.object({
  stakedHype: num,
  totalSupply: nullableNumber,
  shareOfSupply: nullableNumber,
  activeHype: num,
  notActiveHype: num,
  rates: perWindow(z.object({ net: nullableNumber, beforeCommission: nullableNumber })),
  medianCommission: nullableNumber,
  counts,
});
export type OverviewGlance = z.infer<typeof overviewGlance>;
const largestRow = z.object({ rank: count, validator: validatorRef, hype: num, share: num, cumulative: num, commission: num });
export type LargestRow = z.infer<typeof largestRow>;
const outsideRow = z.object({ rank: count, validator: validatorRef, status, hype: num, commission: num });
export type OutsideRow = z.infer<typeof outsideRow>;
/** Two registers compared, not a journal of what happened between them. */
const groupChanges = z.object({ from: time, to: time, entered: z.array(validatorRef), left: z.array(validatorRef) });
export type GroupChanges = z.infer<typeof groupChanges>;
const known = z.object({ scope, activeHype: num, shareOfActive: nullableNumber, waitingHype: num, waitingAddresses: count });
export type Known = z.infer<typeof known>;
const queueShort = z.object({ asOf: time, hype: num, withdrawals: count, addresses: count, next24h: release });
export type QueueShort = z.infer<typeof queueShort>;
const statusChange = z.object({ validator: validatorRef, after: time, seenAt: time, from: z.nullable(status), to: z.nullable(status) });
export type StatusChange = z.infer<typeof statusChange>;
/**
 * One point a stored day. Nothing exists before `since`. `backfilled`: points of the days before Liquid Terminal kept the
 * register, from the history of the data source, which gives no status: their counts are null.
 */
const stakeHistory = z.object({
  since: time,
  /** Absent from a service older than this figure. */
  backfilled: z.optional(count),
  points: z.array(z.object({ at: time, hype: num, activeHype: nullableNumber, active: z.nullable(count), jailed: z.nullable(count), inactive: z.nullable(count) })),
  statusChanges: z.array(statusChange),
});
export type StakeHistory = z.infer<typeof stakeHistory>;
/** One point a stored day, over every registered validator whatever its status. `third`: the fewest that hold more than a third. `left`: validators of that day no longer registered. */
const concentrationByDay = z.object({
  since: time,
  backfilled: count,
  group: text,
  points: z.array(z.object({ at: time, backfilled: flag, hype: num, validators: count, third: z.nullable(count), groupShare: nullableNumber, groupValidators: count, left: count })),
});
export type ConcentrationByDay = z.infer<typeof concentrationByDay>;

/* ---- set ---- */

const setGlance = z.object({
  counts,
  activeHype: num,
  largestHype: nullableNumber,
  medianHype: nullableNumber,
  smallestHype: nullableNumber,
  commission: z.object({ median: nullableNumber, weighted: nullableNumber, lowest: nullableNumber, highest: nullableNumber }),
  rates: perWindow(z.object({ net: nullableNumber, beforeCommission: nullableNumber, lowest: nullableNumber, highest: nullableNumber })),
  uptime: perWindow(z.object({ under100: count, lowest: nullableNumber })),
});
export type SetGlance = z.infer<typeof setGlance>;
const setRow = z.object({
  rank: count,
  validator: validatorRef,
  signer: address,
  status,
  /** Why the share, the rates and the uptime are null: written once, at the foot of the table. */
  noRateReason: nullableText,
  hype: num,
  share: nullableNumber,
  cumulative: nullableNumber,
  /** Outside the active group: "as registered". */
  commission: num,
  rates: z.nullable(perWindow(num)),
  uptime: z.nullable(perWindow(num)),
  /** 0 is a read zero; null, not read yet. */
  ownHype: nullableNumber,
  group: nullableText,
});
export type SetRow = z.infer<typeof setRow>;
const classKey = z.enum(["zero", "over0to2", "over2to3", "over3to5", "over5"]);
export type ClassKey = z.infer<typeof classKey>;
/** `rates` null: the class is empty and is not drawn. */
const commissionClass = z.object({ key: classKey, validators: count, hype: num, rates: z.nullable(perWindow(z.object({ lowest: num, highest: num }))) });
export type CommissionClass = z.infer<typeof commissionClass>;

/* ---- stakers ---- */

const topShare = z.object({ top: count, hype: num, share: nullableNumber });
export type TopShare = z.infer<typeof topShare>;
const stakersGlance = z.object({
  scope,
  delegatedHype: num,
  shareOfActive: nullableNumber,
  undelegatedHype: num,
  largest: z.nullable(z.object({ address, hype: num, share: nullableNumber, validators: count })),
  top: z.array(topShare),
});
export type StakersGlance = z.infer<typeof stakersGlance>;
const tierKey = z.enum(["diamond", "platinum", "gold", "silver", "bronze", "wood"]);
export type TierKey = z.infer<typeof tierKey>;
const stakerRow = z.object({ rank: count, address, hype: num, share: nullableNumber, cumulative: nullableNumber, validators: count, tier: z.nullable(tierKey) });
export type StakerRow = z.infer<typeof stakerRow>;
const backingRow = z.object({ validator: validatorRef, hype: num, shareOfActive: nullableNumber, shareOfItsStake: nullableNumber, addresses: count });
export type BackingRow = z.infer<typeof backingRow>;
const backing = z.object({ scope, active: count, overHalf: count, rows: z.array(backingRow) });
export type Backing = z.infer<typeof backing>;
/** `known`: of the addresses read, null under Platinum ("not counted"). `all`: over every staker, null while that list is not read. */
const tier = z.object({ key: tierKey, label: text, aboveHype: num, discount: num, known: z.nullable(count), all: z.nullable(z.object({ addresses: count, hype: num })) });
export type Tier = z.infer<typeof tier>;
const allStakers = z.object({
  writtenAt: time,
  stakers: count,
  hype: num,
  meanHype: num,
  medianHype: num,
  gapWithRegister: nullableNumber,
  underLowestTier: z.object({ addresses: count, hype: num }),
  top: z.array(topShare),
});
export type AllStakers = z.infer<typeof allStakers>;
/** `under` and `over`: the addresses within `withinHype` of the amount, on each side; `exact` is not in the tier, which is strictly above. */
const nearTier = z.object({ key: tierKey, label: text, aboveHype: num, withinHype: num, under: count, exact: count, over: count });
export type NearTier = z.infer<typeof nearTier>;
const sizeStep = z.object({ fromHype: num, toHype: nullableNumber, addresses: count, hype: num });
/** Every staker by the HYPE it delegates. A step is strictly over `fromHype`, up to `toHype` included. */
const stakerSizes = z.object({ writtenAt: time, stakers: count, steps: z.array(sizeStep), near: z.array(nearTier) });
export type StakerSizes = z.infer<typeof stakerSizes>;

/* ---- flows ---- */

/** Every staker, rewards included: the stake now less the one of a stored day. Not a net flow. */
const stakeChange = z.object({
  from: time,
  to: time,
  changeHype: num,
  rose: count,
  fell: count,
  unchanged: count,
  rows: z.array(z.object({ validator: validatorRef, changeHype: num, beforeHype: nullableNumber, afterHype: nullableNumber })),
});
export type StakeChange = z.infer<typeof stakeChange>;
export type StakeChangeRow = StakeChange["rows"][number];
/** `hype` leaves the moves out, `inAllHype` counts them. */
const flowSide = z.object({ hype: num, inAllHype: num, addresses: count });
const flowWindow = z.object({
  from: time,
  to: time,
  delegated: flowSide,
  undelegated: flowSide,
  moved: z.object({ hype: num, moves: count, addresses: count }),
  netHype: num,
  cutAddresses: count,
  step: z.enum(["hour", "day"]),
  buckets: z.array(z.object({ at: time, delegatedHype: num, undelegatedHype: num, movedHype: num, partial: flag })),
});
export type FlowWindow = z.infer<typeof flowWindow>;
export type FlowBucket = FlowWindow["buckets"][number];
const flowWindows = z.object({ scope, windows: perWindow(flowWindow) });
export type FlowWindows = z.infer<typeof flowWindows>;
const knownQueue = z.object({ ...queueShape, scope });
export type KnownQueue = z.infer<typeof knownQueue>;
const flowEvents = z.object({
  scope,
  from: time,
  to: time,
  total: count,
  busiest: z.nullable(z.object({ address, events: count })),
  rows: z.array(stakeEvent),
  validators: z.array(validatorRef),
});
export type FlowEvents = z.infer<typeof flowEvents>;

/* ---- one validator ---- */

const identity = z.object({ validator: validatorRef, signer: address, status, askedAs: z.enum(["validator", "signer", "default"]) });
export type Identity = z.infer<typeof identity>;
const validatorGlance = z.object({
  hype: num,
  rank: count,
  registered: count,
  change: z.nullable(z.object({ from: time, hype: num })),
  changeReason: nullableText,
  noRateReason: nullableText,
  share: nullableNumber,
  cumulative: nullableNumber,
  againstLastActive: z.nullable(z.object({ hype: num, rank: count })),
  commission: num,
  againstMedian: nullableNumber,
  commissionEarned: z.nullable(z.object({ hype: num, lines: count, from: time, to: time, readAt: time })),
  commissionEarnedReason: nullableText,
  rates: z.nullable(perWindow(z.object({ net: num, beforeCommission: nullableNumber }))),
  uptime: z.nullable(perWindow(num)),
});
export type ValidatorGlance = z.infer<typeof validatorGlance>;
const own = z.object({ hype: num, shareOfItsStake: nullableNumber, minimumHype: num, againstMinimum: num, lockDays: count });
export type OwnStake = z.infer<typeof own>;
/** The description is the validator's own text, not checked: plain text, never a link. */
const about = z.object({
  description: nullableText,
  descriptionReason: nullableText,
  descriptionCut: flag,
  linksRemoved: count,
  group: z.nullable(z.object({ label: text, validators: count, share: nullableNumber })),
});
export type About = z.infer<typeof about>;
const delegatorRow = z.object({ rank: count, address, hype: num, shareOfItsStake: nullableNumber, shareOfTheirs: nullableNumber });
export type DelegatorRow = z.infer<typeof delegatorRow>;
const delegators = z.object({ scope, hype: num, shareOfItsStake: nullableNumber, rows: z.array(delegatorRow) });
export type Delegators = z.infer<typeof delegators>;
/** Moves included: `movedHype` is the part that came from, or went to, another validator. */
const eventSide = z.object({ hype: num, movedHype: num, events: count });
const validatorEvents = z.object({
  scope,
  from: time,
  to: time,
  cutAddresses: count,
  delegated: eventSide,
  undelegated: eventSide,
  delegatedLessUndelegated: nullableNumber,
  total: count,
  rows: z.array(stakeEvent),
  validators: z.array(validatorRef),
});
export type ValidatorEvents = z.infer<typeof validatorEvents>;
/** Null status and commission: a day from the history of the data source, which gives neither. */
const validatorHistory = z.object({ since: time, points: z.array(z.object({ at: time, hype: num, status: z.nullable(status), commission: nullableNumber })) });
export type ValidatorHistory = z.infer<typeof validatorHistory>;

/* ---- the five answers ---- */

export const OVERVIEW_BLOCKS = {
  glance: block(overviewGlance),
  largest: block(z.object({ rows: z.array(largestRow) })),
  concentration: block(concentration),
  known: block(known),
  queue: block(queueShort),
  outside: block(z.object({ rows: z.array(outsideRow) })),
  changes: block(groupChanges),
  history: block(stakeHistory),
  concentrationByDay: block(concentrationByDay),
};
export const SET_BLOCKS = {
  glance: block(setGlance),
  concentration: block(concentration),
  table: block(z.object({ rows: z.array(setRow) })),
  commissions: block(z.object({ classes: z.array(commissionClass) })),
};
export const STAKERS_BLOCKS = {
  glance: block(stakersGlance),
  list: block(z.object({ scope, rows: z.array(stakerRow) })),
  backing: block(backing),
  tiers: block(z.object({ rows: z.array(tier) })),
  all: block(allStakers),
  sizes: block(stakerSizes),
};
export const FLOWS_BLOCKS = {
  change: block(stakeChange),
  windows: block(flowWindows),
  queue: block(knownQueue),
  queueAll: block(queue),
  events: block(flowEvents),
};
export const VALIDATOR_BLOCKS = {
  identity: block(identity),
  glance: block(validatorGlance),
  own: block(own),
  about: block(about),
  delegators: block(delegators),
  events: block(validatorEvents),
  history: block(validatorHistory),
};

export type ValidatorsAnswer<S extends Record<string, z.ZodMiniType>> = { page: ValidatorsPageState } & { [K in keyof S]: z.infer<S[K]> };
export type ValidatorsOverview = ValidatorsAnswer<typeof OVERVIEW_BLOCKS>;
export type ValidatorsSet = ValidatorsAnswer<typeof SET_BLOCKS>;
export type ValidatorsStakers = ValidatorsAnswer<typeof STAKERS_BLOCKS>;
export type ValidatorsFlows = ValidatorsAnswer<typeof FLOWS_BLOCKS>;
export type ValidatorDetails = ValidatorsAnswer<typeof VALIDATOR_BLOCKS>;

/** `unknown`: no validator has this address, or the text is not one. */
export type ValidatorRead = { kind: "validator"; validator: ValidatorDetails } | { kind: "unknown" };

/* ---- the unstaking queue by day: `GET /validators/queue/history`, one block and no page ---- */

/** The first reading of each UTC day, every address. A day without a reading is absent. `since` null: nothing kept yet. */
const queueHistory = z.object({
  since: nullableText,
  days: z.array(z.object({ day: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)), queuedHype: num, withdrawals: count, addresses: count, next24hHype: num, readAt: time })),
});
export type QueueHistory = z.infer<typeof queueHistory>;
export const queueHistorySchema = block(queueHistory);
