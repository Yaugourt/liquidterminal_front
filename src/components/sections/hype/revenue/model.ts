import type { IncomeOrigin, OriginMeta, RevenueDaily, RevenueQuarters, IncomeWindowKey } from "@/services/hype";
import { plural } from "../shared/format";
import type { IncomeBarDay } from "../shared/income";
import { originNames } from "../shared/labels";
import { medianOf } from "../shared/stats";

export { heldTop, medianOf } from "../shared/stats";

export type DailyRange = "30d" | "90d" | "52w" | "all";
const DAYS: Record<DailyRange, number> = { "30d": 30, "90d": 90, "52w": 364, all: Number.POSITIVE_INFINITY };

/** The first day the fees of perps and spot are known: auctions are known earlier, but a day without its fees is not an income. */
export function feesStart(origins: readonly OriginMeta[]): string | null {
  const firsts = origins.filter((meta) => meta.origin === "perp" || meta.origin === "spot").flatMap((meta) => meta.firstDay ?? []);
  return firsts.length > 0 ? firsts.sort()[firsts.length - 1] : null;
}

/** The days of a range as rows, from the first day the fees are known. */
export function dailyRows(daily: RevenueDaily, range: DailyRange, start: string | null): IncomeBarDay[] {
  const missing = new Map<string, readonly IncomeOrigin[]>(daily.incompleteDays.map((row) => [row.day, row.missing]));
  const { usd } = daily;
  const rows = daily.days.map((day, i) => ({
    day,
    byOrigin: { perp: usd.perp[i], spot: usd.spot[i], hip4: usd.hip4[i], hip1: usd.hip1[i], hip3: usd.hip3[i], priority: usd.priority[i], reserve: usd.reserve[i] },
    missing: missing.get(day) ?? [],
    totalUsd: daily.total[i],
    totalExcludingReserveUsd: daily.totalExcludingReserve[i],
  }));
  const known = start === null ? rows : rows.filter((row) => row.day >= start);
  return Number.isFinite(DAYS[range]) ? known.slice(-DAYS[range]) : known;
}

/* ---- the income of a day in HYPE ---- */

export type HypeRange = "90d" | "52w" | "all";
/** The line behind the days: the median of 30 days, given when at least 20 of them are known. */
const MEDIAN_DAYS = 30;
const MEDIAN_NEEDS = 20;

export interface IncomeHypeDay {
  day: string;
  /** Income of the day without the reserve payments, and the close of HYPE that day; null when not known. */
  usd: number | null;
  closeUsd: number | null;
  /** The first over the second: how much HYPE the day's income would buy. Null when either is missing, never 0. */
  hype: number | null;
  /** Median of the 30 days that end on this one. */
  median: number | null;
  /** The part of `usd` that is worked out rather than counted. */
  estimatedUsd: number;
}

const knownHype = (rows: readonly IncomeHypeDay[]) => rows.flatMap((row) => row.hype ?? []);

/** Every day from the first one that has both an income and a close. */
export function incomeInHype(daily: RevenueDaily): IncomeHypeDay[] {
  const all = daily.days.map((day, i) => {
    const usd = daily.totalExcludingReserve[i];
    const closeUsd = daily.closeUsd[i];
    return { day, usd, closeUsd, hype: usd !== null && closeUsd !== null && closeUsd > 0 ? usd / closeUsd : null, median: null, estimatedUsd: daily.estimated[i] ?? 0 };
  });
  const first = all.findIndex((row) => row.hype !== null);
  const rows: IncomeHypeDay[] = first === -1 ? [] : all.slice(first);
  return rows.map((row, i) => {
    const known = knownHype(rows.slice(Math.max(0, i + 1 - MEDIAN_DAYS), i + 1));
    return { ...row, median: known.length >= MEDIAN_NEEDS ? medianOf(known) : null };
  });
}
export const hypeRange = (rows: readonly IncomeHypeDay[], range: HypeRange) => (range === "all" ? rows : rows.slice(-DAYS[range]));

