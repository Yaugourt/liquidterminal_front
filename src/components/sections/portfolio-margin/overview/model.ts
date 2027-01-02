import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, PmAccountRow, PmHistoryPoint, PmOverview, PmReserveRow, PmStress, PmTokenAmount } from "@/services/portfolio-margin";

/**
 * The pure model of the Portfolio margin page: what the panels and the Report take from the answer, with no React in it.
 * A figure that was not read is `null`, never 0; a true 0 stays 0. Nothing here knows how many reserves or accounts
 * there are: every list comes from the read.
 */

/** The blocks the page draws (the liquidations block is never read: the back does not store them yet; `stress` is built from the last two). */
const blocksOf = (data: PmOverview): ReadonlyArray<Block<unknown>> => [data.glance, data.reserves, data.accounts];

const readTimes = (data: PmOverview) => blocksOf(data).flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));

/** The oldest read time among the blocks with figures: the page is as old as its oldest figure. */
export function oldestReadAt(data: PmOverview): number | null {
  const times = readTimes(data);
  return times.length === 0 ? null : Math.min(...times);
}

/** Dollars as the panels write them (`$369.8M`); empty for an absent value (the caller puts the en dash). */
export const usdText = (usd: number | null | undefined) => formatUsdFigure(usd);

/** A rate or a share, one decimal: `5.0%`. */
export const pctText = (fraction: number | null | undefined) => formatPct(fraction, { decimals: 1, fallback: "" });

/** A margin ratio, two decimals: `0.42`. Hyperliquid makes an account liquidatable above 0.95. */
export const ratioText = (ratio: number) => ratio.toFixed(2);

/** A token amount in units, compact: `518.5K HYPE`. */
export function amountText(amount: number, name: string): string {
  const abs = Math.abs(amount);
  const value = abs >= 1e9 ? `${(amount / 1e9).toFixed(2)}B` : abs >= 1e6 ? `${(amount / 1e6).toFixed(2)}M` : abs >= 1e4 ? `${(amount / 1e3).toFixed(1)}K` : abs >= 100 ? formatCount(amount) : amount.toFixed(2);
  return `${value} ${name}`;
}

/** The words of the reasons a cell or a line may need. One place, so the same absence reads the same everywhere. */
export const REASON = {
  collateralNotBorrowed: "Collateral only: nobody borrows it, so it has no rate, utilization or free liquidity",
  lentNoThreshold: "Lent and borrowed, not posted as collateral: no liquidation threshold",
  noPrice: "The reserve gives no price for this token",
  noCap: "Hyperliquid's documentation gives no cap for this reserve",
  noBorrowCap: "Collateral only: nobody borrows it, so it has no borrow cap",
  ratioNotRead: "The margin ratio of this account is not read",
} as const;

/** What a reserve's cap is used: the share of the documented global cap. */
export interface CapUse {
  share: number;
  cap: number;
}

export function capUse(row: PmReserveRow, side: "supply" | "borrow"): CapUse | null {
  const share = row.capUsed[side];
  const cap = row.caps?.[side]?.global ?? null;
  return share === null || cap === null ? null : { share, cap };
}

/** The lent reserves (borrowed by accounts) and the collateral ones, each in the order of the back. */
export function reservesByRole(rows: readonly PmReserveRow[]) {
  return { lent: rows.filter((row) => row.role === "lent"), collateral: rows.filter((row) => row.role === "collateral") };
}

/** "21.4M USDC, 1.1M USDT0": the parts of a list of token amounts, largest first, in units. */
export const amountsText = (parts: readonly PmTokenAmount[]) =>
  [...parts]
    .sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0))
    .map((part) => amountText(part.amount, part.name))
    .join(", ");

/** The share of an account's debt against the collateral it posted: a plain ratio of the two dollar estimates. */
export const debtToCollateral = (row: PmAccountRow): number | null => (row.collateralUsd > 0 ? row.debtUsd / row.collateralUsd : null);

export interface DebtRoom {
  /** Debt over collateral. */
  used: number;
  /** The loan-to-value of the collateral posted, weighted by its dollars: what new borrowing stops at. Null when a part has no price or no reserve. */
  limit: number | null;
}

/**
 * How much of its collateral an account has borrowed, and the limit of what it posted. A plain comparison of two readings:
 * it is NOT the distance to a liquidation, which also counts the perpetual positions and the other balances.
 */
