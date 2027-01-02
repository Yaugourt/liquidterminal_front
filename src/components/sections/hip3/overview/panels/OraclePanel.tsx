"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { splitMarketId } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3GapStats, Hip3Overview, Hip3OracleGap } from "@/services/hip3";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip3Door } from "../../shared/doors";
import { bpText, pctText, signedBpText } from "../../shared/labels";
import type { DexPalette } from "../../shared/palette";
import { DexSwatch } from "../../shared/DexSwatch";
import type { Hip3Read } from "../read";

const pick = (answer: Hip3Overview) => answer.oracleGap;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip3OracleGap) => data.all.compared === 0;

type DexGap = Hip3OracleGap["dexes"][number];

/** The wording of the headline: the weighted average, or, when one market moves it, the weighted median. */
export const headlineLabel = (stats: Hip3GapStats) => (stats.weighted.headKind === "med" ? "Weighted median gap" : "Weighted gap");

/** A DEX in a row: its colour, then its code. */
function GapDexName({ dex, palette }: { dex: string; palette: DexPalette }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <DexSwatch className={palette.of(dex).swatch} />
      <span className="mono truncate">{dex}</span>
    </span>
  );
}

const bpCell = (value: number | null, reason: string) => (value === null ? <NoData reason={reason} /> : bpText(value));

function widestCell(stats: Hip3GapStats) {
  if (!stats.widest) return <NoData reason="No market of this DEX has a gap" />;
  return (
    <span className="inline-flex items-baseline gap-2" title={stats.widest.market}>
      <span className="truncate">{splitMarketId(stats.widest.market).name}</span>
      <span className="mono text-text-secondary">{signedBpText(stats.widest.gapBp)}</span>
    </span>
  );
}

/**
 * The gap between each market's mark and its oracle price, in basis points, for every active DEX: the median, the
 * weighted figure (by open interest; the weighted median where one market moves the average), how many markets are over
 * the threshold, and the widest. A halted DEX has no live market, so it has no row.
 */
export function OraclePanel({ read, palette }: { read: Hip3Read; palette: DexPalette }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const gap = read.data?.oracleGap.data ?? null;
  const rows = useMemo(() => gap?.dexes.filter((dex) => dex.compared > 0) ?? [], [gap]);
  const order = read.data?.byDex.data?.rows;
  const sorted = useMemo(() => {
    const rank = new Map((order ?? []).map((row) => [row.dex, row.volumeRank ?? Infinity]));
    return [...rows].sort((a, b) => (rank.get(a.dex) ?? Infinity) - (rank.get(b.dex) ?? Infinity) || a.dex.localeCompare(b.dex));
  }, [rows, order]);
  const threshold = gap ? formatCount(gap.thresholdBp) : "50";
  const anyMedian = sorted.some((row) => row.weighted.headKind === "med");

  const columns = useMemo<DataTableColumn<DexGap>[]>(
    () => [
      { id: "dex", header: "DEX", width: "minmax(72px,1fr)", cell: (row) => <GapDexName dex={row.dex} palette={palette} /> },
      { id: "median", header: "Median", width: "minmax(56px,auto)", numeric: true, cell: (row) => bpCell(row.medianBp, "No market of this DEX has a gap") },
      {
        id: "weighted",
        header: "Weighted",
        width: "minmax(64px,auto)",
        numeric: true,
        cell: (row) => <span title={row.weighted.headKind === "med" ? "Weighted median: one market moves the weighted average" : "Weighted average"}>{bpCell(row.weighted.head, "No market of this DEX has a gap")}</span>,
      },
      { id: "over", header: `Over ${threshold} bp`, width: "minmax(72px,auto)", numeric: true, cell: (row) => formatCount(row.over.count) },
      { id: "widest", header: "Widest", width: "minmax(120px,auto)", cell: (row) => widestCell(row) },
    ],
    [palette, threshold]
  );

  const tip = (row: DexGap) => (
    <>
      <TipTitle>{`${row.dex}, ${formatCount(row.compared)} live markets`}</TipTitle>
      {row.widest && (
        <TipLine>
          <TipFigure label="Widest" value={`${splitMarketId(row.widest.market).name} ${signedBpText(row.widest.gapBp)} bp`} />
          {row.widest.oiUsd !== null && <TipFigure label="Its open interest" value={formatUsdFigure(row.widest.oiUsd)} />}
        </TipLine>
      )}
      <TipLine>
        <TipFigure label={`Over ${threshold} bp`} value={`${formatCount(row.over.count)} markets, ${formatUsdFigure(row.over.oiUsd)}`} />
      </TipLine>
      {row.largestOi && (
        <TipLine>
          <TipFigure label="Largest in open interest" value={`${splitMarketId(row.largestOi.market).name}, ${pctText(row.largestOi.share)}`} />
        </TipLine>
      )}
    </>
  );

  const all = gap?.all ?? null;
  return (
    <Panel
      id="hip3-oracle"
      title="Oracle gap"
      suffix="bp"
      figures={
        all && (
          <Figures>
            <Figure label={headlineLabel(all)} value={bpCell(all.weighted.head, "No market has a gap to weigh")} sub="all active DEXs" />
            <Figure label="Median gap" size="sm" value={bpCell(all.medianBp, "No market has a gap")} sub={`${formatCount(all.compared)} markets`} />
            <Figure label={`Over ${threshold} bp`} size="sm" value={formatCount(all.over.count)} sub={`${formatUsdFigure(all.over.oiUsd)} of open interest`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Mark against oracle, absolute" }, { label: "Weighted by open interest" }, ...(anyMedian ? [{ label: "A weighted median where one market moves the average" }] : [])]} />}
      door={hip3Door("DEXs")}
      capture={{ filename: "hip3-oracle-gap", claim: all && all.weighted.head !== null ? `Across the live HIP-3 markets the gap between mark and oracle is ${bpText(all.weighted.head)} bp weighted by open interest; ${formatCount(all.over.count)} markets are over ${threshold} bp, holding ${formatUsdFigure(all.over.oiUsd)}.` : undefined }}
      emptyLabel="No live market has an oracle price to compare"
      skeletonSize={4}
      reserveHeight={180}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={sorted}
          rowId={(row) => row.dex}
          title="Oracle gap by DEX"
          description="The gap between mark and oracle price of each active DEX, in basis points."
          card={(row) => <PhoneCard head={<GapDexName dex={row.dex} palette={palette} />} values={[<CardValue key="m" label="Median bp" value={bpCell(row.medianBp, "No market has a gap")} />, <CardValue key="w" label="Weighted bp" value={bpCell(row.weighted.head, "No market has a gap")} />, <CardValue key="o" label={`Over ${threshold} bp`} value={formatCount(row.over.count)} />]} />}
        />
      ) : (
        <DataTable caption="Oracle gap by DEX, in basis points" columns={columns} rows={sorted} rowId={(row) => row.dex} rowHeight={32} rowTip={tip} captureRows={8} emptyLabel="No DEX has a gap" />
      )}
    </Panel>
  );
}
