import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatBasisPoints, formatCount, formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketRow } from "@/services/perps";
import { marketText } from "./labels";

/** The tab a tip is drawn for: the Overview has 7 day lines and tells the 7 day change, the Markets tab has no 7 day figure for most markets and leaves it out. */
export type TipTab = "overview" | "markets";

/** What a gains or drops row says on hover. The Markets tab adds the open interest. */
export function MoveTip({ row, tab = "overview" }: { row: MarketRow; tab?: TipTab }) {
  return (
    <>
      <TipTitle>{marketText(row.id)}</TipTitle>
      <TipLine>
        <TipFigure label="Price" value={formatMarketPrice(row.markPx)} />
        <TipFigure label="24h ago" value={formatMarketPrice(row.prevDayPx)} />
        {row.chg7d !== null && tab === "overview" && <TipFigure label="7d" value={formatPct(row.chg7d, { signed: true, decimals: 2 })} />}
        <TipFigure label="Volume" value={formatUsdFigure(row.volume24hUsd)} />
        {tab === "markets" && <TipFigure label="Open interest" value={formatUsdFigure(row.oiUsd)} />}
      </TipLine>
    </>
  );
}

/** Every figure we read for a market and have no column for. The Markets tab adds the gap between the mark and the oracle price, in basis points. */
export function MarketTip({ row, tab = "overview" }: { row: MarketRow; tab?: TipTab }) {
  const gap = row.markPx !== null && row.oraclePx !== null && row.oraclePx !== 0 ? row.markPx / row.oraclePx - 1 : null;
  return (
    <>
      <TipTitle>
        {marketText(row.id)}
        {row.onlyIsolated ? " · isolated only" : ""}
      </TipTitle>
      <TipLine>
        <TipFigure label="Mark" value={formatMarketPrice(row.markPx)} />
        <TipFigure label="Oracle" value={formatMarketPrice(row.oraclePx)} />
        <TipFigure label="Mid" value={formatMarketPrice(row.midPx)} />
      </TipLine>
      <TipLine>
        {tab === "markets" && gap !== null && <TipFigure label="Mark vs oracle" value={`${formatBasisPoints(gap)} bp`} />}
        {row.impactPxs && <TipFigure label="Impact" value={`${formatMarketPrice(row.impactPxs[0])} / ${formatMarketPrice(row.impactPxs[1])}`} />}
        <TipFigure label="Hourly funding" value={formatPct(row.fundingRate, { signed: true, decimals: 4 })} />
      </TipLine>
      <TipLine>
        {row.chg7d !== null && tab === "overview" && <TipFigure label="7d" value={formatPct(row.chg7d, { signed: true, decimals: 2 })} />}
        {row.dayBaseVlm !== null && <TipFigure label="Base volume" value={formatCount(row.dayBaseVlm)} />}
        {row.capUsd !== null && <TipFigure label="Cap" value={formatUsdFigure(row.capUsd)} />}
      </TipLine>
    </>
  );
}
