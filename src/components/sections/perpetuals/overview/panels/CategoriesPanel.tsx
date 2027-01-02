"use client";

import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { SourceId } from "@/components/socle/sources";
import { formatCount, formatPct, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { CategoriesBlock, CategorySummary, PerpsOverview } from "@/services/perps";
import { categoryLabel, doorToTab, hasOtherCategory, OTHER_CATEGORY_NOTE } from "../../shared/labels";
import { useBlockPanel } from "../../shared/useBlockPanel";
import type { OverviewRead } from "../useBlockPanel";

const EXPECTED: readonly SourceId[] = ["hyperliquid"];
const pick = (overview: PerpsOverview) => overview.categories;
const isEmpty = (data: CategoriesBlock) => data.list.length === 0;

function CategoryTip({ row }: { row: CategorySummary }) {
  return (
    <>
      <TipTitle>
        {categoryLabel(row.key)} · {formatCount(row.markets)} markets
      </TipTitle>
      <TipLine>
        <TipFigure label="Native" value={formatUsdFigure(row.nativeVolumeUsd)} />
        <TipFigure label="HIP-3" value={formatUsdFigure(row.hip3VolumeUsd)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Open interest" value={formatUsdFigure(row.oiUsd)} />
        {row.move !== null && <TipFigure label="Move" value={formatPct(row.move, { signed: true, decimals: 2 })} />}
      </TipLine>
    </>
  );
}

/** O5, "By category": the volume of every category with its native and HIP-3 parts, and what lies outside crypto. */
export function CategoriesPanel({ read }: { read: OverviewRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const categories = read.data?.categories.data ?? null;
  const max = categories ? Math.max(1, ...categories.list.map((row) => row.volumeUsd ?? 0)) : 1;
  const largest = categories?.outsideCrypto.largest ?? null;

  return (
    <Panel
      id="perps-categories"
      title="By category"
      suffix="24h"
      capture={{
        filename: "volume-by-category",
        claim: largest ? `${categoryLabel(largest.key)} are the largest category after crypto, with ${formatUsdFigure(largest.volumeUsd)} of 24-hour volume.` : undefined,
      }}
      figures={
        categories && (
          <Figures>
            <Figure label="Outside crypto" value={formatUsdFigure(categories.outsideCrypto.volumeUsd)} sub={categories.outsideCrypto.share === null ? undefined : `${formatShare(categories.outsideCrypto.share, 1)} of volume`} />
            <Figure label="Largest" value={largest ? categoryLabel(largest.key) : ""} sub={largest ? formatUsdFigure(largest.volumeUsd) : undefined} size="sm" word />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, ...(categories && hasOtherCategory(categories.list) ? [{ label: OTHER_CATEGORY_NOTE }] : [])]} />}
      door={doorToTab("Markets")}
      skeletonSize={8}
      {...state}
    >
      {categories && (
        <DataTable
          fill
          caption="Volume by category"
          rowHeight={28}
          rowId={(row) => row.key}
          rows={categories.list}
          rowTip={(row) => <CategoryTip row={row} />}
          columns={[
            { id: "name", header: "Category", width: "minmax(0,auto)", cell: (row) => categoryLabel(row.key) },
            {
              id: "bar",
              header: "",
              width: "minmax(32px,1fr)",
              cell: (row) => (
                <BarCell
                  segments={[
                    { value: row.nativeVolumeUsd ?? 0, tone: "native" },
                    { value: row.hip3VolumeUsd ?? 0, tone: "hip3" },
                  ]}
                  max={max}
                />
              ),
            },
            { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.volumeUsd) },
            { id: "share", header: "Share", width: "auto", numeric: true, cell: (row) => <span className="text-[12px] text-text-secondary">{formatShare(row.volumeShare, 1)}</span> },
          ]}
        />
      )}
    </Panel>
  );
}
