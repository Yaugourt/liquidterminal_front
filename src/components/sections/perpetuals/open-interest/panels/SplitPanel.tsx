"use client";

import { useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import type { BarTone } from "@/components/socle/tones";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, OiSplit, OiSplitRow, OiWindow, PerpsOi } from "@/services/perps";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import { marketHref } from "../../shared/labels";
import { SPLIT_WINDOWS, splitScale } from "../model";
import { useOiHistoryBlockPanel, type OiRead } from "../useOiPanel";

/** The page draws this panel only for an answer that has the block. */
const pick = (answer: PerpsOi) => answer.split as Block<OiSplit>;
const PHONE_ROWS = 6;

const money = (value: number) => formatUsdFigure(value, { signed: true });

/** One part of a change as a bar from the shared zero: a fall to the left of it, a rise to the right. */
function PartBar({ value, max, tone }: { value: number; max: number; tone: BarTone }) {
  return (
    <span className="grid w-full grid-cols-2">
      <BarCell segments={[{ value: -value, tone }]} max={max} className="h-2 justify-end" />
      <BarCell segments={[{ value, tone }]} max={max} className="h-2 border-l border-border-strong" />
    </span>
  );
}

function columns(max: number): DataTableColumn<OiSplitRow>[] {
  return [
    { id: "market", header: "Market", width: "minmax(72px,auto)", cell: (row) => <MarketName id={row.id} href={marketHref(row.id)} /> },
    {
      id: "bar",
      header: "",
      width: "minmax(48px,1fr)",
      // Positions over price, as the legend names them.
      cell: (row) => (
        <span className="flex w-full flex-col gap-0.5">
          <PartBar value={row.positionsUsd} max={max} tone="native" />
          <PartBar value={row.priceUsd} max={max} tone="muted" />
        </span>
      ),
    },
    { id: "positions", header: "Positions", width: "minmax(56px,auto)", numeric: true, cell: (row) => money(row.positionsUsd) },
    { id: "price", header: "Price", width: "minmax(56px,auto)", numeric: true, cell: (row) => money(row.priceUsd) },
    { id: "delta", header: "Change · $", width: "minmax(56px,auto)", numeric: true, cell: (row) => money(row.deltaUsd) },
  ];
}

/**
 * Is open interest moving through positions or through the price? For each of the largest changes in dollars over the
 * window, two bars: the units opened or closed at the price now, and the units of the start repriced. The two add up to
 * the change. A market without units and a price at both ends is left out and counted.
 */
export function SplitPanel({ read }: { read: OiRead }) {
  const state = useOiHistoryBlockPanel(read, pick);
  const [span, setSpan] = useState<OiWindow>("24h");
  const phone = useIsPhone();
  const block = read.data?.split?.data ?? null;
  const current = block?.[span] ?? null;
  const shown = current && current.compared > 0 ? current : null;
  const words = SPLIT_WINDOWS.find((window) => window.value === span)?.words ?? span;

  return (
    <Panel
      id="perps-oi-split"
      title="Positions or price"
      suffix={span}
      control={<PanelSegment label="Window" options={SPLIT_WINDOWS} value={span} onChange={setSpan} />}
      capture={{
        filename: "open-interest-positions-or-price",
        claim: shown ? `Over ${words}, the open interest of ${formatCount(shown.compared)} markets moved ${money(shown.positionsUsd)} from positions and ${money(shown.priceUsd)} from price.` : undefined,
      }}
      figures={
        shown && (
          <Figures>
            <Figure label="From positions" value={money(shown.positionsUsd)} sub={`${formatCount(shown.compared)} markets compared`} />
            <Figure label="From price" value={money(shown.priceUsd)} sub="same markets" />
            <Figure size="sm" label="Change" value={money(shown.positionsUsd + shown.priceUsd)} sub="the two added" />
          </Figures>
        )
      }
      legend={
        shown && (
          <Legend
            items={[
              { label: "Upper bar, positions: units opened or closed, at the price now", tone: "native" },
              { label: "Lower bar, price: units open at the start, repriced", tone: "muted" },
              { label: "Largest changes in dollars first" },
              ...(shown.leftOut > 0 ? [{ label: `${formatCount(shown.leftOut)} markets without units and a price at both ends, left out` }] : []),
            ]}
          />
        )
      }
      skeletonSize={10}
      reserveHeight={380}
      {...state}
      // The block is there and this window has no sample, or no market to compare.
      {...(block && !shown ? { status: "empty" as const, emptyLabel: current ? "No market to compare" : "Building the history" } : {})}
    >
      {shown && <DataTable caption={`Change of open interest over ${words}, from positions and from price`} columns={columns(splitScale(shown.rows))} rows={shown.rows} rowId={(row) => row.id} rowHeight={32} pageSize={phone ? PHONE_ROWS : undefined} phoneColumns={["market", "bar", "positions", "price"]} />}
    </Panel>
  );
}
