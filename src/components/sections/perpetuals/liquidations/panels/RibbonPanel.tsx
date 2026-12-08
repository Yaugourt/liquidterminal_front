"use client";

import { useMemo } from "react";
import { WarnIcon } from "@/components/socle/panel-icons";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatDuration, formatReadTime, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationTotals, PerpsLiquidations } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { LiquidationsControls } from "../LiquidationsControls";
import { periodWords, qualityFacts, ribbonFigures, scopeClause, windowTitle, type RibbonFigures } from "../model";
import type { LiquidationsParams } from "../useLiquidationsParams";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.totals;
const isEmpty = (data: LiquidationTotals) => data.events === 0;

/** The ribbon's sentence of the Capture image: never on screen. */
function claim(figures: RibbonFigures, period: string, clause: string): string | undefined {
  if (figures.volumeUsd <= 0) return undefined;
  const longs = figures.long ? ` ${formatShare(figures.long.usd, figures.volumeUsd)} of it was longs.` : "";
  return `${formatUsdFigure(figures.volumeUsd)} was liquidated ${clause ? `${clause} ` : ""}in ${period}, across ${formatCount(figures.events)} events.${longs}`;
}

const share = (value: number | null) => formatShare(value, 1);

/** The two lines under a cell's bar for the longs, the shorts and the events with no side. */
const sideLines = (figures: RibbonFigures, value: "usd" | "count") => {
  const format = (n: number) => (value === "usd" ? formatUsdFigure(n) : formatCount(n));
  const line = (label: string, part: { usd: number; count: number; usdShare: number | null; countShare: number | null } | null) =>
    part ? { label, value: format(part[value]), share: share(value === "usd" ? part.usdShare : part.countShare) } : null;
  return [line("Longs", figures.long), line("Shorts", figures.short), line("No side", figures.noSide)].filter((entry) => entry !== null);
};

/**
 * The headline of the window: what was liquidated, how many events, the largest, the average and the market
 * that took most, with the longs and the shorts apart from the events that have no side. The head holds the
 * window and the perimeter of the whole page; the foot's line says when the last event was and what the
 * figures leave out.
 */
export function RibbonPanel({ read, params, onChange }: { read: LiquidationsRead; params: LiquidationsParams; onChange: (change: Partial<LiquidationsParams>) => void }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const answer = read.data;
  const figures = useMemo(() => (answer ? ribbonFigures(answer) : null), [answer]);
  const quality = useMemo(() => (answer?.quality.data ? qualityFacts(answer.quality.data) : null), [answer]);
  // The `sides` block is part of this panel: without it the cells have no lines and the panel says it is partial.
  const status = state.status === "ready" && answer && !answer.sides.data ? "partial" : state.status;
  const words = periodWords(params.period);
  const clause = scopeClause(params.scope);

  return (
    <Panel
      id="perps-liquidations-ribbon"
      title="Liquidations"
      suffix={windowTitle(params.period, params.scope)}
      control={<LiquidationsControls params={params} onChange={onChange} />}
      controlWraps
      flush
      skeleton="kpis"
      emptyLabel="Nothing was liquidated in this window"
      capture={{ filename: "liquidations", claim: figures ? claim(figures, words, clause) : undefined }}
      legend={
        quality && (
          <>
            {quality.lastEventAt !== null && <Legend items={[{ label: `Last event ${formatReadTime(quality.lastEventAt, "stamp")}` }]} />}
            {quality.late && quality.ingestLagS !== null && (
              <span className="flex items-center gap-1.5 whitespace-nowrap text-warning">
                <WarnIcon size={12} />
                Feed late, last event {formatDuration(quality.ingestLagS)} before the read
              </span>
            )}
            {quality.futureRows && <Legend items={[{ label: `${formatCount(quality.futureRows.count)} ${quality.futureRows.count === 1 ? "row" : "rows"} dated in the future left out` }]} />}
          </>
        )
      }
      {...state}
      status={status}
    >
      {figures && (
        <Ribbon count={figures.topMarket ? 5 : 4}>
          <RibbonCell
            label="Liquidated"
            value={formatUsdFigure(figures.volumeUsd)}
            split={figures.long && figures.short ? [{ value: figures.long.usd, tone: "down" }, { value: figures.short.usd, tone: "up" }] : undefined}
            lines={sideLines(figures, "usd")}
          />
          <RibbonCell
            label="Events"
            value={formatCount(figures.events)}
            split={figures.long && figures.short ? [{ value: figures.long.count, tone: "down" }, { value: figures.short.count, tone: "up" }] : undefined}
            lines={sideLines(figures, "count")}
          />
          <RibbonCell
            label="Largest"
            value={formatUsdFigure(figures.largestUsd)}
            split={figures.largestShare !== null && figures.largestUsd !== null ? [{ value: figures.largestUsd, tone: "native" }, { value: Math.max(0, figures.volumeUsd - figures.largestUsd), tone: "muted" }] : undefined}
            lines={[
              ...(figures.largestEvent
                ? [
                    { label: "Market", value: marketText(figures.largestEvent.market) },
                    { label: "Time", value: `${formatUtcDay(figures.largestEvent.timeMs)} ${formatUtcClock(figures.largestEvent.timeMs)}` },
                  ]
                : []),
              { label: "Of the total", value: formatShare(figures.largestShare, 1, { decimals: 1 }) },
            ]}
          />
          <RibbonCell
            label="Average size"
            value={formatUsdFigure(figures.avgUsd)}
            lines={[
              ...(figures.long ? [{ label: "Longs", value: formatUsdFigure(figures.long.avgUsd) }] : []),
              ...(figures.short ? [{ label: "Shorts", value: formatUsdFigure(figures.short.avgUsd) }] : []),
            ]}
          />
          {figures.topMarket && (
            <RibbonCell
              label="Top market"
              value={share(figures.topMarket.share)}
              split={figures.topMarket.share !== null ? [{ value: figures.topMarket.usd, tone: "native" }, { value: Math.max(0, figures.topMarket.othersUsd), tone: "muted" }] : undefined}
              lines={[
                { label: marketText(figures.topMarket.market), value: formatUsdFigure(figures.topMarket.usd) },
                { label: "Others", value: formatUsdFigure(figures.topMarket.othersUsd) },
                ...(figures.markets !== null ? [{ label: "Markets", value: formatCount(figures.markets) }] : []),
              ]}
            />
          )}
        </Ribbon>
      )}
    </Panel>
  );
}
