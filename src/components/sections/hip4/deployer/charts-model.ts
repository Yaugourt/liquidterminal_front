import type { Hip4Category, Hip4DeployerMarket } from "@/services/hip4";

/**
 * What the charts of one deployer's page take from its open markets, with no React and no HTTP in it. A figure that was
 * not read is `null`, never 0.
 */

const DAY_MS = 86_400_000;

/** Under this many points a curve, a calendar or a set of dots says nothing: the figures of the table are enough. */
export const MIN_POINTS = 5;

/** The most days a calendar draws: a market that closes later is counted in words. */
export const CALENDAR_DAYS = 60;

export interface CalendarDay {
  /** Midnight UTC. */
  at: number;
  markets: number;
}

export interface ClosingCalendar {
  /** One per UTC day, from the day of the read to the last one with a closing, the empty days kept. */
  days: CalendarDay[];
  /** Live markets drawn, and the days that hold at least one. */
  drawn: number;
  busyDays: number;
  /** Left out: past their closing time and awaiting a result, closing after the last day drawn, with no closing time. */
  awaiting: number;
  later: number;
  noTime: number;
}

const dayOf = (ms: number): number => Math.floor(ms / DAY_MS) * DAY_MS;

export function closingCalendar(rows: readonly Hip4DeployerMarket[], readAt: number | null): ClosingCalendar {
  const awaiting = rows.filter((row) => row.status === "awaiting").length;
  const live = rows.filter((row) => row.status === "live");
  const times = live.flatMap((row) => (row.closesAt === null ? [] : [row.closesAt]));
  const noTime = live.length - times.length;
  if (times.length === 0) return { days: [], drawn: 0, busyDays: 0, awaiting, later: 0, noTime };
  const first = dayOf(readAt ?? Math.min(...times));
  const end = first + CALENDAR_DAYS * DAY_MS;
  const counts = new Map<number, number>();
  let later = 0;
  for (const time of times) {
    const day = Math.max(first, dayOf(time));
    if (day >= end) later += 1;
    else counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const last = Math.max(first, ...counts.keys());
  const days: CalendarDay[] = [];
  for (let at = first; counts.size > 0 && at <= last; at += DAY_MS) days.push({ at, markets: counts.get(at) ?? 0 });
  return { days, drawn: times.length - later, busyDays: counts.size, awaiting, later, noTime };
}

export interface Concentration {
  /** The share of the deployer's contracts held by its first N markets, N being the place in the list plus one. */
  shares: number[];
  /** The fewest markets that hold half of the contracts; null when the listed markets do not reach it. */
  half: number | null;
  /** Listed markets with no contract in the window, and those whose contracts are not read: neither is on the curve. */
  untraded: number;
  unread: number;
}

/**
 * The cumulative share of the contracts by rank. `whole` is the deployer's total, asked only when the list is not every
 * market; null when there is nothing to take a share of.
 */
export function concentration(rows: readonly Hip4DeployerMarket[], whole: number | null = null): Concentration | null {
  const read = rows.flatMap((row) => (row.contracts24h === null ? [] : [row.contracts24h]));
  const traded = read.filter((value) => value > 0).sort((a, b) => b - a);
  const total = whole ?? traded.reduce((sum, value) => sum + value, 0);
  if (traded.length === 0 || total <= 0) return null;
  let held = 0;
  const shares = traded.map((value) => {
    held += value;
    return Math.min(1, held / total);
  });
  const half = shares.findIndex((share) => share >= 0.5);
  return { shares, half: half < 0 ? null : half + 1, untraded: read.length - traded.length, unread: rows.length - read.length };
}

export interface TurnoverPoint {
  id: string;
  title: string;
  category: Hip4Category;
  contracts: number;
  collateral: number;
  /** Contracts traded in 24 h for each USDC locked. */
  ratio: number;
}

export interface Turnover {
  points: TurnoverPoint[];
  /** Left out: no USDC locked (nothing to divide by), and a figure not read. */
  empty: number;
  unread: number;
}

export function turnover(rows: readonly Hip4DeployerMarket[]): Turnover {
  const points: TurnoverPoint[] = [];
  let empty = 0;
  let unread = 0;
  for (const { kind, id, title, category, contracts24h, collateralUsdc } of rows) {
    if (contracts24h === null || collateralUsdc === null) unread += 1;
    else if (collateralUsdc <= 0) empty += 1;
    else points.push({ id: `${kind}-${id}`, title, category, contracts: contracts24h, collateral: collateralUsdc, ratio: contracts24h / collateralUsdc });
  }
  return { points, empty, unread };
}

/** The middle value, the mean of the two middle ones for an even count; null under `MIN_POINTS` values. */
export function median(values: readonly number[]): number | null {
  if (values.length < MIN_POINTS) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * The top of the scale of the ratios: the largest one, unless it is over three times the 95th of a hundred, which then
 * sets the scale so the others stay readable. Rounded up to 1, 2 or 5 times a power of ten.
 */
export function turnoverCeiling(ratios: readonly number[]): number {
  if (ratios.length === 0) return 1;
  const sorted = [...ratios].sort((a, b) => a - b);
  const most = sorted[sorted.length - 1];
  const high = sorted[Math.ceil(sorted.length * 0.95) - 1];
  const top = most <= high * 3 ? most : high;
  if (top <= 0) return most > 0 ? most : 1;
  const unit = 10 ** Math.floor(Math.log10(top));
  return [1, 2, 5, 10].map((step) => step * unit).find((value) => value >= top) ?? top;
}

/** What the page draws of a deployer's markets: a chart under its floor is not drawn. */
export function chartsOf(rows: readonly Hip4DeployerMarket[], readAt: number | null) {
  return {
    calendar: closingCalendar(rows, readAt).busyDays >= MIN_POINTS,
    concentration: (concentration(rows)?.shares.length ?? 0) >= MIN_POINTS,
    turnover: turnover(rows).points.length >= MIN_POINTS,
  };
}
