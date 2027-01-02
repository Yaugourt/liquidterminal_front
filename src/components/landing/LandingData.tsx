"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useDataFetching } from "@/hooks/useDataFetching";
import { fetchDashboardGlobalStats, type DashboardGlobalStats } from "@/services/dashboard";
import { usePerpGlobalStats } from "@/services/market/perp/hooks/usePerpGlobalStats";
import { useRevenueBreakdown, type RevenueBreakdown, type RevenueDay } from "@/services/market/revenue";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactHype, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { Spark } from "@/components/socle/Spark";
import type { FigureId } from "./sections";

/** A visitor reads the landing, they do not trade on it: one minute is enough. */
const REFRESH_MS = 60_000;
/** A daily series whose last day is older than this is not shown as "the last 30 days". */
const MAX_LAG_DAYS = 3;
const DAY_MS = 86_400_000;

interface TileFigure {
  label: string;
  value: string | null;
  series?: number[];
}

interface LandingFigures {
  loading: Record<"perp" | "home" | "revenue", boolean>;
  live: { label: string; value: string | null; pending: boolean }[];
  liveReadAt: number | null;
  tiles: Record<FigureId, TileFigure & { pending: boolean }>;
  revenueReadAt: number | null;
}

const Context = createContext<LandingFigures | null>(null);

const positive = (n: number | null | undefined): number | null => (n != null && Number.isFinite(n) && n > 0 ? n : null);

type Origin = "perp" | "spot" | "hip3" | "hip4" | "priority" | "total";
const OK = ["ok", "stale"];

/** Sum of an origin over the complete UTC days its source covers, or null when the source has a hole. */
function income(breakdown: RevenueBreakdown | null, origin: Origin): { usd: number; label: string; series: number[] } | null {
  if (!breakdown) return null;
  const { sourceStatus: status, coverage } = breakdown.meta;
  const statusOf = { perp: status.perpSpot, spot: status.perpSpot, hip3: status.hip3, hip4: status.hip4, priority: status.priority };
  const needed = origin === "total" ? Object.values(statusOf).concat(status.hip1) : [statusOf[origin]];
  if (needed.some((s) => !OK.includes(s))) return null;

  const yesterday = new Date(Date.now() - DAY_MS).toISOString().slice(0, 10);
  const ends = [yesterday];
  if (coverage && (origin === "perp" || origin === "spot" || origin === "total")) ends.push(coverage.perpSpot ?? "");
  if (coverage && (origin === "priority" || origin === "total")) ends.push(coverage.priority ?? "");
  const end = ends.sort()[0];
  const days = breakdown.days.filter((day: RevenueDay) => day.date <= end);
  const last = days.at(-1);
  if (!last || Date.now() - Date.parse(`${last.date}T00:00:00Z`) > (MAX_LAG_DAYS + 1) * DAY_MS) return null;
  const series = days.map((day) => day[origin]);
  return { usd: series.reduce((sum, value) => sum + value, 0), label: `${days.length} days to ${formatUtcDay(last.date)}`, series };
}

/**
 * The live figures of the landing, for every client part below it: three
 * answers the backend already keeps in its own cache, shared by all visitors.
 */
