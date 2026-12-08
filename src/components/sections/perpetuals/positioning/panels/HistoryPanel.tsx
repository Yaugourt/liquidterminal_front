"use client";

import { useMemo, useState } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount, formatPoints } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningHours, PositioningSeries } from "@/services/perps";
import { hourText } from "../../shared/labels";
import { HistoryChart, HistoryFiguresRow, metricText } from "../history/HistoryView";
import { COHORT_NOT_MARKET, cohortNoun, HISTORY_METRICS, HISTORY_WINDOWS, historyFigures, historyIsWarming, windowWords, type HistoryMetric } from "../model";
import { usePositioningHistoryPanel, type PositioningRead } from "../usePositioningPanel";

const pick = (answer: PerpsPositioning) => answer.history;
// A series with no hour at all in the window (a table that has no row yet) has nothing to draw.
const isEmpty = (data: PositioningSeries) => data.coverage.present === 0;

/** Taller than a coin window's line to take up some of the height the Net positions panel beside it sets; any taller and its Capture no longer fits. */
const HISTORY_CHART_HEIGHT = 260;

/**
 * The net bias of the cohort over a window: its long share hour by hour (or its net exposure in dollars), the
 * change, the highest and the lowest hour. The window switch re-reads the whole answer; `read` is already matched
 * to the window, so a switch shows the loading state instead of the old line under a new label. While the hourly
 * table is being built the panel is an empty panel that says so. The cohort is the 80 top traders, not the market.
 */
export function HistoryPanel({ read, hours, onHours }: { read: PositioningRead; hours: PositioningHours; onHours: (hours: PositioningHours) => void }) {
  const [metric, setMetric] = useState<HistoryMetric>("share");
  const answer = read.data;
  const state = usePositioningHistoryPanel(read, pick, { isEmpty });
  const series = answer?.history.data ?? null;
  const warming = answer !== null && answer.history.status === "unavailable" && historyIsWarming(answer.history.reasons);
  const figures = useMemo(() => (series ? historyFigures(series, metric) : null), [series, metric]);
  const noun = cohortNoun(answer?.cohort.data ?? null);

  const claim =
    figures && figures.last && figures.change !== null
      ? metric === "share"
        ? `The ${noun} were ${metricText("share", figures.last.value)} long on ${hourText(figures.last.time)}, ${formatPoints(figures.change * 100, { signed: true })} points over ${windowWords(hours)}.`
        : `The ${noun} had a net exposure of ${metricText("net", figures.last.value)} on ${hourText(figures.last.time)} over ${windowWords(hours)}.`
      : undefined;

  return (
    <Panel
      id="perps-pos-history"
      title="Net bias"
      suffix={`of ${noun}, hourly`}
      control={
        <>
          <PanelSegment label="Measure" options={HISTORY_METRICS} value={metric} onChange={setMetric} />
          <PanelSegment label="Window" options={HISTORY_WINDOWS.map((window) => ({ value: String(window.value), label: window.label }))} value={String(hours)} onChange={(value) => onHours(Number(value) as PositioningHours)} />
        </>
      }
      controlWraps
      capture={{ filename: "positioning-net-bias", claim }}
      figures={figures && <HistoryFiguresRow figures={figures} hours={hours} />}
      legend={
        figures && (
          <Legend>
            <span>{metric === "share" ? "Long over long plus short; dotted line: an even book (50%)" : "Long minus short; dotted line: zero"}</span>
            <span>{`${formatCount(figures.present)} of ${formatCount(figures.windowHours)} hours`}</span>
            <span>Scale fitted to the window</span>
            <span>{COHORT_NOT_MARKET}</span>
          </Legend>
        )
      }
      emptyLabel={warming ? "Building the history" : "No hourly history yet"}
      skeleton="block"
      reserveHeight={380}
      {...state}
      status={warming ? "empty" : state.status}
    >
      {figures && <HistoryChart figures={figures} hours={hours} subject={noun} height={HISTORY_CHART_HEIGHT} />}
    </Panel>
  );
}
