"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount, formatFundingYearPercent, formatPct, formatPoints, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingPair, FundingPairs, PerpsFunding } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { bestPair, PAIR_SCOPES, pairRows, type PairScope } from "../model";
import { useFundingPanel, type FundingRead } from "../useFundingPanel";

/** Rows the table shows before "Show all". */
const PAGE_SIZE = 10;

const pick = (answer: PerpsFunding) => answer.pairs;
const isEmpty = (data: FundingPairs) => data.rows.length === 0;

const columns: DataTableColumn<FundingPair>[] = [
  { id: "asset", header: "Asset", width: "minmax(64px,.8fr)", sortValue: (row) => row.ticker, cell: (row) => row.ticker },
  { id: "high", header: "Higher", width: "minmax(112px,1fr)", sortValue: (row) => marketText(row.high.id), cell: (row) => <MarketName id={row.high.id} href={marketHref(row.high.id)} /> },
  { id: "highYr", header: "Funding · yr", width: "auto", numeric: true, sortValue: (row) => row.high.fundingYr, cell: (row) => formatFundingYearPercent(row.high.fundingYr) },
  { id: "highOi", captureHide: true, header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.high.oiUsd, cell: (row) => formatUsdFigure(row.high.oiUsd) },
  { id: "low", header: "Lower", width: "minmax(112px,1fr)", sortValue: (row) => marketText(row.low.id), cell: (row) => <MarketName id={row.low.id} href={marketHref(row.low.id)} /> },
  { id: "lowYr", header: "Funding · yr", width: "auto", numeric: true, sortValue: (row) => row.low.fundingYr, cell: (row) => formatFundingYearPercent(row.low.fundingYr) },
  { id: "lowOi", captureHide: true, header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.low.oiUsd, cell: (row) => formatUsdFigure(row.low.oiUsd) },
  { id: "gap", header: "Gap · pts", width: "auto", numeric: true, sortValue: (row) => row.gapYr, cell: (row) => formatPoints(row.gapYr) },
];

/**
 * The same asset listed on several venues of Hyperliquid (identical names after the DEX prefix, mark prices
 * within the backend's tolerance): the higher and the lower rate with their open interest, and the gap in
 * points of annual funding. By default only the pairs whose two sides are both at the open interest floor.
 */
export function PairsPanel({ read }: { read: FundingRead }) {
  const state = useFundingPanel(read, pick, { isEmpty });
  const [scope, setScope] = useState<PairScope>("floor");
  const block = read.data?.pairs.data ?? null;
  const rows = useMemo(() => (block ? pairRows(block.rows, scope) : []), [block, scope]);
  const best = useMemo(() => (block ? bestPair(block.rows) : null), [block]);

  return (
    <Panel
      id="perps-funding-pairs"
      title="Same asset, several DEXs"
      suffix="annualized"
      control={<PanelSegment label="Pairs" options={PAIR_SCOPES} value={scope} onChange={setScope} />}
      emptyLabel="No asset is listed twice"
      capture={{
        filename: "funding-same-asset",
        claim: best ? `${best.ticker} is the pair with the most open interest on its thinner side: ${formatFundingYearPercent(best.high.fundingYr)} on ${marketText(best.high.id)} and ${formatFundingYearPercent(best.low.fundingYr)} on ${marketText(best.low.id)}.` : undefined,
      }}
      figures={
        block && (
          <Figures>
            <Figure label="Assets listed twice or more" value={formatCount(block.tickers)} sub={`${formatCount(block.aboveFloor)} with both sides at the floor`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Higher minus lower, in points" }, { label: block ? `Identical names after the prefix, marks within ${formatPct(block.priceTolerance, { decimals: 0 })}` : "Identical names after the prefix" }]} />}
      skeletonSize={6}
      reserveHeight={380}
      {...state}
    >
      {block && <DataTable phoneColumns={["asset", "highYr", "gap"]} caption="The same asset on several DEXs" columns={columns} rows={rows} rowId={(row) => row.ticker} rowHeight={32} pageSize={PAGE_SIZE} emptyLabel="No pair at the floor" />}
    </Panel>
  );
}
