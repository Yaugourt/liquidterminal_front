"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatCount, formatFunding, formatFundingYearPercent, formatMarketPrice, formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsMarket } from "@/services/perps";
import { NoData } from "../../shared/checkup/NoData";
import { changeCell } from "../../shared/cells";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { bpText } from "../../liquidity/model";
import { categoryLabel, marketText } from "../../shared/labels";
import { ribbonFacts, type RibbonFacts } from "../model";

const pick = (answer: PerpsMarket) => answer.row;
const EXPECTED = ["hyperliquid"] as const;

const MISSING = "Hyperliquid gave no figure for this market";

const signedBp = (bp: number) => `${bp > 0 ? "+" : ""}${bpText(bp)} bp`;
const rankLine = (rank: { rank: number; of: number } | null, scope: string): RibbonLine => ({
  label: "Rank",
  value: rank === null ? <NoData reason="The market has no figure to rank" /> : `${formatCount(rank.rank)} of ${formatCount(rank.of)}`,
  share: rank === null ? undefined : scope,
});

/** The six figures of the market now, from the live read: the head of the page. Native and HIP-3 differ only in the cap of the open interest. */
export function RibbonPanel({ read, market }: { read: ReadState<PerpsMarket>; market: string }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const data = read.data?.row.data ?? null;
  const facts = useMemo<RibbonFacts | null>(() => (data ? ribbonFacts(data) : null), [data]);
  const none = <NoData reason={MISSING} />;
  const claim = facts && facts.price !== null ? `${marketText(market)} trades at ${formatMarketPrice(facts.price)}, ${formatPct(facts.change24h, { signed: true, decimals: 2 })} in 24 hours, with ${formatUsdFigure(facts.volumeUsd)} traded and ${formatUsdFigure(facts.oiUsd)} of open interest.` : undefined;

  return (
    <Panel id="perps-mkt-now" title="Now" suffix="24 hours" flush skeleton="kpis" skeletonSize={6} emptyLabel="No figure for this market" capture={{ filename: "market-now", claim }} legend={facts && <Legend items={[{ label: "Funding: positive means longs pay shorts" }, { label: "Mark and oracle: gap in basis points of the oracle" }]} />} {...state}>
      {facts && (
        <Ribbon count={6}>
          <RibbonCell
            label="Mark price"
            value={facts.price === null ? none : formatMarketPrice(facts.price)}
            lines={[
              { label: "24h change", value: facts.change24h === null ? <NoData reason="No price 24 hours ago" /> : changeCell(facts.change24h) },
              { label: "24h ago", value: facts.prevDayPx === null ? <NoData reason="No price 24 hours ago" /> : formatMarketPrice(facts.prevDayPx) },
            ]}
          />
          <RibbonCell
            label="Volume"
            value={facts.volumeUsd === null ? none : formatUsdFigure(facts.volumeUsd)}
            lines={[
              rankLine(facts.volumeRank, facts.rankScope),
              { label: "Over OI", value: facts.volumeOverOi === null ? <NoData reason="No open interest to compare with" /> : `${facts.volumeOverOi.toFixed(2)}x` },
            ]}
          />
          <RibbonCell
            label="Open interest"
            value={facts.oiUsd === null ? none : formatUsdFigure(facts.oiUsd)}
            split={facts.cap && facts.cap.usedPct !== null ? [{ value: facts.cap.usedPct, tone: "hip3" }, { value: Math.max(0, 100 - facts.cap.usedPct), tone: "muted" }] : undefined}
            lines={
              facts.cap
                ? [
                    { label: "Cap", value: formatUsdFigure(facts.cap.capUsd), share: facts.cap.atCap ? "at cap" : facts.cap.usedPct === null ? undefined : formatShare(facts.cap.usedPct, 100) },
                    rankLine(facts.oiRank, facts.rankScope),
                  ]
                : [rankLine(facts.oiRank, facts.rankScope), { label: "Of native", value: facts.oiShareOfDex === null ? <NoData reason="No total to compare with" /> : formatShare(facts.oiShareOfDex, 1, { decimals: 1 }) }]
            }
          />
          <RibbonCell
            label="Funding a year"
            value={facts.fundingYr === null ? <NoData reason="No funding rate for this market" /> : formatFundingYearPercent(facts.fundingYr)}
            lines={[
              { label: "Per hour", value: facts.fundingHourly === null ? <NoData reason="No funding rate for this market" /> : formatFunding(facts.fundingHourly) },
              { label: "Paid by", value: facts.payer === null ? <NoData reason="A rate of zero has no payer" /> : facts.payer },
            ]}
          />
          <RibbonCell
            label="Mark vs oracle"
            value={facts.markVsOracleBp === null ? <NoData reason="No oracle price" /> : signedBp(facts.markVsOracleBp)}
            lines={[
              { label: "Oracle", value: facts.oraclePx === null ? <NoData reason="No oracle price" /> : formatMarketPrice(facts.oraclePx) },
              { label: "Premium", value: facts.premiumBp === null ? <NoData reason="No premium reported" /> : signedBp(facts.premiumBp) },
            ]}
          />
          <RibbonCell
            label="Max leverage"
            value={facts.maxLeverage === null ? none : `${formatCount(facts.maxLeverage)}x`}
            lines={[
              { label: "Margin", value: facts.onlyIsolated === null ? <NoData reason="Margin mode not reported" /> : facts.onlyIsolated ? "isolated only" : "cross or isolated" },
              { label: "Category", value: facts.category === null ? <NoData reason="No category for this market" /> : categoryLabel(facts.category) },
            ]}
          />
        </Ribbon>
      )}
    </Panel>
  );
}
