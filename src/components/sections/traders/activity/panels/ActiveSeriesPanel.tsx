"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { LineChart } from "@/components/socle/charts/LineChart";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { ActivitySeries, ActivitySeriesWindow, TradersActivity } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DotKey, TickKey } from "@/components/socle/charts/DotRows";
import { changePercentText, compactCountText, countText, pctSignedText, stampText } from "../../shared/labels";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { dayCounts, lastAgainstUsual, missingDays, SERIES_OPTIONS, seriesSlots, WEEKDAYS, weekdayHabits } from "../model";
import type { ActivityRead } from "../read";
import { WeekdayDots } from "./WeekdayDots";

const pick = (answer: TradersActivity) => answer.series;
const EXPECTED = ["liquidterminal", "hypedexer"] as const;
const isEmpty = (data: ActivitySeries) => data.points.length === 0;
type View = "history" | "weekday";
const VIEWS: ReadonlyArray<{ value: View; label: string }> = [
  { value: "history", label: "History" },
  { value: "weekday", label: "By weekday" },
];

/**
 * Active traders, hour by hour: the 24 hour count as the API sampled it, over a window ending at the last sample kept.
 * The change, the peak and the low use complete hours only; the hour in progress is drawn and said, never compared. A
 * missing hour is a gap in the line. "By weekday" draws each UTC day as a dot in the lane of its weekday, with the median:
 * both views are the same answer of the API, read once.
 */
export function ActiveSeriesPanel({ read, window, onWindow }: { read: ActivityRead; window: ActivitySeriesWindow; onWindow: (window: ActivitySeriesWindow) => void }) {
  const [view, setView] = useState<View>("history");
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const series = read.data?.series.data ?? null;
  const slots = useMemo(() => (series ? seriesSlots(series) : null), [series]);
  const days = useMemo(() => (series ? dayCounts(series) : []), [series]);
  if (!series || !slots) return null;
  const long = slots.times.length > 24 * 40;
  const marks = slots.times.flatMap((time, index) => {
    const d = new Date(time);
    // A phone has about half the width: half as many day marks.
    const every = (long ? 14 : slots.times.length > 24 * 10 ? 4 : 1) * (phone ? 2 : 1);
    return d.getUTCHours() === 0 && Math.floor(time / 86_400_000) % every === 0 ? [{ index, label: formatUtcDay(time) }] : [];
  });
  const label = SERIES_OPTIONS.find((option) => option.value === series.window)?.label ?? series.window;
  const habits = weekdayHabits(days).sort((a, b) => b.median - a.median);
  const latest = lastAgainstUsual(days);
  const holes = missingDays(days);
  // Seven days give one dot a weekday: the weekday view opens on every sample kept, and offers no 7 day window.
  const changeView = (next: View) => {
    setView(next);
    if (next === "weekday" && window !== "all") onWindow("all");
  };

  return (
    <Panel
      id="traders-active-series"
      title="Active traders"
      suffix={view === "history" ? "rolling 24h, hourly" : "per UTC day"}
      control={
        <div className="flex flex-wrap gap-2">
          <PanelSegment label="View" options={VIEWS} value={view} onChange={changeView} />
          <PanelSegment label="Window" options={view === "history" ? SERIES_OPTIONS : SERIES_OPTIONS.filter((option) => option.value !== "7d")} value={window} onChange={onWindow} />
        </div>
      }
      controlWraps
      capture={{ filename: "traders-active-series" }}
      figures={
        view === "history" ? (
          <Figures>
            <Figure label={`Change, ${label}`} value={series.change ? changePercentText(series.change.pct) : "Not enough complete hours"} sub={series.change ? `${countText(series.change.from.value)} to ${countText(series.change.to.value)}` : undefined} />
            <Figure label={`Peak, ${label}`} size="sm" value={countText(series.peak?.value)} sub={stampText(series.peak?.time)} />
            <Figure label={`Low, ${label}`} size="sm" value={countText(series.low?.value)} sub={stampText(series.low?.time)} />
          </Figures>
        ) : habits.length > 1 ? (
          <Figures>
            <Figure label="Busiest weekday" word value={WEEKDAYS[habits[0].weekday]} sub={`median ${countText(Math.round(habits[0].median))}`} />
            <Figure label="Quietest" size="sm" word value={WEEKDAYS[habits[habits.length - 1].weekday]} sub={`median ${countText(Math.round(habits[habits.length - 1].median))}`} />
            {latest && (
              <Figure
                label={`Last day, ${formatUtcDay(latest.last.day)}`}
                size="sm"
                value={countText(latest.last.value)}
                sub={`${pctSignedText(latest.last.value / latest.usual - 1)} on the median of the ${latest.over} ${WEEKDAYS[latest.last.weekday]}s before`}
              />
            )}
          </Figures>
        ) : undefined
      }
      legend={
        view === "history" ? (
          <Legend
            items={[
              { label: "Point: addresses with a fill in the 24 hours before" },
              ...(series.hourInProgress !== null ? [{ label: "Last hour in progress, out of the figures" }] : [{ label: "Figures on complete hours" }]),
              ...(series.missingHours > 0 ? [{ label: `${countText(series.missingHours)} hours missing in ${series.gaps.length} gaps, not joined` }] : []),
              { label: `Kept since ${formatUtcDay(series.keptFrom)}, ${countText(series.keptDays)} days` },
            ]}
          />
        ) : (
          <Legend items={[{ label: "Scale fitted, not from zero" }, ...(holes > 0 ? [{ label: `${countText(holes)} days without a count, left out` }] : []), ...(days.length > 0 ? [{ label: `${countText(days.length)} days since ${formatUtcDay(days[0].day)}` }] : [])]}>
            <DotKey tone="accent">Last 7 days counted</DotKey>
            <DotKey tone="quiet">Earlier days</DotKey>
            <TickKey>Median of the weekday</TickKey>
          </Legend>
        )
      }
      reserveHeight={260}
      {...state}
    >
      {view === "history" ? (
        <LineChart
          values={slots.values}
          marks={marks}
          scale="fit"
          formatValue={compactCountText}
          label={`Addresses that traded in the 24 hours before each hour, ${label}`}
          describe={(index) => `${stampText(slots.times[index])}: ${slots.values[index] === null ? "no sample" : countText(slots.values[index])}`}
          tip={(index) => (
            <>
              <TipTitle>{stampText(slots.times[index])}</TipTitle>
              <TipLine>
                <TipFigure label="Traded, 24h" value={slots.values[index] === null ? "No sample kept" : countText(slots.values[index])} />
              </TipLine>
              {slots.times[index] === series.hourInProgress && <TipLine>Hour in progress: rewritten until it ends</TipLine>}
            </>
          )}
        />
      ) : days.length > 0 ? (
        <WeekdayDots days={days} />
      ) : (
        <p className="py-6 text-[12px] leading-4 text-text-secondary">No complete UTC day is in these samples yet.</p>
      )}
    </Panel>
  );
}
