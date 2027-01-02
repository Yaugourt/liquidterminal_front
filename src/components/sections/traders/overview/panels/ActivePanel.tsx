"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { LineChart } from "@/components/socle/charts/LineChart";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { TradersActiveSeries, TradersOverview } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { compactCountText, countText, pctSignedText, stampText } from "../../shared/labels";
import { hourlySlots, SERIES_WINDOWS, seriesView, type SeriesWindow } from "../model";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.activeSeries;
const EXPECTED = ["liquidterminal", "hypedexer"] as const;
const isEmpty = (data: TradersActiveSeries) => data.points.length === 0;
const OPTIONS = SERIES_WINDOWS.map(({ value, label }) => ({ value, label }));

/**
 * The 24 hour count of addresses that traded, one sample an hour as our API stored it. The change, the peak and the low
 * are read over complete hours only: the hour in progress is drawn and never compared. A missing hour is a gap.
 */
export function ActivePanel({ read }: { read: TradersRead }) {
  const [window, setWindow] = useState<SeriesWindow>("30d");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const series = read.data?.activeSeries.data ?? null;
  const hours = SERIES_WINDOWS.find((entry) => entry.value === window)?.hours ?? 720;
  const view = useMemo(() => (series ? seriesView(series, hours) : null), [series, hours]);
  const slots = useMemo(() => (series && view ? hourlySlots(view, series.hourInProgress, hours) : null), [series, view, hours]);
  if (!series || !view || !slots) return null;

  const marks = slots.times.flatMap((time, index) => {
    const d = new Date(time);
    const every = hours > 200 ? 4 : 1;
    return d.getUTCHours() === 0 && d.getUTCDate() % every === 0 ? [{ index, label: formatUtcDay(time) }] : [];
  });

  // A record shorter than the window is never given the name of the window.
  const over = view.startsAt === null ? `, ${window}` : ` since ${formatUtcDay(view.startsAt)}`;

  return (
    <Panel
      id="traders-active"
      title="How many addresses trade?"
      suffix="rolling 24h, hourly"
      control={<PanelSegment label="Window" options={OPTIONS} value={window} onChange={setWindow} />}
      capture={{ filename: "traders-active" }}
      figures={
        <Figures>
          <Figure label={`Change${over}`} value={pctSignedText(view.change)} sub={view.first && view.last ? `${countText(view.first.value)} to ${countText(view.last.value)}` : "Not enough complete hours"} />
          <Figure label={`Peak${over}`} size="sm" value={countText(view.peak?.value)} sub={stampText(view.peak?.time)} />
          <Figure label={`Low${over}`} size="sm" value={countText(view.low?.value)} sub={stampText(view.low?.time)} />
        </Figures>
      }
      legend={<Legend items={[{ label: "Point: addresses with a fill in the 24 hours before" }, { label: "Complete hours only in the figures" }, { label: "Scale fitted, not from zero" }]} />}
      door={{ label: "Activity", href: "/traders/activity" }}
      reserveHeight={240}
      {...state}
    >
      <ChartFill height={240}>
        {(height) => (
          <LineChart
            values={slots.values}
            marks={marks}
            scale="fit"
            height={height}
            formatValue={compactCountText}
            label={`Addresses that traded in the 24 hours before each hour, last ${window}`}
            describe={(index) => `${stampText(slots.times[index])}: ${slots.values[index] === null ? "no sample" : countText(slots.values[index])}`}
            tip={(index) => (
              <>
                <TipTitle>{stampText(slots.times[index])}</TipTitle>
                <TipLine>
                  <TipFigure label="Traded, 24h" value={slots.values[index] === null ? "No sample" : countText(slots.values[index])} />
                </TipLine>
              </>
            )}
          />
        )}
      </ChartFill>
    </Panel>
  );
}
