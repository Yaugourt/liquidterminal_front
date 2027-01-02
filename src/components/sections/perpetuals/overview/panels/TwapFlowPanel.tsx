"use client";

import { FlowBars } from "@/components/socle/charts/FlowBars";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOverview, TwapFlowBlock, TwapTopRow } from "@/services/perps";
import { doorToTab, marketHref, marketText } from "../../shared/labels";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hypedexer"];
const pick = (overview: PerpsOverview) => overview.twapFlow;
const isEmpty = (data: TwapFlowBlock) => data.top.length === 0;
/** The rows the source reads do not cover the whole day (a day with more TWAPs than the source holds). */
const isPartial = (data: TwapFlowBlock) => !data.coverage.complete;

/** How many markets the panel lists on screen. The Report lists ten. */
export const TWAP_FLOW_ROWS = 8;

/** O9, "TWAP flow": what the ended TWAP orders on perpetuals bought and sold, market by market, and the net. */
export function TwapFlowPanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty, isPartial });
  const block = read.data?.twapFlow.data ?? null;
  const rows: readonly TwapTopRow[] = block ? block.top.slice(0, TWAP_FLOW_ROWS) : [];

  return (
    <Panel
      id="perps-twap-flow"
      title="TWAP flow"
      suffix="24h"
      emptyLabel="Nothing in this period"
      capture={{
        filename: "twap-flow",
        claim: block ? `Ended TWAP orders on perpetuals bought ${formatUsdFigure(block.boughtUsd)} and sold ${formatUsdFigure(block.soldUsd)} in 24 hours.` : undefined,
      }}
      figures={
        block && (
          <Figures>
            <Figure label="Net bought" value={formatUsdFigure(block.netUsd, { signed: true })} sub={`${formatCount(block.orders)} orders`} tone={block.netUsd > 0 ? "up" : block.netUsd < 0 ? "down" : "neutral"} />
            <Figure label="Bought" value={formatUsdFigure(block.boughtUsd)} sub={`${formatCount(block.users)} traders`} size="sm" />
            <Figure label="Sold" value={formatUsdFigure(block.soldUsd)} sub={`${formatCount(block.markets)} markets`} size="sm" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `Finished or stopped · ${formatCount(block?.running ?? null)} running` }]} />}
      door={doorToTab("Order flow")}
      skeletonSize={TWAP_FLOW_ROWS}
      reserveHeight={300}
      {...state}
    >
      {block && (
        <ChartFill height={24 + rows.length * 28}>
          {(height) => (
            <FlowBars
              caption="TWAP flow by market"
              height={height}
              rows={rows.map((row) => ({ id: row.id, sold: row.soldUsd, bought: row.boughtUsd }))}
              name={(row) => <MarketName id={row.id} href={marketHref(row.id)} />}
              tip={(row) => {
                const source = rows.find((candidate) => candidate.id === row.id);
                return (
                  <>
                    <TipTitle>
                      {marketText(row.id)}
                      {source ? ` · ${formatCount(source.orders)} orders` : ""}
                    </TipTitle>
                    <TipLine>
                      <TipFigure label="Bought" value={formatUsdFigure(row.bought)} tone="up" />
                      <TipFigure label="Sold" value={formatUsdFigure(row.sold)} tone="down" />
                    </TipLine>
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