export function debtRoom(row: PmAccountRow, reserves: readonly PmReserveRow[]): DebtRoom | null {
  const used = debtToCollateral(row);
  if (used === null || row.debtUsd <= 0) return null;
  let weighted = 0;
  for (const part of row.collateral) {
    const ltv = reserves.find((reserve) => reserve.token === part.token)?.ltv;
    if (part.usd === null || ltv === undefined) return { used, limit: null };
    weighted += part.usd * ltv;
  }
  return { used, limit: weighted / row.collateralUsd };
}

/** An account this close to its limit, or past it, counts as near it. */
export const NEAR_LIMIT = 0.05;

/** Among the largest borrowers read: how many are within five points of their limit, and their part of these borrowers' debt. */
export function nearLimit(rows: readonly PmAccountRow[], reserves: readonly PmReserveRow[]): { near: number; of: number; debtShare: number } | null {
  const read = rows.flatMap((row) => {
    const room = debtRoom(row, reserves);
    return room !== null && room.limit !== null ? [{ debt: row.debtUsd, near: room.used >= room.limit - NEAR_LIMIT }] : [];
  });
  if (read.length === 0) return null;
  const near = read.filter((entry) => entry.near);
  const sum = (list: typeof read) => list.reduce((total, entry) => total + entry.debt, 0);
  return { near: near.length, of: read.length, debtShare: sum(near) / sum(read) };
}

/** The ranges the history panels cut the samples to, in the page: the back sends every sample once. */
export const RANGES = [
  { value: "7d", label: "7D", ms: 7 * 86_400_000 },
  { value: "30d", label: "30D", ms: 30 * 86_400_000 },
  { value: "all", label: "All", ms: null },
] as const;
export type RangeId = (typeof RANGES)[number]["value"];

/** The samples within a range, counted back from the last sample (not from the clock: a stale read stays readable). */
export function inRange<T extends { t: number }>(points: readonly T[], range: RangeId): T[] {
  const span = RANGES.find((entry) => entry.value === range)?.ms ?? null;
  if (span === null || points.length === 0) return [...points];
  const last = points[points.length - 1].t;
  return points.filter((point) => point.t >= last - span);
}

/** A place on the time axis: the sample of that hour, or null when it is missing. */
export interface PmSlot {
  t: number;
  point: PmHistoryPoint | null;
}

/**
 * The samples on an even time axis, one place every 4 hours: a missing sample keeps its place, empty, so a line breaks there
 * instead of joining its neighbours, and the days after it stay under their own date.
 */
export function slotsOf(points: readonly PmHistoryPoint[]): PmSlot[] {
  if (points.length === 0) return [];
  const from = points[0].t;
  const placeOf = (t: number) => Math.round((t - from) / SAMPLE_MS);
  const slots = Array.from({ length: placeOf(points[points.length - 1].t) + 1 }, (_, i): PmSlot => ({ t: from + i * SAMPLE_MS, point: null }));
  for (const point of points) slots[placeOf(point.t)] = { t: point.t, point };
  return slots;
}

/** The place of the sample read at `t` on the axis `slotsOf` gives. */
export const slotAt = (slots: readonly PmSlot[], t: number): number => slots.findIndex((slot) => slot.t === t);

/** The debt past its line once the price has lost `fall`, and how many accounts hold it. */
export function pastAt(stress: PmStress, fall: number): { usd: number; accounts: number; last: PmStress["crossings"][number] | null } {
  const past = stress.crossings.filter((entry) => entry.fall <= fall + 1e-9);
  return { usd: past.reduce((total, entry) => total + entry.debtUsd, 0), accounts: past.length, last: past.length > 0 ? past[past.length - 1] : null };
}

/** One account with this share of the debt found, or more, is a large step: it moves the total by itself. */
const LARGE_STEP = 0.05;
/** The estimate does not say on which side of a round fall an account stands when its step is this close. */
const NEAR_STEP = 0.02;

export interface PastRange {
  low: ReturnType<typeof pastAt>;
  high: ReturnType<typeof pastAt>;
  /** False when a large step lies within `NEAR_STEP`: the page then writes both ends, never one figure. */
  exact: boolean;
}

