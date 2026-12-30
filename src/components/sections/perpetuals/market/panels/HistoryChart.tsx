"use client";

import { useMemo, type ReactNode } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { BlockPanelProps } from "../../shared/read";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { hourText } from "../../shared/labels";
import { axisMarksOf, type SeriesFigures } from "../model";
import type { LineView } from "./lineView";

/** The chart's height in px: what the image of the panel can hold whole beside its figures. */
export const CHART_HEIGHT = 220;

interface HistoryChartProps {
  id: string;
  title: string;
  suffix?: string;
  /** The tools of the head (market-independent): measure, window. */
  control: ReactNode;
  bell?: ReactNode;
  /** The tab that holds the full page of this measure. */
  door?: DoorTarget;
  /** The Capture file name and the one sentence the image carries. */
  capture: { filename: string; claim?: string };
  figures: SeriesFigures;
  /** The figures row under the head. */
  figureRow: ReactNode;
  legend: ReactNode;
  hours: number;
  scale: "zero" | "fit";
  /** A value as the vertical scale writes it. */
  formatAxis: (value: number) => string;
  /** A value as the tip writes it. */
  formatTip: (value: number) => string;
  /** What the line measures, for the tip and the accessible name ("Mark price"). */
  measure: string;
  /** The window in words, for the accessible name ("7 days"). */
  windowWords: string;
  state: BlockPanelProps;
  /** A second drawing of the same hours, under the line. */
  below?: ReactNode;
}

/** One hourly line in a panel: figures above, the chart below, holes left as holes. The four history panels of the page share it. */
export function HistoryChart({ id, title, suffix, control, bell, door, capture, figures, figureRow, legend, hours, scale, formatAxis, formatTip, measure, windowWords, state, below }: HistoryChartProps) {
  const marks = useMemo(() => axisMarksOf(figures.times, hours).map((mark) => ({ index: mark.index, label: mark.clock ? formatUtcClock(mark.time) : formatUtcDay(mark.time) })), [figures.times, hours]);
  return (
    <Panel id={id} title={title} suffix={suffix} control={control} controlWraps bell={bell} door={door} capture={capture} figures={figureRow} legend={legend} skeleton="block" reserveHeight={CHART_HEIGHT + 24} {...state}>
      <ChartFill height={CHART_HEIGHT}>
        {(height) => (
          <LineChart
            values={figures.values}
            marks={marks}
            height={height}
            scale={scale}
            formatValue={formatAxis}
            label={`${measure}, hourly, over ${windowWords}`}
            describe={(index) => `${hourText(figures.times[index])}, ${figures.values[index] === null ? "no figure" : formatTip(figures.values[index] as number)}`}
            tip={(index) => (
              <>
                <TipTitle>{hourText(figures.times[index])}</TipTitle>
                <TipLine>
                  <TipFigure label={measure} value={figures.values[index] === null ? "no figure this hour" : formatTip(figures.values[index] as number)} />
                </TipLine>
              </>
            )}
          />
        )}
      </ChartFill>
      {below}
    </Panel>
  );
}

/**
 * A history that is not a chart: while it loads, the panel's own placeholder (so nothing jumps when the line arrives);
 * once it is known to have nothing to draw, one status line with its tools (and a Retry on a failed read).
 */
export function HistoryShell<S>({ view, id, title, suffix, control, state, onRetry }: { view: LineView<S>; id: string; title: string; suffix?: string; control: ReactNode; state: BlockPanelProps; onRetry: () => void }) {
  if (view.kind === "line") {
    return (
      <StatusLine title={view.title} control={control} action={view.retry ? { label: "Retry", onClick: onRetry } : undefined}>
        {view.text}
      </StatusLine>
    );
  }
  return (
    <Panel id={id} title={title} suffix={suffix} control={control} controlWraps capture={false} skeleton="block" reserveHeight={CHART_HEIGHT + 24} {...state}>
      {null}
    </Panel>
  );
}
