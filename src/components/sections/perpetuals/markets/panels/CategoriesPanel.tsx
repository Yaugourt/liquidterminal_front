"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatPct, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { changeCell } from "../../shared/cells";
import { categoryLabel, hasOtherCategory, OTHER_CATEGORY_NOTE } from "../../shared/labels";
import { categories, MOVE_FLOOR_USD, type CategoryFacts } from "../model";
import { oldestOf, useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

function CategoryTip({ row }: { row: CategoryFacts }) {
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

/** Markets, volume, open interest and move of each category, and what lies outside crypto. It needs the categories copy: without it the panel fails alone. */
export function CategoriesPanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt: (data) => oldestOf(data.readAt, data.categoriesReadAt), unavailable: (data) => data.categoriesReadAt === null });
  const data = read.data;
  const figures = useMemo(() => (data ? categories(data.rows) : null), [data]);
  const largest = figures?.outside.largest ?? null;
  const max = figures ? Math.max(1, ...figures.list.map((row) => row.volumeUsd ?? 0)) : 1;

  return (
    <Panel
      id="perps-markets-categories"
      title="By category"
      suffix="24h"
      capture={{
        filename: "markets-by-category",
        claim: largest ? `${categoryLabel(largest.key)} are the largest category after crypto, with ${formatUsdFigure(largest.volumeUsd)} of 24-hour volume across ${formatCount(largest.markets)} markets.` : undefined,
      }}
      figures={
        figures && (
          <Figures>
            <Figure label="Outside crypto" value={formatUsdFigure(figures.outside.volumeUsd)} sub={figures.outside.share === null ? undefined : `${formatShare(figures.outside.share, 1)} of volume`} />
            <Figure label="Markets" value={formatCount(figures.outside.markets)} sub="outside crypto" size="sm" />
            <Figure label="Largest" value={largest ? categoryLabel(largest.key) : ""} sub={largest ? formatUsdFigure(largest.volumeUsd) : undefined} size="sm" word />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Native", tone: "native" }, { label: "HIP-3", tone: "hip3" }, { label: `Move: ${formatUsdAxis(MOVE_FLOOR_USD)}+ volume` }, ...(figures && hasOtherCategory(figures.list) ? [{ label: OTHER_CATEGORY_NOTE }] : [])]} />}
      skeletonSize={8}
      {...state}
    >
      {figures && (
        <DataTable phoneColumns={["name", "volume", "move"]}
          caption="Markets, volume and open interest by category"
          rowHeight={28}
          rowId={(row) => row.key}
          rows={figures.list}
          rowTip={(row) => <CategoryTip row={row} />}
          columns={[
            { id: "name", header: "Category", width: "minmax(0,auto)", cell: (row) => categoryLabel(row.key) },
            {
              id: "bar",
              header: "",
              width: "minmax(24px,1fr)",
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
            { id: "markets", header: "Markets", width: "auto", numeric: true, cell: (row) => formatCount(row.markets) },
            { id: "volume", header: "Volume", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.volumeUsd) },
            { id: "oi", header: "OI", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.oiUsd) },
            { id: "move", header: "Move", absent: "No market of this group has both a 24h move and $1M of volume", width: "auto", numeric: true, cell: (row) => changeCell(row.move) },
          ]}
        />
      )}
    </Panel>
  );
}