/** The debt past its line at a round fall, with the two ends when one large account crosses close to it. No fall is always exact: it is the reading. */
export function pastNear(stress: PmStress, fall: number): PastRange {
  const large = stress.crossings.some((entry) => entry.debtUsd >= stress.debtUsd * LARGE_STEP && entry.fall > fall - NEAR_STEP + 1e-9 && entry.fall <= fall + NEAR_STEP + 1e-9);
  if (fall === 0 || !large) return { low: pastAt(stress, fall), high: pastAt(stress, fall), exact: true };
  return { low: pastAt(stress, Math.max(0, fall - NEAR_STEP)), high: pastAt(stress, Math.min(stress.maxFall, fall + NEAR_STEP)), exact: false };
}

/** `$50.2M`, or `$7.8M to $49.2M` next to a large step. */
export const pastText = ({ low, high, exact }: PastRange) => (exact ? usdText(high.usd) : `${usdText(low.usd)} to ${usdText(high.usd)}`);
export const pastCountText = ({ low, high, exact }: PastRange) => (exact ? formatCount(high.accounts) : `${formatCount(low.accounts)} to ${formatCount(high.accounts)}`);

/** The account that moves the total most, `null` when none holds a large share of the debt found. */
export function largestStep(stress: PmStress): PmStress["crossings"][number] | null {
  const [first] = [...stress.crossings].sort((a, b) => b.debtUsd - a.debtUsd);
  return first && first.debtUsd >= stress.debtUsd * LARGE_STEP ? first : null;
}

/** A step in words, to the whole percent: the estimate says no more. */
export const stepText = (step: PmStress["crossings"][number]) => `${usdText(step.debtUsd)} at about ${fallText(Math.round(step.fall * 100) / 100)}`;

/** A fall as the page writes it: `-20%`, `-18.4%`; `0%` when the price has not moved. */
export const fallText = (fall: number) => (fall === 0 ? "0%" : `-${(fall * 100).toFixed(1).replace(".0", "")}%`);

/** A day the price of the token fell by `FALL_DAY` or more counts as a day of fall. */
export const FALL_DAY = 0.05;
const DAY_MS = 86_400_000;
const SAMPLE_MS = 4 * 3_600_000;

export interface FallDay {
  /** The samples the day is measured between: the last one of the day before, and its own last one. */
  from: number;
  to: number;
  /** Start of the UTC day. */
  day: number;
  /** Change of the price and of the units supplied, as fractions. */
  price: number;
  supplied: number;
}

/**
 * The UTC days the price fell by `FALL_DAY` or more, from the last sample of one day to the last of the next. A day not over
 * when the samples were read (its 20:00 sample can already be there), or next to a day with no sample or no price, is left
 * out: it is not compared with anything else.
 */
export function fallDays(points: readonly PmHistoryPoint[], readAt: number): FallDay[] {
  const closes: Array<{ day: number; index: number }> = [];
  points.forEach((point, index) => {
    const day = Math.floor(point.t / DAY_MS);
    if (closes[closes.length - 1]?.day === day) closes[closes.length - 1].index = index;
    else closes.push({ day, index });
  });
  return closes.flatMap(({ day, index }, i) => {
    const before = closes[i - 1];
    if (!before || before.day !== day - 1 || points[index].t + SAMPLE_MS < (day + 1) * DAY_MS || (day + 1) * DAY_MS > readAt) return [];
    const [a, b] = [points[before.index], points[index]];
    if (a.oraclePx === null || b.oraclePx === null || a.oraclePx <= 0 || a.supplied <= 0) return [];
    const price = b.oraclePx / a.oraclePx - 1;
    return price <= -FALL_DAY ? [{ from: before.index, to: index, day: day * DAY_MS, price, supplied: b.supplied / a.supplied - 1 }] : [];
  });
}

/** The first and the last sample with a price, and what the price and the units supplied did between them. */
export function pricedSpan(points: readonly PmHistoryPoint[]) {
  const priced = points.filter((point): point is PmHistoryPoint & { oraclePx: number } => point.oraclePx !== null && point.oraclePx > 0);
  if (priced.length < 2) return null;
  const [first, last] = [priced[0], priced[priced.length - 1]];
  return { first, last, price: last.oraclePx / first.oraclePx - 1, supplied: first.supplied > 0 ? last.supplied / first.supplied - 1 : null };
}

/** A token amount on the axis of a chart, whole marks only: `800M`, `25M`, `4K`, `500`. */
export function unitsAxis(value: number): string {
  const abs = Math.abs(value);
  const whole = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  if (abs >= 1e9) return `${whole(value / 1e9)}B`;
  if (abs >= 1e6) return `${whole(value / 1e6)}M`;
  if (abs >= 1e3) return `${whole(value / 1e3)}K`;
  return whole(value);
}
