"use client";

import { useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotMover, SpotOverview } from "@/services/spot";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changeText } from "../../../hip3/shared/labels";
import { spotDoor } from "../../shared/doors";
import { pairText, priceText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import type { SpotRead } from "../read";
import { PairLinks } from "../../shared/TokenLink";

const pick = (answer: SpotOverview) => answer.movers;
const EXPECTED = ["hyperliquid"] as const;

const changeClass = (value: number) => (value > 0 ? "text-up" : value < 0 ? "text-down" : "");

/** A change: its bar on the scale of the largest move of both lists, then the figure. A change of 0 draws no bar. */
function ChangeCell({ row, max }: { row: SpotMover; max: number }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <span className="min-w-0 flex-1">{row.change24h !== 0 && max > 0 && <BarCell segments={[{ value: Math.abs(row.change24h), tone: row.change24h > 0 ? "up" : "down" }]} max={max} />}</span>
      <span className={`mono w-[64px] shrink-0 text-right ${changeClass(row.change24h)}`}>{changeText(row.change24h)}</span>
    </span>
  );
}

const moverTip = (row: SpotMover) => (
  <>
    <TipTitle>{row.name}</TipTitle>
    <TipLine>
      <TipFigure label="Price" value={priceText(row.price)} />
      <TipFigure label="24h" value={changeText(row.change24h)} />
      <TipFigure label="Volume" value={formatUsdFigure(row.volume24h)} />
    </TipLine>
  </>
);

/**
 * The largest rises and falls in 24 hours among the pairs that traded at least the chosen volume (both floors are in the
 * answer, so the switch reads nothing). The pairs that did not move are counted apart.
 */
export function MoversPanel({ read }: { read: SpotRead }) {
  const phone = useIsPhone();
  const [chosen, setChosen] = useState<string | null>(null);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.floors.length === 0 });
  const block = read.data?.movers ?? null;
  const floors = block?.data?.floors ?? [];
  const floor = floors.find((entry) => String(entry.minVolumeUsd) === chosen) ?? floors[0];
  const gainers = floor?.gainers ?? [];
  const losers = floor?.losers ?? [];
  const max = Math.max(0, ...[...gainers, ...losers].map((row) => Math.abs(row.change24h)));
  const note = block ? blockNote(block) : null;
  const least = floor ? formatUsdFigure(floor.minVolumeUsd) : "";

  const columns = (head: string): DataTableColumn<SpotMover>[] => [
    { id: "pair", header: head, width: "minmax(76px,auto)", cell: (row) => <PairLinks pair={row} className="truncate" /> },
    { id: "change", header: "Change", width: "minmax(104px,1fr)", numeric: true, cell: (row) => <ChangeCell row={row} max={max} /> },
    { id: "volume", header: "Volume", width: "64px", numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
  ];
  const list = (head: string, rows: SpotMover[], empty: string) => (
    <DataTable caption={`${head} over 24 hours among the pairs with at least ${least} of volume`} columns={columns(head)} rows={rows} rowId={(row) => row.coin} rowHeight={32} rowTip={moverTip} emptyLabel={empty} />
  );
  const first = gainers[0];
  const claim = first ? `Among spot pairs with over ${least} of volume, ${pairText(first)} rose most: ${changeText(first.change24h)} in 24 hours.` : undefined;

  return (
    <Panel
      id="spot-movers"
      title="Movers"
      suffix="24h"
      control={
        floors.length > 1 ? (
          <PanelSegment label="Least volume" options={floors.map((entry) => ({ value: String(entry.minVolumeUsd), label: formatUsdFigure(entry.minVolumeUsd) }))} value={String(floor?.minVolumeUsd)} onChange={setChosen} />
        ) : undefined
      }
      capture={{ filename: "spot-movers", claim }}
      figures={
        floor && (
          <Figures>
            <Figure label="Pairs counted" value={formatCount(floor.counted)} sub={`at least ${least} in 24h`} />
            <Figure label="Up / down / at 0%" value={`${formatCount(floor.up)} / ${formatCount(floor.down)} / ${formatCount(floor.flat)}`} sub="of those pairs" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Against the price 24h before" }, ...(note ? [{ label: note }] : [])]} className="!whitespace-normal" />}
      door={spotDoor("Markets")}
      skeletonSize={10}
      reserveHeight={420}
      emptyLabel="No pair to rank"
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={[...gainers, ...losers]}
          rowId={(row) => row.coin}
          title="Movers"
          description="The largest rises and falls over 24 hours."
          card={(row) => (
            <PhoneCard
              head={<PairLinks pair={row} className="min-w-0 truncate" />}
              values={[
                <CardValue key="c" label="Change" value={<span className={changeClass(row.change24h)}>{changeText(row.change24h)}</span>} />,
                <CardValue key="p" label="Price" value={priceText(row.price)} />,
                <CardValue key="v" label="Volume" value={formatUsdFigure(row.volume24h)} />,
              ]}
            />
          )}
        />
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          {list("Gainers", gainers, "No pair rose")}
          {list("Losers", losers, "No pair fell")}
        </div>
      )}
    </Panel>
  );
}
