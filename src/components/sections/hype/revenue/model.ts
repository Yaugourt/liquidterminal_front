import type { IncomeOrigin, OriginMeta, RevenueDaily, RevenueQuarters, IncomeWindowKey } from "@/services/hype";
import type { IncomeBarDay } from "../shared/income";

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

export type Quarter = RevenueQuarters["quarters"][number];
export const knownQuarters = (quarters: readonly Quarter[], start: string | null) => (start === null ? quarters : quarters.filter((row) => row.to >= start));
/** "Q4 2026", or "Q4 '26" on an axis. */
export const quarterText = (key: string, short = false) => {
  const [year, quarter] = key.split("-");
  return `${quarter} ${short ? `'${year.slice(2)}` : year}`;
};

export const WINDOW_LABEL: Record<IncomeWindowKey, string> = { lastFullDay: "Last full day", "7d": "7 days", "30d": "30 days", "52w": "52 weeks", all: "All" };
export const RECIPIENT = {
  assistanceFund: { label: "Assistance Fund", sub: "HYPE it bought" },
  burnedPriority: { label: "Burned", sub: "priority fees, HYPE" },
  hlpVault: { label: "HLP vault", sub: "its part of the fees" },
  deployers: { label: "Deployers", sub: "their part of the fees" },
} as const;
