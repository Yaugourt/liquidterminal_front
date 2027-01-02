"use client";

import Link from "next/link";
import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Spark } from "@/components/socle/Spark";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatRatio, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3ByDexRow, Hip3Overview } from "@/services/hip3";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dexPath } from "../../dex/model";
import { DexSwatch } from "../../shared/DexSwatch";
import { hip3Door } from "../../shared/doors";
import { collateralText, pctText } from "../../shared/labels";
import type { DexPalette } from "../../shared/palette";
import { activeRows, DEX_ROUTINE, dexSeries, dexTitle, settle } from "../model";
import type { Hip3Read } from "../read";

const pick = (answer: Hip3Overview) => settle(answer.byDex, DEX_ROUTINE);
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const isEmpty = (data: { rows: readonly Hip3ByDexRow[] }) => activeRows(data.rows).length === 0;

/** A DEX in a row: its colour (the one of the history), then its code, with its full name in the tooltip; a link to the page of the DEX. */
function DexName({ row, palette }: { row: Hip3ByDexRow; palette: DexPalette }) {
  return (
    <Link href={dexPath(row.dex)} className="focus-ring group/dx inline-flex min-w-0 items-center gap-2 rounded-[2px] text-inherit" title={dexTitle(row)}>
      <DexSwatch className={palette.of(row.dex).swatch} />
      <span className="mono truncate group-hover/dx:underline group-hover/dx:decoration-text-tertiary group-hover/dx:underline-offset-[3px]">{row.dex}</span>
    </Link>
  );
}

/** The 30 day line is 56 px wide; the table with it needs this much room (columns plus their 12 px gaps), else the column is folded. */
const SPARK_WIDTH = 56;
const WITH_SPARK = 356;

const usdCell = (value: number | null) => (value === null ? <NoData reason="This figure is not read" /> : formatUsdFigure(value));
const shareCell = (value: number | null) => (value === null ? <NoData reason="HIP-3 has no volume to share" /> : pctText(value));

/**
 * The active DEXs ranked by volume: volume, share of HIP-3 volume, open interest and the daily volume of the last 30
 * complete days as a line of its own scale. A halted DEX is in its own panel. Each row's tip holds what the columns
 * leave out: the collateral, the markets, the volume over open interest and the 30 day total.
 */
export function DexPanel({ read, palette }: { read: Hip3Read; palette: DexPalette }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = useMemo(() => activeRows(read.data?.byDex.data?.rows ?? []), [read.data]);
  const history = read.data?.history.data ?? null;
  const top = rows[0];
  // The table is drawn inside the panel's padding: where the 30 day line does not fit, its column (and its legend) is left out.
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const showSpark = boxWidth === 0 || boxWidth >= WITH_SPARK;

  const columns = useMemo<DataTableColumn<Hip3ByDexRow>[]>(
    () => [
      { id: "dex", header: "DEX", width: "minmax(60px,1fr)", cell: (row) => <DexName row={row} palette={palette} /> },
      { id: "volume", header: "Volume", width: "minmax(64px,auto)", numeric: true, cell: (row) => usdCell(row.volumeUsd) },
      { id: "share", header: "Share", width: "minmax(48px,auto)", numeric: true, cell: (row) => shareCell(row.volumeShare) },
      { id: "oi", header: "Open interest", width: "minmax(80px,auto)", numeric: true, cell: (row) => usdCell(row.oiUsd) },
      ...(showSpark
        ? [
            {
              id: "spark",
              header: "30d",
              width: `${SPARK_WIDTH}px`,
              cell: (row: Hip3ByDexRow) => (row.spark === null ? <NoData reason="This DEX has no daily history in the last 30 days" /> : <Spark values={row.spark} width={SPARK_WIDTH} label={`Daily volume of ${row.dex} over 30 days`} />),
            },
          ]
        : []),
    ],
    [palette, showSpark]
  );

  const tip = (row: Hip3ByDexRow) => {
    const series = dexSeries(history, row.dex);
    const collateral = collateralText(row.collateral);
    return (
      <>
        <TipTitle>{dexTitle(row)}</TipTitle>
        <TipLine>
          {collateral.text !== "" && <TipFigure label="Collateral" value={collateral.text} />}
          <TipFigure label="Markets" value={`${formatCount(row.markets.live)} of ${formatCount(row.markets.listed)}`} />
        </TipLine>
        <TipLine>
          {row.volumeUsd !== null && row.oiUsd !== null && row.oiUsd > 0 && <TipFigure label="Volume / OI" value={formatRatio(row.volumeUsd / row.oiUsd)} />}
          {series?.figures.volume.totalUsd != null && <TipFigure label="30 days" value={formatUsdFigure(series.figures.volume.totalUsd)} />}
        </TipLine>
      </>
    );
  };

  return (
    <Panel
      id="hip3-dexs"
      title="DEXs"
      suffix="active, 24h"
      figures={
        top && (
          <Figures>
            <Figure label={`${top.dex}, share of volume`} value={top.volumeShare === null ? <NoData reason="HIP-3 has no volume to share" /> : pctText(top.volumeShare)} sub={top.volumeUsd === null ? undefined : formatUsdFigure(top.volumeUsd)} />
            <Figure label={`${top.dex}, share of open interest`} size="sm" value={top.oiShare === null ? <NoData reason="HIP-3 has no open interest to share" /> : pctText(top.oiShare)} sub={top.oiUsd === null ? undefined : formatUsdFigure(top.oiUsd)} />
          </Figures>
        )
      }
      legend={<Legend items={showSpark ? [{ label: "Live markets" }, { label: "30d: own scale" }] : [{ label: "Live markets" }]} />}
      door={hip3Door("DEXs")}
      capture={{
        filename: "hip3-dexs",
        claim: top && top.volumeShare !== null && top.oiShare !== null ? `${top.dex} carries ${pctText(top.volumeShare)} of HIP-3 volume and ${pctText(top.oiShare)} of open interest${rows.length > 1 ? `; the ${rows.length > 2 ? `${rows.length - 1} other active DEXs share` : "other active DEX holds"} the rest` : ""}.` : undefined,
      }}
      emptyLabel="No DEX is active"
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.dex}
          title="Active DEXs"
          description="The active HIP-3 DEXs by volume over 24 hours."
          card={(row) => <PhoneCard head={<DexName row={row} palette={palette} />} values={[<CardValue key="v" label="Volume" value={usdCell(row.volumeUsd)} />, <CardValue key="s" label="Share" value={shareCell(row.volumeShare)} />, <CardValue key="o" label="Open interest" value={usdCell(row.oiUsd)} />]} />}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Active HIP-3 DEXs by 24 hour volume" columns={columns} rows={rows} rowId={(row) => row.dex} rowHeight={38} rowTip={tip} captureRows={8} emptyLabel="No DEX is active" />
        </div>
      )}
    </Panel>
  );
}
