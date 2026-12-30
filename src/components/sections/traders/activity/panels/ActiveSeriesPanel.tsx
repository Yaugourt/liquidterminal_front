"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { LineChart } from "@/components/socle/charts/LineChart";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { ActivitySeries, ActivitySeriesWindow, TradersActivity } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changePercentText, compactCountText, countText, stampText } from "../../shared/labels";
import { DAY_CHART_HEIGHT, SERIES_OPTIONS, seriesSlots } from "../model";
import type { ActivityRead } from "../read";

const pick = (answer: TradersActivity) => answer.series;
const EXPECTED = ["liquidterminal", "hypedexer"] as const;
const isEmpty = (data: ActivitySeries) => data.points.length === 0;
/**
 * Active traders, hour by hour: the 24 hour count as the API sampled it, over a window ending at the last sample kept.
 * The change, the peak and the low use complete hours only; the hour in progress is drawn and said, never compared. A
 * missing hour is a gap in the line.
 */
export function ActiveSeriesPanel({ read, window, onWindow }: { read: ActivityRead; window: ActivitySeriesWindow; onWindow: (window: ActivitySeriesWindow) => void }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const series = read.data?.series.data ?? null;
  const slots = useMemo(() => (series ? seriesSlots(series) : null), [series]);
  const long = (slots?.times.length ?? 0) > 24 * 40;
  const marks = (slots?.times ?? []).flatMap((time, index) => {
    const d = new Date(time);
    // A phone has about half the width: half as many day marks.
    const every = (long ? 14 : slots!.times.length > 24 * 10 ? 4 : 1) * (phone ? 2 : 1);
    return d.getUTCHours() === 0 && Math.floor(time / 86_400_000) % every === 0 ? [{ index, label: formatUtcDay(time) }] : [];
  });
  const label = SERIES_OPTIONS.find((option) => option.value === (series?.window ?? window))?.label ?? window;

  return (
    <Panel
      id="traders-active-series"
      title="Are more addresses trading?"
      suffix="rolling 24h, hourly"
      control={<PanelSegment label="Window" options={SERIES_OPTIONS} value={window} onChange={onWindow} />}
      capture={{ filename: "traders-active-series" }}
      figures={
        series && (
          <Figures>
            <Figure label={`Change, ${label}`} value={series.change ? changePercentText(series.change.pct) : <NoData reason="Not enough complete hours" />} sub={series.change ? `${countText(series.change.from.value)} to ${countText(series.change.to.value)}` : undefined} />
            <Figure label={`Peak, ${label}`} size="sm" value={countText(series.peak?.value)} sub={stampText(series.peak?.time)} />
            <Figure label={`Low, ${label}`} size="sm" value={countText(series.low?.value)} sub={stampText(series.low?.time)} />
          </Figures>
        )
      }
      legend={
        series && (
          <Legend
            items={[
              { label: "Point: addresses with a fill in the 24 hours before" },
              { label: "Scale fitted, not from zero" },
              ...(series.hourInProgress !== null ? [{ label: "Last hour in progress, out of the figures" }] : []),
              ...(series.missingHours > 0 ? [{ label: `${countText(series.missingHours)} hours missing, not joined` }] : []),
              { label: `Kept since ${formatUtcDay(series.keptFrom)}` },
            ]}
          />
        )
      }
      reserveHeight={260}
      {...state}
    >
      {series && slots && (
        <ChartFill height={DAY_CHART_HEIGHT}>
          {(height) => (
            <LineChart
              values={slots.values}
              marks={marks}
              scale="fit"
              height={height}
              gutter={phone ? 0 : 44}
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
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
