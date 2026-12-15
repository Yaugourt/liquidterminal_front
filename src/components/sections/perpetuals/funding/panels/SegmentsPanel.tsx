"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatFundingYearPercent, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FundingCuts, PerpsFunding } from "@/services/perps";
import { segmentExtremes, segmentRows, type SegmentExtremes, type SegmentFacts } from "../model";
import { useFundingPanel, type FundingRead } from "../useFundingPanel";

const pick = (answer: PerpsFunding) => answer.cuts;
const isEmpty = (data: FundingCuts) => data.byDex.length === 0;

/** The columns of one cut; the first one is named after the cut (DEX or Category). */
const columnsFor = (segment: string): DataTableColumn<SegmentFacts>[] => [
  { id: "segment", header: segment, width: "minmax(80px,1fr)", sortValue: (row) => row.label, cell: (row) => row.label },
  { id: "markets", header: "Markets", width: "auto", numeric: true, sortValue: (row) => row.markets, cell: (row) => formatCount(row.markets) },
  { id: "oi", header: "Open interest", width: "auto", numeric: true, sortValue: (row) => row.oiUsd, cell: (row) => formatUsdFigure(row.oiUsd) },
  { id: "median", header: "Median", width: "auto", numeric: true, sortValue: (row) => row.median, cell: (row) => formatFundingYearPercent(row.median) },
  { id: "longs", header: "Longs pay", width: "auto", numeric: true, sortValue: (row) => row.longsShare, cell: (row) => formatShare(row.longsShare, 1) },
];
const DEX_COLUMNS = columnsFor("DEX");
const CATEGORY_COLUMNS = columnsFor("Category");

/** The highest and the lowest median of one cut, as two figures; nothing when the cut has no two segments at the floor. */
function extremeFigures(extremes: SegmentExtremes | null, noun: string) {
  if (!extremes) return null;
  return (
    <>
      <Figure label={`Highest ${noun}`} value={extremes.highest.label} sub={formatFundingYearPercent(extremes.highest.median)} word />
      <Figure label={`Lowest ${noun}`} value={extremes.lowest.label} sub={formatFundingYearPercent(extremes.lowest.median)} word />
    </>
  );
}

/**
 * The funding by DEX and by category, one table under the other: the markets, their open interest, the median
 * annual rate weighted by open interest and the share of markets where longs pay. The extremes of each cut are told
 * among its segments at the open interest floor. The category table is left out when the backend has no categories
 * copy.
 */
export function SegmentsPanel({ read }: { read: FundingRead }) {
  const state = useFundingPanel(read, pick, { isEmpty });
  const cuts = read.data?.cuts.data ?? null;
  const floorUsd = read.data?.headline.data?.floorUsd ?? null;
  const dexRows = useMemo(() => (cuts ? (segmentRows(cuts, "dex") ?? []) : []), [cuts]);
  const categoryRows = useMemo(() => (cuts ? segmentRows(cuts, "category") : null), [cuts]);
  const dexExtremes = useMemo(() => segmentExtremes(dexRows, floorUsd), [dexRows, floorUsd]);
  const categoryExtremes = useMemo(() => (categoryRows ? segmentExtremes(categoryRows, floorUsd) : null), [categoryRows, floorUsd]);

  return (
    <Panel
      id="perps-funding-segments"
      title="By segment"
      suffix="annualized"
      emptyLabel="No segment"
      capture={{
        filename: "funding-by-segment",
        claim:
          dexExtremes?.highest.median != null && dexExtremes.lowest.median != null
            ? `Among DEXs, ${dexExtremes.highest.label} has the highest median funding, ${formatFundingYearPercent(dexExtremes.highest.median)} a year; ${dexExtremes.lowest.label} the lowest, ${formatFundingYearPercent(dexExtremes.lowest.median)}.`
            : undefined,
      }}
      figures={
        cuts && (dexExtremes || categoryExtremes) ? (
          <Figures>
            {extremeFigures(dexExtremes, "DEX")}
            {extremeFigures(categoryExtremes, "category")}
          </Figures>
        ) : undefined
      }
      legend={<Legend items={[{ label: "Weighted by open interest" }, ...(floorUsd !== null ? [{ label: `Highest and lowest: ${formatUsdAxis(floorUsd)}+ open interest` }] : [])]} />}
      skeletonSize={8}
      reserveHeight={420}
      {...state}
    >
      {cuts && (
        <div className="flex flex-col gap-5">
          <DataTable phoneColumns={["segment", "median", "longs"]} caption="Funding by DEX" columns={DEX_COLUMNS} rows={dexRows} rowId={(row) => row.key} rowHeight={32} emptyLabel="No DEX" />
          {categoryRows && <DataTable phoneColumns={["segment", "median", "longs"]} caption="Funding by category" columns={CATEGORY_COLUMNS} rows={categoryRows} rowId={(row) => row.key} rowHeight={32} emptyLabel="No category" />}
        </div>
      )}
    </Panel>
  );
}
