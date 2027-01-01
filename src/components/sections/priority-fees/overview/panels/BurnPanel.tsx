"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { Block, PfDaily, PfHourly, PriorityFeesOverview } from "@/services/priority-fees";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, dailyMedian, hypeText, median, usdText } from "../model";
import type { PfRead } from "../read";
import { Twin, useTwinPart } from "../../shared/Twin";
import { BurnBars, type TimeBar } from "./BurnBars";
import { BurnDaysTable, BurnHoursTable } from "./BurnTable";

type Range = "24h" | "30d" | "90d" | "all";
type Measure = "hype" | "fills";
const RANGES = [
  { value: "24h" as const, label: "24h" },
  { value: "30d" as const, label: "30d" },
  { value: "90d" as const, label: "90d" },
  { value: "all" as const, label: "All" },
];
const MEASURES = [
  { value: "hype" as const, label: "HYPE" },
  { value: "fills" as const, label: "Fills" },
];
const DAY_MS = 86_400_000;
const EXPECTED = ["hypedexer"] as const;
const dayMs = (day: string) => Date.parse(`${day}T00:00:00Z`);

/**
 * The HYPE burned by the order priority over time: hourly slices for the last 24 hours (or the fills that paid), daily
 * totals for 30 days, 90 days or every day the source serves. The daily median is a line, the peak and the total are
 * figures. A span the source does not serve is hatched. The gossip burn is not drawn: its auctions are read for the last
 * 24 hours only and it is another mechanism (the legend says so). In Tables the same range is rows, a day or a slice
 * each, with the fills, the addresses and what a fill paid.
 */
