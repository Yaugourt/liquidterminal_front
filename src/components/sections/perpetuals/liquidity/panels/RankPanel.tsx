"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { MarketName } from "@/components/socle/DexTag";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { PerpsLiquidity } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { bpText, costOf, costSize, COST_SIZES, marketsOf, rankLists, type CostSize, type LiquidityMarket } from "../model";
import { COST_SOURCES, useLiquidityPanel, type LiquidityRead } from "../useLiquidityPanel";

const pick = (answer: PerpsLiquidity) => answer.cost;

/** One end of the ranking: market, bar on the cost scale shared by both ends, the cost, and the spread beside it. */
function Ranking({ caption, heading, markets, size, max }: { caption: string; heading: string; markets: readonly LiquidityMarket[]; size: CostSize; max: number }) {
  return (
    <div className="min-w-0">
      <RankBar
        caption={caption}
        head={[heading, "", "Cost · bp", "Spread"]}
        max={max}
        rows={markets.map((market) => ({
          id: market.id,
          label: <MarketName id={market.id} href={marketHref(market.id)} />,
          segments: [{ value: costOf(market, size) ?? 0, tone: market.dex === null ? "native" : "hip3" }],
          value: bpText(costOf(market, size)),
          share: market.row.spreadBp === null ? "" : bpText(market.row.spreadBp),
        }))}
      />
    </div>
  );
}

/**
 * The cheapest and the costliest markets to trade for one order size, among the markets that have a cost (the paid
 * read covers a few). The panel says how many are priced; the two ends never share a market. The cost is the mean of a
 * buy and a sell, in basis points of the mid; the spread is beside it so a market that is cheap only for small orders
 * shows. `wide` lays the two lists side by side (the panel is alone in its row).
 */
export function RankPanel({ read, size, onSize, wide }: { read: LiquidityRead; size: CostSize; onSize: (size: CostSize) => void; wide: boolean }) {
  const state = useLiquidityPanel(read, pick, { expected: COST_SOURCES });
  const answer = read.data;
  const lists = useMemo(() => {
    const rows = answer?.rows.data;
    return rows ? rankLists(marketsOf(rows, answer.cost.data), size) : null;
  }, [answer, size]);
  const max = lists ? Math.max(...[...lists.cheapest, ...lists.costliest].map((market) => costOf(market, size) ?? 0)) : 1;
  const costliest = lists?.costliest[0] ?? null;
  const cheapest = lists?.cheapest[0] ?? null;
  const words = costSize(size);
  const claim = costliest && cheapest ? `Of ${formatCount(lists!.priced)} priced markets, ${marketText(cheapest.id)} is the cheapest for a ${words.label} order at ${bpText(costOf(cheapest, size))} bp and ${marketText(costliest.id)} the costliest at ${bpText(costOf(costliest, size))} bp.` : undefined;

  return (
    <Panel
      id="perps-lq-rank"
      title="Cheapest and costliest"
      suffix={`${words.label} order`}
      control={<PanelSegment label="Order size" options={COST_SIZES.map((entry) => ({ value: entry.value, label: entry.label }))} value={size} onChange={onSize} />}
      controlWraps
      capture={{ filename: "liquidity-cheapest-costliest", claim }}
      figures={
        lists &&
        costliest &&
        cheapest && (
          <Figures>
            <Figure label="Costliest" value={`${bpText(costOf(costliest, size))} bp`} sub={marketText(costliest.id)} />
            <Figure size="sm" label="Cheapest" value={`${bpText(costOf(cheapest, size))} bp`} sub={marketText(cheapest.id)} />
            <Figure size="sm" label="Priced" value={formatCount(lists.priced)} sub={`of ${formatCount(lists.of)} markets`} />
          </Figures>
        )
      }
      legend={
        <Legend>
          <Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }]} />
          <span>Mean of a buy and a sell, in bp of the mid</span>
        </Legend>
      }
      skeleton="block"
      reserveHeight={280}
      {...state}
    >
      {lists && (
        <div className={wide ? "grid grid-cols-2 gap-x-6 max-[900px]:grid-cols-1 max-[900px]:gap-y-4" : "space-y-4"}>
          <Ranking caption="The cheapest markets to trade" heading="Cheapest" markets={lists.cheapest} size={size} max={max} />
          <Ranking caption="The costliest markets to trade" heading="Costliest" markets={lists.costliest} size={size} max={max} />
        </div>
      )}
    </Panel>
  );
}
