"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import {
  CardHead,
  KpiRibbon,
  AuroraAreaChart,
  ChartSkeleton,
  ShareTile,
  SourceBadge,
  chartPalette,
  type KpiCell,
} from "@/components/common";
import { compactUsd } from "@/lib/formatters/numberFormatting";
import { useDailyVolume } from "@/services/market/market-volume";

/** Midnight-UTC epoch for a `YYYY-MM-DD` day, so the x-axis ignores local tz. */
function dayToTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function fmtDay(date: string): string {
  return new Date(dayToTime(date)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Market-wide traded volume per day over the trailing window.
 *
 * The current UTC day is still accumulating, so it is charted separately as a
 * "today so far" figure rather than plotted as a full bar that would read as a
 * volume collapse. The trend line covers complete days only.
 */
export function MarketVolumeCard() {
  const { days, isLoading, error } = useDailyVolume();

  const model = useMemo(() => {
    if (days.length === 0) return null;
    const todayUtc = new Date().toISOString().slice(0, 10);

    const partial = days.find((d) => d.date === todayUtc) ?? null;
    const complete = days.filter((d) => d.date !== todayUtc);
    if (complete.length === 0) return null;

    const chartData = complete
      .map((d) => ({ time: dayToTime(d.date), value: d.volume }))
      .filter((p) => Number.isFinite(p.time));

    const total = complete.reduce((s, d) => s + d.volume, 0);
    const avg = total / complete.length;
    const latest = complete[complete.length - 1];

    return { chartData, total, avg, latest, partial, spanDays: complete.length };
  }, [days]);

  if (isLoading && days.length === 0) {
    return (
      <Card className="flex flex-col overflow-hidden">
        <div className="p-3 h-[300px]">
          <ChartSkeleton minHeight="min-h-[260px]" />
        </div>
      </Card>
    );
  }
  if (!model) {
    return (
      <Card className="px-3.5 py-10 text-center text-[12px] text-text-tertiary">
        {error ? "Market volume unavailable right now" : "No daily volume yet"}
      </Card>
    );
  }

  const cells: KpiCell[] = [
    {
      key: "total",
      label: "Cumulative",
      value: compactUsd(model.total),
      sub: `last ${model.spanDays}d`,
    },
    { key: "avg", label: "Daily average", value: compactUsd(model.avg) },
    {
      key: "latest",
      label: "Latest full day",
      value: compactUsd(model.latest.volume),
      sub: fmtDay(model.latest.date),
    },
    ...(model.partial
      ? [
          {
            key: "today",
            label: "Today so far",
            value: compactUsd(model.partial.volume),
            sub: "in progress",
            tone: "gold" as const,
          },
        ]
      : []),
  ];

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHead
        title="Market volume"
        tag="daily · complete days"
        actions={
          <>
            <SourceBadge source="hypedexer" status="ok" />
            <ShareTile src="/api/tile/volume-10d" filename="market-volume" />
          </>
        }
      />

      <KpiRibbon cells={cells} />

      <div className="border-t border-border-subtle p-3 h-[260px]">
        <AuroraAreaChart
          data={model.chartData}
          height={230}
          lineColor={chartPalette.accent}
          formatValue={(v) => compactUsd(v)}
          formatTime={(t) =>
            new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
          }
        />
      </div>
    </Card>
  );
}
