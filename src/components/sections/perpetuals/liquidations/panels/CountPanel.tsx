"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { bucketSpan } from "@/components/socle/charts/StackedBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationChart, PerpsLiquidations } from "@/services/perps";
import { countTimeline, markEvery } from "../charts-model";
import { stepWords, timelineIsEmpty } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";
import { barStart } from "./TimelinePanel";

const HEIGHT = 220;

const pick = (answer: PerpsLiquidations) => answer.chart;
const isEmpty = (data: LiquidationChart) => timelineIsEmpty(data);

/**
 * How many liquidations each period of the Timeline holds, longs under shorts, on the same bars. Read beside the
 * Timeline it tells a spike of many positions from a spike of a few large ones.
 */
export function CountPanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const chart = read.data?.chart.data ?? null;
  const facts = useMemo(() => (chart ? countTimeline(chart) : null), [chart]);
  const step = facts ? stepWords(facts.stepMinutes) : undefined;
  // Days name the bars of a long window, the clock those of a day or less.
  const long = read.period === "7d" || read.period === "30d";
  const costliest = facts?.costliest ?? null;

  return (
    <Panel
      id="perps-liquidations-count"
      title="Number of liquidations"
      suffix={step ? `bars of ${step}` : undefined}
      emptyLabel="Nothing was liquidated in this window"
      capture={{
        filename: "liquidations-number",
        claim: facts?.most ? `The ${step} with the most liquidations counted ${formatCount(facts.most.events)}, from ${barStart(facts.most.t)}.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Most events" value={formatCount(facts.most?.events ?? null)} sub={facts.most ? barStart(facts.most.t) : undefined} />
            <Figure label="At the dollar peak" value={formatCount(costliest?.events ?? null)} sub={costliest && costliest.events > 0 ? `${formatUsdFigure(costliest.usd / costliest.events)} each` : undefined} size="sm" />
            <Figure label="Median period" value={formatCount(facts.median)} sub={`${formatCount(facts.completeBars)} periods`} size="sm" />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Longs liquidated", tone: "down" },
            { label: "Shorts liquidated", tone: "up" },
            { label: "Hatched: period cut or in progress" },
            ...(facts && facts.noSide > 0 ? [{ label: `${formatCount(facts.noSide)} without a side not drawn` }] : []),
          ]}
        />
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {facts && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <Bars
              label={`Number of liquidations by ${step} over ${read.period}, longs and shorts stacked`}
              bars={facts.bars.map((bar) => ({
                key: String(bar.t),
                value: bar.events,
                parts: [
                  { value: bar.longs, className: "fill-down" },
                  { value: bar.shorts, className: "fill-up" },
                ],
                partial: !bar.complete,
              }))}
              axisText={(value) => formatCount(value)}
              slotText={(index) => (long ? formatUtcDay(facts.bars[index].t) : formatUtcClock(facts.bars[index].t))}
              minEvery={markEvery(facts.stepMinutes, facts.bars.length)}
              from="end"
              whole
              height={height}
              tip={(index) => {
                const bar = facts.bars[index];
                return (
                  <>
                    <span className="block text-text-secondary">{bucketSpan(bar.t, facts.stepMs)}</span>
                    <TipFigure label="Longs" value={formatCount(bar.longs)} tone="down" />
                    <br />
                    <TipFigure label="Shorts" value={formatCount(bar.shorts)} tone="up" />
                    {bar.noSide > 0 && (
                      <>
                        <br />
                        <TipFigure label="No side" value={formatCount(bar.noSide)} />
                      </>
                    )}
                    <br />
                    <TipFigure label="Amount" value={formatUsdFigure(bar.usd)} />
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
