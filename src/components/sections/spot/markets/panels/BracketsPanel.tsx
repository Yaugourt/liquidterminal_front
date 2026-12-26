"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotBracketRow, SpotMarkets } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { bracketLabel } from "../model";
import type { SpotMarketsRead } from "../read";

const pick = (answer: SpotMarkets) => answer.brackets;
const EXPECTED = ["hyperliquid"] as const;

const share = (row: SpotBracketRow) => (row.share === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.share));

function columns(max: number): ReadonlyArray<FitColumn<SpotBracketRow>> {
  return [
    { id: "bracket", header: "A pair's volume", width: track(100, true), need: 100, fold: 0, cell: (row) => bracketLabel(row) },
    { id: "pairs", header: "Pairs", width: track(40), need: 40, fold: 0, numeric: true, cell: (row) => formatCount(row.pairs) },
    {
      id: "volume",
      header: "Volume",
      width: track(100, true),
      need: 100,
      fold: 0,
      numeric: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {/* No bar under a hundredth of the longest one: a pixel says nothing. */}
          <span className="min-w-0 flex-1">{max > 0 && row.volume24h >= max / 100 && <BarCell segments={[{ value: row.volume24h, tone: "hip3" }]} max={max} />}</span>
          <span className="mono w-[56px] shrink-0 text-right">{volumeText(row.volume24h)}</span>
        </span>
      ),
    },
    { id: "share", header: "Share", width: track(48), need: 48, fold: 1, numeric: true, cell: share },
  ];
}

/** The traded pairs by size of their volume of 24 hours: where the volume of the market sits. The totals are the ribbon's. */
export function BracketsPanel({ read }: { read: SpotMarketsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.brackets ?? null;
  const data = block?.data ?? null;
  const rows = data?.rows ?? [];
  const max = Math.max(0, ...rows.map((row) => row.volume24h));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(columns(max), boxWidth), [max, boxWidth]);
  const note = block ? blockNote(block) : null;
  const half = data?.halfPairs ?? null;
  const claim = half === null ? undefined : `${half === 1 ? "One spot pair makes" : `The ${formatCount(half)} largest spot pairs make`} at least half of the volume of 24 hours.`;

  return (
    <Panel
      id="spot-markets-brackets"
      title="Pairs by volume"
      suffix="24h"
      capture={{ filename: "spot-pairs-by-volume", claim }}
      figures={
        data && (
          <Figures>
            <Figure label="Half of the volume" value={half === null ? <NoData reason="There is no volume" /> : formatCount(half)} sub={half === 1 ? "largest pair makes it" : "largest pairs make it"} />
            <Figure label="Priced, no trade" size="sm" value={formatCount(data.pricedNoTrade)} sub="pairs with a price" />
          </Figures>
        )
      }
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            { label: "Each traded pair counts once; a pair with no trade is in no row" },
            ...(data && data.unpricedPairs > 0 ? [{ label: `Left out, quote without a price against USDC: ${formatCount(data.unpricedPairs)} ${data.unpricedPairs === 1 ? "pair" : "pairs"}` }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      skeletonSize={5}
      reserveHeight={220}
      emptyLabel="No pair traded"
      {...state}
    >
      <div ref={boxRef} className="min-w-0">
        <DataTable caption="The spot pairs by size of their 24 hour volume" columns={table} rows={rows} rowId={(row) => String(row.minUsd)} rowHeight={38} emptyLabel="No pair traded" />
      </div>
    </Panel>
  );
}
