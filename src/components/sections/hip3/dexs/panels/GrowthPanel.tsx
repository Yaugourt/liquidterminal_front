"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { SplitBar } from "@/components/socle/SplitBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3Dexs } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DexSwatch } from "../../shared/DexSwatch";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { pctText } from "../../shared/labels";
import type { DexPalette } from "../../shared/palette";
import { feeScaleText } from "../labels";
import { growthFigures, growthLines, type GrowthLine } from "../model";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => answer.growth;
const EXPECTED = ["hyperliquid"] as const;
const NO_METAS = "The growth mode of this DEX's markets is not read";

/** The line under the table: the whole of the active DEXs, in the same columns. */
const TOTAL = "total";

type Line = GrowthLine & { total?: true };

/**
 * Growth mode: Hyperliquid cuts the fees of a new market by at least 90 percent while its builder develops it. For
 * each active DEX, how many of its live markets are in growth mode, their part of its 24 hour volume and its fee
 * scale, then the total. Only the active DEXs are listed (a halted DEX has no live market). Where the panel is too
 * narrow the bar is folded, then the fee scale.
 */
export function GrowthPanel({ read, palette }: { read: Hip3DexsRead; palette: DexPalette }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.every((row) => row.status !== "active") });
  const growth = read.data?.growth.data ?? null;
  const figures = useMemo(() => (growth ? growthFigures(growth) : null), [growth]);
  const lines = useMemo(() => (growth ? growthLines(growth) : []), [growth]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const rows = useMemo<Line[]>(() => {
    if (!growth || !figures) return lines;
    // The scale of the whole is the range over the active DEXs; it is unknown as soon as one DEX's scale is.
    const scales = lines.map((row) => row.feeScale);
    const known = scales.every((scale) => scale !== null && scale.min !== null && scale.max !== null);
    const feeScale = known ? { min: Math.min(...scales.map((scale) => scale?.min ?? Infinity)), max: Math.max(...scales.map((scale) => scale?.max ?? -Infinity)), atOne: figures.atOne ?? 0 } : null;
    return [...lines, { dex: TOTAL, growth: figures.growthMarkets, standard: figures.standardMarkets, volumeShare: figures.volumeShare, feeScale, total: true }];
  }, [growth, figures, lines]);
  const count = (value: number | null) => (value === null ? <NoData reason={NO_METAS} /> : formatCount(value));

  const columns = useMemo(() => {
    const list: Array<FitColumn<Line> | false> = [
      { id: "dex", header: "DEX", width: track(88, true), need: 88, fold: 0, cell: (row) => (row.total ? <b className="font-semibold">All active</b> : <span className="inline-flex min-w-0 items-center gap-2"><DexSwatch className={palette.of(row.dex).swatch} /><span className="mono truncate">{row.dex}</span></span>) },
      { id: "bar", header: "Markets", width: track(88), need: 88, fold: 2, cell: (row) => (row.growth === null || row.standard === null ? <NoData reason={NO_METAS} /> : <span className="block w-full"><SplitBar parts={[{ value: row.growth, tone: "hip3" }, { value: row.standard, tone: "muted" }]} /></span>) },
      { id: "growth", header: "Growth", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => count(row.growth) },
      { id: "standard", header: "Standard", width: track(74), need: 74, fold: 0, numeric: true, cell: (row) => count(row.standard) },
      { id: "volume", header: "Volume", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => (row.volumeShare === null ? <NoData reason={row.total ? "The volume of the active DEXs is 0" : "This DEX has no volume to share"} /> : pctText(row.volumeShare)) },
      lines.some((row) => feeScaleText(row.feeScale) !== null) && { id: "fee", header: "Fee scale", width: track(90), need: 90, fold: 1, numeric: true, cell: (row) => feeScaleText(row.feeScale) ?? <NoData reason={NO_METAS} /> },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Line> => column !== false), phone ? 0 : boxWidth);
  }, [lines, palette, phone, boxWidth]);

  const lowScale = lines.filter((row) => row.feeScale !== null && row.feeScale.min !== null && row.feeScale.min < 1);
  const tip = (row: Line) => {
    if (row.total && figures) {
      return (
        <>
          <TipTitle>All active DEXs</TipTitle>
          <TipLine>
            <TipFigure label="Growth mode" value={`${formatCount(figures.growthMarkets)} of ${formatCount(figures.liveMarkets)} markets`} />
          </TipLine>
          <TipLine>
            <TipFigure label="Volume" value={`${formatUsdFigure(figures.growthVolumeUsd)} of ${formatUsdFigure(figures.volumeUsd)}`} />
          </TipLine>
          <TipLine>
            <TipFigure label="Open interest" value={`${formatUsdFigure(figures.growthOiUsd)} of ${formatUsdFigure(figures.oiUsd)}`} />
          </TipLine>
        </>
      );
    }
    const flow = growth?.rows.find((candidate) => candidate.dex === row.dex)?.flow;
    return (
      <>
        <TipTitle>{row.dex}</TipTitle>
        {row.growth !== null && row.standard !== null && (
          <TipLine>
            <TipFigure label="Growth mode" value={`${formatCount(row.growth)} of ${formatCount(row.growth + row.standard)} markets`} />
          </TipLine>
        )}
        {flow && (
          <>
            <TipLine>
              <TipFigure label="Volume" value={`${formatUsdFigure(flow.growth.volumeUsd)} of ${formatUsdFigure(flow.growth.volumeUsd + flow.standard.volumeUsd)}`} />
            </TipLine>
            <TipLine>
              <TipFigure label="Open interest" value={`${formatUsdFigure(flow.growth.oiUsd)} of ${formatUsdFigure(flow.growth.oiUsd + flow.standard.oiUsd)}`} />
            </TipLine>
          </>
        )}
        {feeScaleText(row.feeScale) !== null && (
          <TipLine>
            <TipFigure label="Fee scale" value={feeScaleText(row.feeScale)} />
          </TipLine>
        )}
      </>
    );
  };

  return (
    <Panel
      id="hip3-dexs-growth"
      title="Growth mode"
      suffix="live markets"
      figures={
        figures && (
          <Figures>
            <Figure label="Growth mode" value={formatCount(figures.growthMarkets)} sub={`of ${formatCount(figures.liveMarkets)} live markets`} />
            <Figure label="Their 24h volume" size="sm" value={figures.volumeShare === null ? <NoData reason="The active DEXs have no volume" /> : pctText(figures.volumeShare)} sub={`${formatUsdFigure(figures.growthVolumeUsd)} of ${formatUsdFigure(figures.volumeUsd)}`} />
            <Figure label="Their open interest" size="sm" value={figures.oiShare === null ? <NoData reason="The active DEXs have no open interest" /> : pctText(figures.oiShare)} sub={`${formatUsdFigure(figures.growthOiUsd)} of ${formatUsdFigure(figures.oiUsd)}`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Volume: share in growth mode" },
            { label: "Growth mode: fees at least 90% lower" },
            ...(figures?.atOne != null ? [{ label: `Fee scale 1.0 on ${formatCount(figures.atOne)} of ${formatCount(figures.liveMarkets)} live markets` }] : []),
            ...(lowScale.length > 0 ? [{ label: `Lower scale: ${lowScale.map((row) => `${row.dex} ${feeScaleText(row.feeScale)}`).join(", ")}` }] : []),
          ]}
        />
      }
      capture={{ filename: "hip3-growth-mode", claim: figures && figures.volumeShare !== null ? `${formatCount(figures.growthMarkets)} of the ${formatCount(figures.liveMarkets)} live HIP-3 markets are in growth mode, which cuts fees at least 90%; they carry ${pctText(figures.volumeShare)} of the volume${figures.oiShare !== null ? ` and ${pctText(figures.oiShare)} of the open interest` : ""}.` : undefined }}
      emptyLabel="No DEX is active"
      skeletonSize={5}
      reserveHeight={220}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.dex}
          title="Growth mode"
          description="Growth-mode markets of each active DEX."
          card={(row) => (
            <PhoneCard
              head={row.total ? <b className="font-semibold">All active</b> : <span className="inline-flex items-center gap-2"><DexSwatch className={palette.of(row.dex).swatch} /><span className="mono">{row.dex}</span></span>}
              values={[<CardValue key="g" label="Growth" value={count(row.growth)} />, <CardValue key="s" label="Standard" value={count(row.standard)} />, <CardValue key="v" label="Volume" value={row.volumeShare === null ? <NoData reason="This DEX has no volume to share" /> : pctText(row.volumeShare)} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Growth mode by active DEX" columns={columns} rows={rows} rowId={(row) => row.dex} rowHeight={38} rowTip={tip} captureRows={6} emptyLabel="No DEX is active" />
        </div>
      )}
    </Panel>
  );
}
