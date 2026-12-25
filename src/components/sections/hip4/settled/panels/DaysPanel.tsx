"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { WarnIcon } from "@/components/socle/panel-icons";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { HIP4_RESULT_KINDS, type Hip4Settled, type Hip4SettledDay } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayWithYear } from "../../activity/labels";
import { Bars } from "../../shared/Bars";
import { dayText, KIND_CLASS, KIND_TEXT, resultsText } from "../labels";
import { dayTotal, daysFacts, gapLine, rangeDays, recurringOnlyNote, type Range } from "../model";
import type { Hip4SettledRead } from "../read";

const pick = (answer: Hip4Settled) => answer.days;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

const RANGES: ReadonlyArray<{ value: Range; label: string }> = [
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "all", label: "All" },
];

function dayTip(day: Hip4SettledDay) {
  return (
    <>
      <TipTitle>{`${dayWithYear(day.at)}, UTC day`}</TipTitle>
      <TipLine>
        {HIP4_RESULT_KINDS.map((kind) => (
          <TipFigure key={kind} label={KIND_TEXT[kind]} value={formatCount(day[kind])} />
        ))}
      </TipLine>
      {day.partial && <TipLine>Not followed whole: results may be missing</TipLine>}
    </>
  );
}

/** The colours of the three results. */
export function KindKeys() {
  return HIP4_RESULT_KINDS.map((kind) => (
    <span key={kind} className="flex items-center gap-1.5">
      <i aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]", KIND_CLASS[kind].swatch)} />
      {KIND_TEXT[kind]}
    </span>
  ));
}

/** One bar a day, stacked by what the results settled to: the chart of the panel and of the Report. */
export function DayResultsBars({ points, label }: { points: readonly Hip4SettledDay[]; label: string }) {
  return (
    <Bars
      label={label}
      from="end"
      whole
      height={220}
      bars={points.map((day) => ({
        key: String(day.at),
        value: dayTotal(day),
        partial: day.partial,
        parts: HIP4_RESULT_KINDS.map((kind) => ({ value: day[kind], className: KIND_CLASS[kind].fill })),
      }))}
      axisText={(value) => formatCount(value)}
      slotText={(index) => formatUtcDay(points[index]?.at ?? 0)}
      tip={(index) => (points[index] ? dayTip(points[index]) : null)}
    />
  );
}

/**
 * Results per UTC day, stacked by what they settled to, over 30 days, 90 days or every day held (a switch reads
 * nothing). A day the tracker could not follow whole is hatched, and the intervals are written above the chart.
 */
export function DaysPanel({ read }: { read: Hip4SettledRead }) {
  const [range, setRange] = useState<Range>("30d");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.days.data ?? null;
  const readAt = read.data?.days.readAt ?? null;
  const glance = read.data?.glance.data ?? null;
  const points = rangeDays(data?.points ?? [], range);
  const facts = daysFacts(points, readAt, glance?.coverage.followedSince ?? null);
  const rangeText = range === "all" ? `all ${formatCount(points.length)} days` : `${formatCount(points.length)} days`;
  const partial = points.filter((day) => day.partial).length;
  // The days before every market was followed count fewer markets: the rise where that begins is not one of the results.
  const recurringOnly = glance && points.length > 0 ? recurringOnlyNote(glance, points[0].at, readAt) : null;
  const gap = glance ? gapLine(glance, readAt, formatUtcClock) : null;

  return (
    <Panel
      id="hip4-settled-days"
      title="Results by day"
      suffix={data ? `per UTC day, ${rangeText}` : "per UTC day"}
      control={<PanelSegment label="Range of the days" options={RANGES} value={range} onChange={setRange} />}
      capture={{ filename: "hip4-results-by-day", claim: data ? `${resultsText(facts.results)} of HIP-4 outcomes settled over ${rangeText}.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Results in these days" value={formatCount(facts.results)} sub={rangeText} />
            {facts.busiest && <Figure label="Busiest day" size="sm" value={formatCount(facts.busiest.results)} sub={`${dayText(facts.busiest.at, readAt)}, UTC day`} />}
            {facts.average && <Figure label="Average a day" size="sm" value={facts.average.value.toFixed(1)} sub={`over ${formatCount(facts.average.days)} ${facts.average.days === 1 ? "day" : "days"} followed whole`} />}
          </Figures>
        )
      }
      legend={
        <Legend>
          <KindKeys />
          {recurringOnly && <span>{recurringOnly}</span>}
          {partial > 0 && <span>Hatched: a day not followed whole</span>}
          <span>The day of the read is still running</span>
        </Legend>
      }
      skeleton="block"
      reserveHeight={260}
      emptyLabel="No day held yet"
      {...state}
    >
      {gap && (
        <p data-gap-line className="mb-3 flex gap-2 text-[12px] leading-[18px] text-text-secondary">
          <span className="mt-[3px] shrink-0 text-warning">
            <WarnIcon />
          </span>
          <span>{gap}</span>
        </p>
      )}
      <DayResultsBars points={points} label={`Results per UTC day over ${rangeText}`} />
    </Panel>
  );
}