export function LandingData({ children }: { children: ReactNode }) {
  const perp = usePerpGlobalStats(REFRESH_MS);
  const home = useDataFetching<DashboardGlobalStats>({ fetchFn: fetchDashboardGlobalStats, refreshInterval: REFRESH_MS });
  const revenue = useRevenueBreakdown("30d");

  const value = useMemo<LandingFigures>(() => {
    const loading = { perp: perp.isLoading, home: home.isLoading, revenue: revenue.isLoading };
    const usd = (n: number | null | undefined) => formatUsdFigure(positive(n)) || null;
    const staked = positive(home.data?.totalHypeStake);
    const hype = staked === null ? null : `${compactHype(staked)} HYPE`;
    const tile = (origin: Origin, what: string, drawn = false) => {
      const sum = income(revenue.breakdown, origin);
      return { label: sum ? `${what}, ${sum.label}` : what, value: sum ? formatUsdFigure(sum.usd) : null, series: drawn ? sum?.series : undefined, pending: loading.revenue };
    };
    const reads = [perp.dataUpdatedAt, home.dataUpdatedAt].filter((at): at is number => at != null);
    return {
      loading,
      live: [
        { label: "Native perp volume, 24h", value: usd(perp.stats?.totalVolume24h), pending: loading.perp },
        { label: "Native open interest", value: usd(perp.stats?.totalOpenInterest), pending: loading.perp },
        { label: "HYPE staked", value: staked === null ? null : compactHype(staked), pending: loading.home },
      ],
      // The older of the two readings: neither figure is older than what the line says.
      liveReadAt: reads.length ? Math.min(...reads) : null,
      tiles: {
        perp: tile("perp", "Perp fees", true),
        spot: tile("spot", "Spot fees", true),
        hip3: tile("hip3", "Auction proceeds"),
        hip4: tile("hip4", "Fees"),
        priority: tile("priority", "Burned"),
        hype: tile("total", "Earned by Hyperliquid"),
        staked: { label: "Staked now", value: hype, pending: loading.home },
        vaults: { label: "Held in vaults now", value: usd(home.data?.vaultsTvl), pending: loading.home },
      },
      revenueReadAt: revenue.dataUpdatedAt ?? null,
    };
  }, [perp.stats, perp.isLoading, perp.dataUpdatedAt, home.data, home.isLoading, home.dataUpdatedAt, revenue.breakdown, revenue.isLoading, revenue.dataUpdatedAt]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function useFigures(): LandingFigures {
  const figures = useContext(Context);
  if (!figures) throw new Error("Landing figures are read inside <LandingData>");
  return figures;
}

/** Holds a figure's place while it loads, so nothing moves when it lands. */
function Pending({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block rounded-control bg-border-strong/60 motion-safe:animate-pulse", className)} />;
}

/** Three figures of the network under the hero's button, with their source and read time. */
export function LiveLine() {
  const { live, liveReadAt } = useFigures();
  const pending = live.some((figure) => figure.pending);
  const failed = !pending && live.every((figure) => figure.value === null);
  return (
    <div className="min-h-[84px] min-[761px]:min-h-[70px]" aria-busy={pending}>
      {failed ? (
        <p data-raster-guard className="max-w-[420px] text-[14px] leading-6 text-text-secondary">
          The live figures cannot be read right now.
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-[1.25fr_1fr_1fr] gap-x-4 min-[761px]:flex min-[761px]:gap-x-10">
            {live.map((figure) => (
              <div key={figure.label} data-raster-guard className="flex min-w-0 flex-col justify-between">
                <dt className="text-[12px] leading-4 text-text-tertiary min-[761px]:text-[13px]">{figure.label}</dt>
                <dd className="mono mt-1 whitespace-nowrap text-[15px] leading-6 text-text-primary min-[761px]:text-[18px]">
                  {figure.pending ? <Pending className="h-4 w-20 align-middle" /> : figure.value ?? <span className="font-sans text-[13px] text-text-tertiary">Unavailable</span>}
                </dd>
              </div>
            ))}
          </dl>
          <p data-raster-guard className="mt-2 flex items-center gap-2 text-[12px] leading-5 text-text-tertiary">
            <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", liveReadAt ? "bg-brand" : "bg-surface-3")} />
            {liveReadAt ? `Source: Hyperliquid. Read ${formatReadTime(liveReadAt, "stamp")}` : "Source: Hyperliquid. Reading"}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * The figure of a section tile. When it cannot be read the tile keeps its text:
 * a phone, which shows the figure in place of the line, gets the line back.
 */
export function TileFigureLine({ id, line, large = false }: { id: FigureId; line: string; large?: boolean }) {
  const figure = useFigures().tiles[id];
  if (!figure.pending && figure.value === null) return <span className="block text-[13px] leading-[18px] text-text-secondary min-[761px]:hidden">{line}</span>;
  return (
    <span data-raster-guard="box" className="flex items-end justify-between gap-4">
      <span className="min-w-0">
        <span className={cn("mono block text-text-primary", large ? "text-[22px] leading-7 min-[761px]:text-[28px] min-[761px]:leading-9" : "text-[16px] leading-6 min-[761px]:text-[18px]")}>
          {figure.pending ? <Pending className={large ? "h-6 w-28" : "h-4 w-16"} /> : figure.value}
        </span>
        <span className="block text-[12px] leading-4 text-text-secondary">{figure.label}</span>
      </span>
      {figure.series && <Spark values={figure.series} width={128} height={36} label={`${figure.label}, by day`} className="shrink-0 max-[760px]:w-20" />}
    </span>
  );
}

/** Where the figures of the tiles come from, and when they were read. */
export function TilesSource() {
  const { revenueReadAt, tiles } = useFigures();
  const pending = Object.values(tiles).some((tile) => tile.pending);
  const failed = !pending && Object.values(tiles).every((tile) => tile.value === null);
  return (
    <p className="mt-4 min-h-5 text-[12px] leading-5 text-text-tertiary">
      {failed
        ? "The figures of the sections cannot be read right now."
        : `Sources: Hyperliquid, HypeDexer, Liquid Terminal. Full UTC days. Spot fees, priority fees and HIP-3 auctions are estimates.${revenueReadAt ? ` Read ${formatReadTime(revenueReadAt, "stamp")}` : ""}`}
    </p>
  );
}