export function BurnPanel({ read, height }: { read: PfRead; height: number }) {
  const part = useTwinPart();
  const [range, setRange] = useState<Range>("30d");
  const [asked, setMeasure] = useState<Measure>("hype");
  // The rows have both measures.
  const measure = part === "table" ? "hype" : asked;
  const hourly = range === "24h";
  const pick = (answer: PriorityFeesOverview): Block<PfHourly | PfDaily> => (hourly ? answer.hourly : answer.daily);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (d) => ("slices" in d ? d.slices.length === 0 : d.days.length === 0) });
  const hourlyData = read.data?.hourly.data ?? null;
  const dailyData = read.data?.daily.data ?? null;

  const view = useMemo(() => {
    if (hourly) {
      if (!hourlyData || hourlyData.slices.length === 0) return null;
      const slices = hourlyData.slices;
      const bars: TimeBar[] = slices.map((s) => {
        const value = measure === "hype" ? s.hype : s.fills;
        return { start: s.start, end: s.end, value, name: `${formatUtcClock(s.start)} to ${formatUtcClock(s.end)} UTC`, facts: [measure === "hype" ? { label: "Burned", value: `${hypeText(value)} HYPE` } : { label: "Fills that paid", value: countText(value) }] };
      });
      const values = bars.map((b) => b.value);
      const peak = bars.reduce((p, b) => (b.value > p.value ? b : p), bars[0]);
      return {
        bars,
        from: slices[0].start,
        to: slices[slices.length - 1].end,
        total: values.reduce((s, v) => s + v, 0),
        median: null as number | null,
        typical: median(values),
        peak,
        peakText: `${formatUtcClock(peak.start)} UTC`,
        axis: (ms: number) => formatUtcClock(ms),
        partial: false,
        days: null as PfDaily["days"] | null,
      };
    }
    if (!dailyData || dailyData.days.length === 0) return null;
    const all = dailyData.days;
    const last = dayMs(all[all.length - 1].day) + DAY_MS;
    const from = range === "all" ? dayMs(all[0].day) : last - (range === "30d" ? 30 : 90) * DAY_MS;
    const days = all.filter((d) => dayMs(d.day) >= from);
    const bars: TimeBar[] = days.map((d) => ({
      start: dayMs(d.day),
      end: dayMs(d.day) + DAY_MS,
      value: d.hype,
      partial: d.partial,
      name: formatUtcDay(d.day),
      facts: [{ label: "Burned", value: `${hypeText(d.hype)} HYPE` }, ...(d.closeUsd !== null ? [{ label: "At the close, est.", value: usdText(d.hype * d.closeUsd) }] : [])],
    }));
    const full = days.filter((d) => !d.partial);
    const peakDay = full.reduce((p, d) => (d.hype > p.hype ? d : p), full[0] ?? days[0]);
    return {
      bars,
      from,
      to: last,
      total: full.reduce((s, d) => s + d.hype, 0),
      median: dailyMedian(days),
      typical: null as number | null,
      peak: { value: peakDay.hype },
      peakText: formatUtcDay(peakDay.day),
      // The right end of the axis is the end of the last day: it is named by that day, not by the next one.
      axis: (ms: number) => formatUtcDay(ms === last ? last - DAY_MS : ms),
      partial: days.some((d) => d.partial),
      days,
      served: days.length,
      expected: Math.round((last - from) / DAY_MS),
    };
  }, [hourly, hourlyData, dailyData, range, measure]);

  const unit = hourly && measure === "fills" ? "fills" : "HYPE";
  const valueText = (v: number) => (unit === "fills" ? countText(v) : hypeText(v));
  const answered = hourlyData ? `${hourlyData.answered} of ${hourlyData.expected} hourly answers` : null;
  const coverage = view && "served" in view && view.served !== undefined && view.served < view.expected ? `${view.served} of ${view.expected} days served` : null;
  const claim = view ? `${valueText(view.total)} ${unit} burned as order priority over ${range === "all" ? "every day served" : range}.` : undefined;

  return (
    <Panel
      id="pf-burn"
      title="Burn over time"
      suffix={hourly ? "hourly, UTC" : "daily, UTC"}
      controlWraps
      control={
        <div className="flex flex-wrap items-center gap-2">
          {hourly && part === "chart" && <PanelSegment label="Measure" options={MEASURES} value={measure} onChange={setMeasure} />}
          <PanelSegment label="Range" options={RANGES} value={range} onChange={setRange} />
        </div>
      }
      capture={{ filename: `priority-burn-${range}${part === "table" ? "-table" : ""}`, claim }}
      figures={
        view && (
          <Figures>
            <Figure label={hourly ? `Total, 24h, ${unit}` : "Total of full days, HYPE"} value={valueText(view.total)} sub={hourly ? answered ?? undefined : coverage ?? undefined} />
            {hourly ? (
              <Figure label={`Typical hour, ${unit}`} size="sm" value={view.typical === null ? <NoData reason="No slice read" /> : valueText(view.typical)} sub="Median of the slices" />
            ) : (
              <Figure label="Median day, HYPE" size="sm" value={view.median === null ? <NoData reason="No full day in the range" /> : hypeText(view.median)} />
            )}
            <Figure label={`Peak, ${unit}`} size="sm" value={valueText(view.peak.value)} sub={view.peakText} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            ...(hourly ? (hourlyData && hourlyData.answered < hourlyData.expected ? [{ label: "A slice not answered is covered by its wider neighbour" }] : []) : coverage ? [{ label: part === "table" ? "A day the source does not serve has no row" : "Hatched: a day the source does not serve" }] : []),
            ...(view?.partial && part === "chart" ? [{ label: "Lighter: the day still running" }] : []),
            ...(part === "table" ? [{ label: hourly ? "Dollars: est., at the HYPE price of the read" : "Dollars: est., at the close of HYPE that day" }, { label: "A fill: the HYPE burned over the fills that paid, an average" }, { label: "Dash: not read for that day" }] : []),
            { label: part === "table" ? "Gossip burn not in it: another mechanism" : "Gossip burn not drawn: another mechanism" },
          ]}
        />
      }
      emptyLabel="No priority fee burned in the range"
      skeletonSize={6}
      reserveHeight={height}
      {...state}
    >
      {view && (
        <Twin
          part={part}
          chart={<ChartFill height={height}>{(tall) => <BurnBars bars={view.bars} from={view.from} to={view.to} valueText={valueText} median={hourly ? null : view.median} axis={view.axis} label={`Order priority burned, ${range}`} height={tall} />}</ChartFill>}
          table={view.days ? <BurnDaysTable days={view.days} /> : hourlyData && <BurnHoursTable data={hourlyData} />}
        />
      )}
    </Panel>
  );
}
