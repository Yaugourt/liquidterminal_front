"use client";

import { useMemo, useState } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { bucketSpan, StackedBars } from "@/components/socle/charts/StackedBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { WarnIcon } from "@/components/socle/panel-icons";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure } from "@/components/socle/RowTip";
import { formatCount, formatMultiple, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { usePerpsMarketLiquidations, type MarketLiquidationsWindow, type PerpsMarketLiquidations } from "@/services/perps";
import { NoData } from "../../shared/checkup/NoData";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { useMatchedReadState } from "../../shared/read";
import { useBlocksPanel } from "../../shared/useBlocksPanel";
import { axisMarks, stepWords, timeline, timelineIsEmpty } from "../../liquidations/model";
import { barStart } from "../../liquidations/panels/TimelinePanel";
import { doorToTab, marketText } from "../../shared/labels";
import { feedLabel, isFeedLate, withFeedState } from "../../shared/liquidation-feed";
import { LIQUIDATION_WINDOWS, wordsOf } from "../model";
import { useReportedRead } from "../reads";

const pick = (answer: PerpsMarketLiquidations) => [answer.totals, answer.sides, answer.chart];
const EXPECTED = ["hypedexer"] as const;

/**
 * What was liquidated on this market, and when: longs liquidated (a forced sale) under the line, shorts above, in bars
 * whose length follows the window. The first and the last bar do not cover a whole period and are drawn lighter. A
 * window with no liquidation is a status line, not a flat chart: the figure is 0 events, said as such. When the feed of
 * liquidations is late, on any market, a window without one proves nothing: the panel says the feed is late instead.
 */
export function LiquidationsPanel({ market }: { market: string }) {
  const [window, setWindow] = useState<MarketLiquidationsWindow>("24h");
  const hook = usePerpsMarketLiquidations(market, window);
  const read = useMatchedReadState(hook, (answer) => answer.window === window && answer.market.toLowerCase() === market.toLowerCase());
  const blocks = useBlocksPanel(read, pick, EXPECTED);
  useReportedRead("liquidations", blocks.readAt);
  const answer = read.data;
  // Blocks that are all unavailable read as a failure without its reasons; the feed's are kept.
  const state = { ...blocks, reasons: answer?.totals.reasons ?? blocks.reasons };
  const totals = answer?.totals.data ?? null;
  const sides = answer?.sides.data ?? null;
  const chart = answer?.chart.data ?? null;
  const facts = useMemo(() => (chart ? timeline(chart) : null), [chart]);
  const empty = chart !== null && timelineIsEmpty(chart);
  const busiest = facts?.busiest[0] ?? null;
  const late = isFeedLate(state.reasons);
  const words = wordsOf(LIQUIDATION_WINDOWS, window);
  const step = facts ? stepWords(facts.stepMinutes) : undefined;
  const control = <PanelSegment label="Liquidations window" options={LIQUIDATION_WINDOWS.map((entry) => ({ value: entry.value, label: entry.label }))} value={window} onChange={setWindow} />;
  const claim = totals && !late ? `${formatCount(totals.events)} liquidations of ${marketText(market)} in ${words}, ${formatUsdFigure(totals.volumeUsd)} in all${totals.largestUsd === null ? "" : `, the largest ${formatUsdFigure(totals.largestUsd)}`}.` : undefined;

  if (empty && state.status === "ready") {
    return (
      <StatusLine title="No liquidation" control={control}>
        {`${marketText(market)} had no liquidation in ${words}.`}
      </StatusLine>
    );
  }

  return (
    <Panel
      id="perps-mkt-liquidations"
      door={doorToTab("Liquidations")}
      title="Liquidations"
      suffix={step ? `bars of ${step}` : undefined}
      control={control}
      controlWraps
      capture={{ filename: "market-liquidations", claim }}
      bell={<AlertBell preset={{ type: "liq_cascade", params: { coin: market }, label: `Alert on a liquidation cascade of ${marketText(market)}`, reference: totals?.largestUsd == null ? undefined : { label: `Largest single liquidation, ${words}`, value: formatUsdFigure(totals.largestUsd) } }} />}
      figures={
        totals && (
          <Figures>
            <Figure label="Liquidated" value={formatUsdFigure(totals.volumeUsd)} sub={`${formatCount(totals.events)} ${totals.events === 1 ? "event" : "events"}`} />
            <Figure size="sm" label="Longs" value={sides ? formatUsdFigure(sides.long.volumeUsd) : <NoData reason="The split by side was not read" />} sub={sides ? `${formatCount(sides.long.count)} · ${formatShare(sides.long.share, 1)}` : undefined} tone="down" />
            <Figure size="sm" label="Shorts" value={sides ? formatUsdFigure(sides.short.volumeUsd) : <NoData reason="The split by side was not read" />} sub={sides ? `${formatCount(sides.short.count)} · ${formatShare(sides.short.share, 1)}` : undefined} tone="up" />
            <Figure size="sm" label="Largest" value={totals.largestUsd === null ? <NoData reason="No liquidation in this window" /> : formatUsdFigure(totals.largestUsd)} sub={totals.avgSizeUsd === null ? undefined : `average ${formatUsdFigure(totals.avgSizeUsd)}`} />
            <Figure size="sm" label="Busiest period" value={busiest && facts?.medianUsd ? formatMultiple(busiest.drawnUsd, facts.medianUsd) : <NoData reason="No complete period with a liquidation" />} sub={busiest ? barStart(busiest.t) : undefined} />
          </Figures>
        )
      }
      legend={
        <>
          <Legend
            items={[
              { label: "Longs liquidated", tone: "down" },
              { label: "Shorts liquidated", tone: "up" },
              { label: "Lighter bars: period cut or in progress" },
            ]}
          />
          {late && (
            <span className="flex items-center gap-1.5 whitespace-nowrap text-warning">
              <WarnIcon size={12} />
              {feedLabel(state.reasons, answer?.lastEventAt)}
            </span>
          )}
        </>
      }
      skeleton="block"
      reserveHeight={260}
      {...withFeedState(state, empty, answer?.lastEventAt)}
    >
      {facts && (
        <ChartFill height={176}>
          {(height) => (
            <StackedBars
              label={`Liquidations of ${marketText(market)} by ${step} over ${words}, longs and shorts stacked`}
              buckets={facts.bars.map((bar) => ({ t: bar.t, below: bar.longUsd, above: bar.shortUsd, partial: !bar.complete }))}
              axisLabel={axisMarks(window)}
              height={height}
              tip={(bucket) => {
                const bar = facts.bars.find((candidate) => candidate.t === bucket.t);
                return (
                  <>
                    <span className="block text-text-secondary">{bucketSpan(bucket.t, facts.stepMs)}</span>
                    <TipFigure label="Longs" value={`${formatUsdFigure(bucket.below)} · ${formatCount(bar?.longCount ?? null)}`} tone="down" />
                    <br />
                    <TipFigure label="Shorts" value={`${formatUsdFigure(bucket.above)} · ${formatCount(bar?.shortCount ?? null)}`} tone="up" />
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
