"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { Ribbon, RibbonCell, type RibbonLine } from "@/components/socle/Ribbon";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidityScope, PerpsLiquidity } from "@/services/perps";
import { marketText } from "../../shared/labels";
import { NoData } from "../../shared/checkup/NoData";
import { bpText, COST_SIZES, DEFAULT_BAND, marketsOf, ribbonFigures, type CostSize } from "../model";
import { useLiquidityBlocksPanel, type LiquidityRead } from "../useLiquidityPanel";

export const SCOPE_OPTIONS: ReadonlyArray<{ value: LiquidityScope; label: string }> = [
  { value: "top", label: "Largest" },
  { value: "all", label: "All" },
];

const pick = (answer: PerpsLiquidity) => [answer.rows, answer.groups, answer.cost];

/** A figure of a ribbon line in basis points, or the dash when no market of the group has one. */
const bpLine = (value: number | null) => (value === null ? <NoData reason="No market of this group has this figure" /> : bpText(value));
const usdLine = (value: number | null) => (value === null ? <NoData reason="No market of this group has this figure" /> : formatUsdFigure(value));

/**
 * The headline of the tab, from the one read: the median spread, the depth within 50 bp (the back's sum over the
 * markets with both sides read) and, when the order cost is read for some markets, the median cost of a $10K, $100K
 * and $1M order. Native and HIP-3 are lines under each figure. A cost cell appears only for a size that some market
 * has a cost for, and says how many markets that is.
 */
export function RibbonPanel({ read, scope, onScope }: { read: LiquidityRead; scope: LiquidityScope; onScope: (scope: LiquidityScope) => void }) {
  const state = useLiquidityBlocksPanel(read, pick);
  const answer = read.data;
  const figures = useMemo(() => {
    const rows = answer?.rows.data;
    if (!rows) return null;
    return ribbonFigures(rows, answer.groups.data, marketsOf(rows, answer.cost.data), DEFAULT_BAND);
  }, [answer]);
  const costed = figures ? COST_SIZES.filter((size) => figures.cost[size.value].priced > 0) : [];
  const cells = figures ? 1 + (figures.depth.total !== null ? 1 : 0) + costed.length : 0;
  const share = (part: number | null, whole: number | null) => formatShare(part, whole, { decimals: 0 });

  const costLines = (size: CostSize): RibbonLine[] => {
    const cost = figures!.cost[size];
    return [
      { label: "Native", value: bpLine(cost.native) },
      { label: "HIP-3", value: bpLine(cost.hip3) },
    ];
  };

  // The cost is read for a few markets only: how many is said once, in the legend (and in the image's sentence), not under each cost.
  const priced = costed.map((size) => figures!.cost[size.value].priced);
  const pricedText = priced.length === 0 ? "" : Math.min(...priced) === Math.max(...priced) ? `${formatCount(priced[0])}` : `${formatCount(Math.min(...priced))} to ${formatCount(Math.max(...priced))}`;
  const suffix = answer?.rows.data ? `${formatCount(answer.rows.data.withRead)} markets` : undefined;
  const claim = figures && figures.spread.median !== null ? `Median spread ${bpText(figures.spread.median)} bp across ${formatCount(figures.withRead)} markets${figures.spread.widest ? `, widest ${marketText(figures.spread.widest.id)} at ${bpText(figures.spread.widest.row.spreadBp)} bp` : ""}${pricedText ? `, cost priced for ${pricedText}` : ""}.` : undefined;

  return (
    <Panel
      id="perps-lq-ribbon"
      title="Liquidity"
      suffix={suffix}
      control={<PanelSegment label="Markets" options={SCOPE_OPTIONS} value={scope} onChange={onScope} />}
      flush
      skeleton="kpis"
      skeletonSize={5}
      emptyLabel="No market has a read yet"
      capture={{ filename: "liquidity", claim }}
      legend={
        figures && (
          <>
            {figures.withRead < figures.inScope && <Legend items={[{ label: `Books read for ${formatCount(figures.withRead)} of ${formatCount(figures.inScope)} markets` }]} />}
            <Legend
              items={[
                ...(figures.spread.widest ? [{ label: `Widest spread: ${marketText(figures.spread.widest.id)}, ${bpText(figures.spread.widest.row.spreadBp)} bp` }] : []),
                ...(figures.depth.deepest ? [{ label: `Deepest: ${marketText(figures.depth.deepest.id)}, ${formatUsdFigure(figures.depth.deepest.row.bands[figures.depth.band].totalUsd)}` }] : []),
                { label: figures.depth.exact ? "Depth: both sides" : "Depth: both sides, at least" },
                { label: "Spread and cost: median of the markets, in bp" },
                ...(pricedText ? [{ label: `Cost priced for ${pricedText} markets` }] : []),
              ]}
            />
          </>
        )
      }
      {...state}
    >
      {figures && figures.withRead > 0 && cells > 0 ? (
        <Ribbon count={cells}>
          <RibbonCell
            label="Spread"
            value={figures.spread.median === null ? <NoData reason="No market has a usable book" /> : `${bpText(figures.spread.median)} bp`}
            lines={[
              { label: "Native", value: bpLine(figures.spread.native) },
              { label: "HIP-3", value: bpLine(figures.spread.hip3) },
            ]}
          />
          {figures.depth.total !== null && (
            <RibbonCell
              label={`Depth within ${figures.depth.band} bp`}
              value={`${figures.depth.exact ? "" : "≥"}${formatUsdFigure(figures.depth.total)}`}
              split={[
                { value: figures.depth.native ?? 0, tone: "native" },
                { value: figures.depth.hip3 ?? 0, tone: "hip3" },
              ]}
              lines={[
                { label: "Native", value: usdLine(figures.depth.native), share: share(figures.depth.native, figures.depth.total) },
                { label: "HIP-3", value: usdLine(figures.depth.hip3), share: share(figures.depth.hip3, figures.depth.total) },
              ]}
            />
          )}
          {costed.map((size) => (
            <RibbonCell key={size.value} label={`Cost of ${size.label}`} value={figures.cost[size.value].median === null ? <NoData reason="No market has this cost" /> : `${bpText(figures.cost[size.value].median)} bp`} lines={costLines(size.value)} />
          ))}
        </Ribbon>
      ) : null}
    </Panel>
  );
}
