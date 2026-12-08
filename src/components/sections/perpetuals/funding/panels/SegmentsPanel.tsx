"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatCount, formatFundingYearPercent, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingCuts, PerpsFunding } from "@/services/perps";
import { segmentExtremes, segmentRows, SEGMENT_KINDS, type SegmentFacts, type SegmentKind } from "../model";
import { useFundingPanel, type FundingRead } from "../useFundingPanel";

const pick = (answer: PerpsFunding) => answer.cuts;
const isEmpty = (data: FundingCuts) => data.byDex.length === 0;

const columns: DataTableColumn<SegmentFacts>[] = [
  { id: "segment", header: "Segment", width: "minmax(80px,1fr)", sortValue: (row) => row.label, cell: (row) => row.label },
  { id: "markets", header: "Markets", width: "auto", numeric: true, sortValue: (row) => row.markets, cell: (row) => formatCount(row.markets) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "median", header: "Median", width: "auto", numeric: true, sortValue: (row) => row.median, cell: (row) => formatFundingYearPercent(row.median) },
  { id: "longs", header: "Longs pay", width: "auto", numeric: true, sortValue: (row) => row.longsShare, cell: (row) => formatShare(row.longsShare, 1) },
];

/**
 * The funding by DEX or by category: the markets, their open interest, the median annual rate weighted by open
 * interest and the share of markets where longs pay. The extremes are told among the segments at the open
 * interest floor. The category cut is missing when the backend has no categories copy: its tab is then off.
 */
export function SegmentsPanel({ read }: { read: FundingRead }) {
  const state = useFundingPanel(read, pick, { isEmpty });
  const [kind, setKind] = useState<SegmentKind>("dex");
  const cuts = read.data?.cuts.data ?? null;
  const floorUsd = read.data?.headline.data?.floorUsd ?? null;
  const hasCategories = cuts?.byCategory != null;
  // A visitor on the category tab whose next read has no categories copy falls back to the DEX cut.
  const shown: SegmentKind = kind === "category" && !hasCategories ? "dex" : kind;
  const rows = useMemo(() => (cuts ? (segmentRows(cuts, shown) ?? []) : []), [cuts, shown]);
  const extremes = useMemo(() => segmentExtremes(rows, floorUsd), [rows, floorUsd]);

  return (
    <Panel
      id="perps-funding-segments"
      title="By segment"
      suffix="annualized"
      control={<PanelSegment label="Cut" options={SEGMENT_KINDS.filter((option) => option.value === "dex" || hasCategories)} value={shown} onChange={setKind} />}
      emptyLabel="No segment"
      capture={{
        filename: "funding-by-segment",
        claim: extremes?.highest.median != null && extremes.lowest.median != null ? `${extremes.highest.label} has the highest median funding, ${formatFundingYearPercent(extremes.highest.median)} a year; ${extremes.lowest.label} the lowest, ${formatFundingYearPercent(extremes.lowest.median)}.` : undefined,
      }}
      figures={
        cuts && (
          <Figures>
            <Figure label="Highest median" value={extremes?.highest.label ?? ""} sub={extremes ? formatFundingYearPercent(extremes.highest.median) : undefined} word />
            <Figure label="Lowest median" value={extremes?.lowest.label ?? ""} sub={extremes ? formatFundingYearPercent(extremes.lowest.median) : undefined} word />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Weighted by open interest" }, ...(floorUsd !== null ? [{ label: `Highest and lowest: ${formatUsdAxis(floorUsd)}+ open interest` }] : [])]} />}
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {cuts && <DataTable caption={shown === "dex" ? "Funding by DEX" : "Funding by category"} columns={columns} rows={rows} rowId={(row) => row.key} rowHeight={32} emptyLabel="No segment" />}
    </Panel>
  );
}
