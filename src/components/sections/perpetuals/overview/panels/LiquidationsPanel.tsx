"use client";

import { AlertBell } from "@/components/socle/AlertBell";
import { bucketSpan, StackedBars } from "@/components/socle/charts/StackedBars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { WarnIcon } from "@/components/socle/panel-icons";
import { TipFigure } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Liquidations, PerpsOverview } from "@/services/perps";
import { doorToTab, marketText } from "../../shared/labels";
import { feedLabel, isFeedLate, withFeedState } from "../../shared/liquidation-feed";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["liquidterminal"];
const pick = (overview: PerpsOverview) => overview.liquidations;
const isEmpty = (data: Liquidations) => data.long.count + data.short.count === 0;
/** The figures are read but the 24 h histogram could not be: the panel says so in its foot. */
const isPartial = (data: Liquidations) => data.buckets === null;

/** O8, "Liquidations": the last 24 hours from our own database, longs and shorts, in 30 minute bars. */
export function LiquidationsPanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty, isPartial });
  const block = read.data?.liquidations.data ?? null;
  const buckets = block?.buckets ?? null;
  const total = block ? block.long.volumeUsd + block.short.volumeUsd : 0;
  const events = block ? block.long.count + block.short.count : 0;
  const bucketMinutes = block?.bucketMinutes ?? 30;
  const late = isFeedLate(state.reasons);

  return (
    <Panel
      id="perps-liquidations"
      title="Liquidations"
      suffix="24h"
      emptyLabel="Nothing in this period"
      capture={{
        filename: "liquidations",
        claim: block && total > 0 && !late ? `${formatUsdFigure(total)} was liquidated in 24 hours, ${formatShare(block.long.volumeUsd, total)} of it on longs.` : undefined,
      }}
      bell={
        <AlertBell
          preset={{
            type: "liq_cascade",
            label: "Alert on a liquidation cascade",
            reference: block?.maxUsd != null ? { label: "Largest single liquidation, 24h", value: formatUsdFigure(block.maxUsd) } : undefined,
          }}
        />
      }
      figures={
        block && (
          <Figures>
            <Figure label="Liquidated" value={formatUsdFigure(total)} sub={`${formatCount(events)} liquidations`} />
            <Figure label="Longs" value={formatUsdFigure(block.long.volumeUsd)} sub={`${formatCount(block.long.count)} · ${formatShare(block.long.share, 1)}`} size="sm" tone="down" />
            <Figure label="Shorts" value={formatUsdFigure(block.short.volumeUsd)} sub={`${formatCount(block.short.count)} · ${formatShare(block.short.share, 1)}`} size="sm" tone="up" />
            <Figure label="Largest" value={formatUsdFigure(block.maxUsd)} sub={block.avgSizeUsd === null ? undefined : `average ${formatUsdFigure(block.avgSizeUsd)}`} size="sm" />
            <Figure label="Top market" value={block.topCoin ? marketText(block.topCoin.coin) : ""} sub={block.topCoin ? formatUsdFigure(block.topCoin.volumeUsd) : undefined} size="sm" word />
          </Figures>
        )
      }
      legend={
        <>
          <Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }, { label: `${bucketMinutes}-minute bars, UTC` }]} />
          {late && (
            <span className="flex items-center gap-1.5 whitespace-nowrap text-warning">
              <WarnIcon size={12} />
              {feedLabel(state.reasons, block?.lastEventAt)}
            </span>
          )}
        </>
      }
      door={doorToTab("Liquidations")}
      skeleton="block"
      reserveHeight={220}
      {...withFeedState(state, events === 0, block?.lastEventAt)}
    >
      {buckets && (
        <ChartFill height={220}>
          {(height) => (
            <StackedBars
              label={`Liquidations by ${bucketMinutes} minutes over 24 hours, longs and shorts stacked`}
              buckets={buckets.map((bucket) => ({ t: bucket.t, below: bucket.longUsd, above: bucket.shortUsd }))}
              height={height}
              tip={(bucket) => {
                const source = buckets.find((candidate) => candidate.t === bucket.t);
                return (
                  <>
                    <span className="block text-text-secondary">{bucketSpan(bucket.t, bucketMinutes * 60_000)}</span>
                    <TipFigure label="Longs" value={`${formatUsdFigure(bucket.below)} · ${formatCount(source?.longCount ?? null)}`} tone="down" />
                    <br />
                    <TipFigure label="Shorts" value={`${formatUsdFigure(bucket.above)} · ${formatCount(source?.shortCount ?? null)}`} tone="up" />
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
