"use client";

import { useMemo } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { MarketName } from "@/components/socle/DexTag";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidityRows, PerpsLiquidity } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { DEPTH_BAND, depthSides, type SidesRow } from "../charts-model";
import { imbalanceText } from "../model";
import { useLiquidityPanel, type LiquidityRead } from "../useLiquidityPanel";

const HEIGHT = 308;
const WORDS = { name: "Market", left: "Bids", right: "Asks", end: "Gap" };
// Bids are the buyers' side, asks the sellers'.
const TONES = { left: "bg-up", right: "bg-down" };

const pick = (answer: PerpsLiquidity) => answer.rows;
const isEmpty = (data: LiquidityRows) => depthSides(data).rows.length === 0;

const gapText = (row: SidesRow) => `${row.settled ? "" : "≈ "}${imbalanceText(row.imbalance)}`;
const range = (usd: number, upperUsd: number) => (upperUsd > usd ? `${formatUsdFigure(usd)} to ${formatUsdFigure(upperUsd)}` : formatUsdFigure(usd));

/** On which side each large book is thinner: the dollars resting within 0.5% of the mid, bids against asks. */
export function SidesPanel({ read }: { read: LiquidityRead }) {
  const state = useLiquidityPanel(read, pick, { isEmpty });
  const block = read.data?.rows.data ?? null;
  const sides = useMemo(() => (block ? depthSides(block) : null), [block]);
  const rows = sides ? sides.rows.map((row) => ({ id: row.id, sold: row.bidUsd, bought: row.askUsd })) : [];
  const rowOf = (id: string) => sides?.rows.find((row) => row.id === id);
  const unsettled = sides?.rows.filter((row) => !row.settled).length ?? 0;

  return (
    <Panel
      id="perps-lq-sides"
      title="Bid and ask depth"
      suffix={`within ${DEPTH_BAND} bp`}
      emptyLabel="No book has both sides"
      capture={{ filename: "liquidity-bids-and-asks" }}
      legend={
        sides && (
          <>
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="inline-block h-2.5 w-2.5 rounded-[2px] bg-up" />
              Bids
            </span>
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="inline-block h-2.5 w-2.5 rounded-[2px] bg-down" />
              Asks
            </span>
            <span>
              The {formatCount(sides.rows.length)} deepest of {formatCount(sides.withBoth)} markets with both sides
              {sides.lacking > 0 ? `, ${formatCount(sides.lacking)} left out` : ""}
            </span>
            <span>Gap: + more on bids, - more on asks</span>
            {unsettled > 0 && <span>≈ aggregated books: which side is thinner is not settled</span>}
            <span>One read a market, lower bound where aggregated</span>
          </>
        )
      }
      skeletonSize={10}
      reserveHeight={HEIGHT}
      {...state}
    >
      {sides && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <FlowBars
              caption={`Depth within ${DEPTH_BAND} basis points of the mid, bids against asks, by market`}
              rows={rows}
              words={WORDS}
              tones={TONES}
              height={height}
              name={(row) => <MarketName id={row.id} href={marketHref(row.id)} />}
              end={(row) => {
                const market = rowOf(row.id);
                return market ? gapText(market) : null;
              }}
              tip={(row) => {
                const market = rowOf(row.id);
                if (!market) return null;
                return (
                  <>
                    <TipTitle>{marketText(market.id)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Bids" value={range(market.bidUsd, market.bidUpperUsd)} />
                      <TipFigure label="Asks" value={range(market.askUsd, market.askUpperUsd)} />
                    </TipLine>
                    <TipLine>
                      <TipFigure label="Read" value={`${formatUtcClock(market.readAt)} UTC`} />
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
