"use client";

import { useMemo } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { bucketSpan, StackedBars } from "@/components/socle/charts/StackedBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure } from "@/components/socle/RowTip";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMultiple, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationChart, PerpsLiquidations } from "@/services/perps";
import { axisMarks, stepWords, timeline, timelineIsEmpty } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.chart;
const isEmpty = (data: LiquidationChart) => timelineIsEmpty(data);

/** The time of a bar's start, as the figures under the title write it: "5 Dec, 12:30 UTC". */
export const barStart = (startMs: number) => `${formatUtcDay(startMs)}, ${formatUtcClock(startMs)} UTC`;

/**
 * Liquidations over the window, as bars: longs liquidated (a forced sale) at the bottom, shorts liquidated
 * (a forced purchase) above. The first and last bars do not cover a whole period and are drawn lighter; the
 * events with no side are not drawn. The figures say how the busiest period compares with a usual one.
 */
export function TimelinePanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const chart = read.data?.chart.data ?? null;
  const facts = useMemo(() => (chart ? timeline(chart) : null), [chart]);
  const busiest = facts?.busiest[0] ?? null;
  const largest = read.data?.totals.data?.largestUsd ?? null;
  const step = facts ? stepWords(facts.stepMinutes) : undefined;

  return (
    <Panel
      id="perps-liquidations-timeline"
      title="Timeline"
      suffix={step ? `bars of ${step}` : undefined}
      emptyLabel="Nothing was liquidated in this window"
      capture={{
        filename: "liquidations-timeline",
        claim: busiest && facts?.medianUsd ? `The busiest ${step} liquidated ${formatUsdFigure(busiest.drawnUsd)}, ${formatMultiple(busiest.drawnUsd, facts.medianUsd)} the median.` : undefined,
      }}
      bell={
        <AlertBell
          preset={{
            type: "liq_cascade",
            label: "Alert on a liquidation cascade",
            reference: largest === null ? undefined : { label: `Largest single liquidation, ${read.period}`, value: formatUsdFigure(largest) },
          }}
        />
      }
      figures={
        facts && (
          <Figures>
            <Figure label="Busiest period" value={formatMultiple(busiest?.drawnUsd, facts.medianUsd)} sub={facts.medianUsd ? "against the median" : undefined} />
            <Figure label="Busiest" value={formatUsdFigure(busiest?.drawnUsd)} sub={busiest ? barStart(busiest.t) : undefined} size="sm" />
            <Figure label="Median period" value={formatUsdFigure(facts.medianUsd)} sub={`${formatCount(facts.complete.length)} periods`} size="sm" />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Longs liquidated", tone: "down" },
            { label: "Shorts liquidated", tone: "up" },
            { label: "Lighter bars: period cut or in progress" },
            { label: "Events without a side are not drawn" },
          ]}
        />
      }
      skeleton="block"
      reserveHeight={220}
      {...state}
    >
      {facts && (
        <StackedBars
          label={`Liquidations by ${step} over ${read.period}, longs and shorts stacked`}
          buckets={facts.bars.map((bar) => ({ t: bar.t, below: bar.longUsd, above: bar.shortUsd, partial: !bar.complete }))}
          axisLabel={axisMarks(read.period)}
          height={220}
          tip={(bucket) => {
            const bar = facts.bars.find((candidate) => candidate.t === bucket.t);
            return (
              <>
                <span className="block text-text-secondary">{bucketSpan(bucket.t, facts.stepMs)}</span>
                <TipFigure label="Longs" value={`${formatUsdFigure(bucket.below)} · ${formatCount(bar?.longCount ?? null)}`} tone="down" />
                <br />
                <TipFigure label="Shorts" value={`${formatUsdFigure(bucket.above)} · ${formatCount(bar?.shortCount ?? null)}`} tone="up" />
                {bar && bar.noSideCount > 0 && (
                  <>
                    <br />
                    <TipFigure label="No side" value={`${formatUsdFigure(bar.noSideUsd)} · ${formatCount(bar.noSideCount)}`} />
                  </>
                )}
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