export interface IncomeHypeSummary {
  /** Median of the last 30 days of the answer, and of the same 30 days one year before. */
  last: { from: string; to: string; median: number };
  yearBefore: { from: string; to: string; median: number } | null;
  highest: IncomeHypeDay & { hype: number };
  lowest: IncomeHypeDay & { hype: number };
  /** The estimated part of the income of the days shown. */
  estimatedShare: number | null;
  notKnown: number;
}
/** The figures of a range. Null when no day of it can be divided. */
export function incomeHypeSummary(all: readonly IncomeHypeDay[], shown: readonly IncomeHypeDay[]): IncomeHypeSummary | null {
  const known = shown.filter((row): row is IncomeHypeDay & { hype: number } => row.hype !== null);
  const span = (rows: readonly IncomeHypeDay[]) => {
    const values = knownHype(rows);
    return values.length >= MEDIAN_NEEDS ? { from: rows[0].day, to: rows[rows.length - 1].day, median: medianOf(values) ?? 0 } : null;
  };
  const last = span(all.slice(-MEDIAN_DAYS));
  if (known.length === 0 || last === null) return null;
  const usd = known.reduce((sum, row) => sum + (row.usd ?? 0), 0);
  return {
    last,
    yearBefore: all.length >= 365 + MEDIAN_DAYS ? span(all.slice(-365 - MEDIAN_DAYS, -365)) : null,
    highest: known.reduce((best, row) => (row.hype > best.hype ? row : best)),
    lowest: known.reduce((best, row) => (row.hype < best.hype ? row : best)),
    estimatedShare: usd > 0 ? known.reduce((sum, row) => sum + row.estimatedUsd, 0) / usd : null,
    notKnown: shown.length - known.length,
  };
}

export interface IncomeHypeQuarter {
  /** "2026-Q4". */
  quarter: string;
  /** Days of the quarter with an income and a close. */
  days: number;
  medianHype: number;
  medianUsd: number;
  medianCloseUsd: number;
}
/** The median day of each calendar quarter, oldest first: is it the income that moved, or the price of HYPE? */
export function incomeHypeQuarters(rows: readonly IncomeHypeDay[]): IncomeHypeQuarter[] {
  const groups = new Map<string, IncomeHypeDay[]>();
  for (const row of rows) {
    if (row.hype === null) continue;
    const quarter = `${row.day.slice(0, 4)}-Q${Math.ceil(Number(row.day.slice(5, 7)) / 3)}`;
    groups.set(quarter, [...(groups.get(quarter) ?? []), row]);
  }
  const median = (days: readonly IncomeHypeDay[], of: (row: IncomeHypeDay) => number | null) => medianOf(days.flatMap((row) => of(row) ?? [])) ?? 0;
  return [...groups].map(([quarter, days]) => ({ quarter, days: days.length, medianHype: median(days, (row) => row.hype), medianUsd: median(days, (row) => row.usd), medianCloseUsd: median(days, (row) => row.closeUsd) }));
}

export type Quarter = RevenueQuarters["quarters"][number];
export const knownQuarters = (quarters: readonly Quarter[], start: string | null) => (start === null ? quarters : quarters.filter((row) => row.to >= start));
/** Whether the fees start inside the quarter: its auctions are known from its first day, its fees are not. */
export const feesStartIn = (q: Quarter, start: string | null) => start !== null && q.from < start && start <= q.to;
/**
 * What the total of a quarter lacks, in words: origins never read, or days that lack one. Null when every day of it has all
 * its origins. A quarter that is over is not for that complete.
 */
export function quarterLacks(q: Quarter, notRead: readonly IncomeOrigin[]): { short: string; names: string | null } | null {
  if (q.completeDays >= q.days) return null;
  const origins = notRead.filter((origin) => q.byOrigin[origin] === null);
  if (origins.length > 0) return { short: `${plural(origins.length, "origin")} not read`, names: originNames(origins) };
  return { short: `${q.days - q.completeDays} of ${plural(q.days, "day")} lack an origin`, names: null };
}
/** "Q4 2026", or "Q4 '26" on an axis. */
export const quarterText = (key: string, short = false) => {
  const [year, quarter] = key.split("-");
  return `${quarter} ${short ? `'${year.slice(2)}` : year}`;
};

export const WINDOW_LABEL: Record<IncomeWindowKey, string> = { lastFullDay: "Last full day", "7d": "7 days", "30d": "30 days", "52w": "52 weeks", all: "All" };
/** The reserve panel is a timeline and a table of the same payments: a question where the timeline is, a name for the table alone. */
export const RESERVE_TITLE = { chart: "When does the reserve yield pay?", table: "Reserve yield payments" } as const;
export const RECIPIENT = {
  assistanceFund: { label: "Assistance Fund", sub: "HYPE it bought", what: "The HYPE it bought" },
  burnedPriority: { label: "Burned", sub: "priority fees, HYPE", what: "The priority fees, paid in HYPE" },
  hlpVault: { label: "HLP vault", sub: "its part of the fees", what: "Its part of the fees" },
  deployers: { label: "Deployers", sub: "their part of the fees", what: "Their part of the fees" },
} as const;
