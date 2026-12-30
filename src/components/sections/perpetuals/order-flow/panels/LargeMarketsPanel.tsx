"use client";

import { useMemo, useState } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { FillFloor, FillsBlockData, OrderFlowWindow, PerpsOrderFlow } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { floorWithTakers, largeTakers, MIN_TAKER_MARKETS, type LargeTakers } from "../charts-model";
import { fillClass, FLOORS, floorLabel, floorWords, held, largeMarketRows, WINDOWS, type LargeMarketRow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";
import type { LargeSelection } from "./LargePanel";

const pick = (answer: PerpsOrderFlow) => answer.fills;

/** What takers bought against what they sold on each market, on one scale. */
function TakersMirror({ facts }: { facts: LargeTakers }) {
  return (
    <FlowBars
      caption="What takers bought and sold in large trades, by market"
      words={{ name: "Market", left: "Sells", right: "Buys", end: "Net" }}
      rows={facts.rows}
      name={(row) => <MarketName id={row.id} href={marketHref(row.id)} />}
      rowHeight={32}
      tip={(flow) => {
        const row = facts.rows.find((candidate) => candidate.id === flow.id);
        if (!row) return null;
        return (
          <>
            <TipTitle>{marketText(row.id)}</TipTitle>
            <TipLine>
              <TipFigure label="Taker buys" value={formatUsdFigure(row.bought)} tone="up" />
              <TipFigure label="Taker sells" value={formatUsdFigure(row.sold)} tone="down" />
            </TipLine>
            <TipLine>
              <TipFigure label="Large trades" value={formatCount(row.trades)} />
              <TipFigure label="Traded" value={formatUsdFigure(row.volumeUsd)} />
            </TipLine>
          </>
        );
      }}
    />
  );
}

/**
 * The markets that large trades print on most, for the size class and window of the Large trades panel: how many
 * trades, how many dollars, and how much of it the taker bought and sold, drawn as a mirror over the table. Every figure
 * is of the trades held; the suffix says since when. A market whose trades have no known taker has empty taker cells.
 *
 * The mirror needs 5 markets: with fewer, All shows the table alone. In Charts the Large trades panel is not on screen,
 * so its two switches stand in this head, and until the visitor picks a size there the panel opens on the largest one
 * that has enough markets.
 */
export function LargeMarketsPanel({ read, selection, onSelect }: { read: OrderFlowRead; selection: LargeSelection; onSelect: (change: Partial<LargeSelection>) => void }) {
  const view = usePanelView();
  const chartsOnly = view === "charts";
  const [picked, setPicked] = useState(false);
  const block = read.data?.fills.data ?? null;
  const floor = chartsOnly && !picked && block ? floorWithTakers(block, selection.floor) : selection.floor;
  const isEmpty = useMemo(() => (data: FillsBlockData) => (fillClass(data, floor)?.topCoins.length ?? 0) === 0, [floor]);
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const entry = block ? fillClass(block, floor) : null;
  const when = block && read.data ? held(block, floor, read.data.updatedAt) : null;
  const takers = useMemo(() => (entry ? largeTakers(entry) : null), [entry]);
  const drawn = takers !== null && takers.rows.length >= MIN_TAKER_MARKETS ? takers : null;
  // A block read in part (the usual case: trades are held since a moment) is not "ok", so too few markets is said here.
  const tooFew = chartsOnly && block !== null && drawn === null;
  const mirrored = drawn !== null && view === "both";
  const unmarked = entry?.liquidationUnknown.count ?? 0;
  const rows = useMemo(() => (entry ? largeMarketRows(entry) : []), [entry]);
  const columns = useMemo<DataTableColumn<LargeMarketRow>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => row.volumeUsd));
    const bar: DataTableColumn<LargeMarketRow> = {
      id: "bar",
      header: "",
      width: "minmax(32px,1fr)",
      captureHide: true,
      // No taker known on a market: no bar, rather than a bar that reads as a side.
      cell: (row) =>
        row.takerBuyUsd === null || row.takerSellUsd === null ? null : (
          <BarCell
            segments={[
              { value: row.takerBuyUsd, tone: "native" },
              { value: row.takerSellUsd, tone: "muted" },
            ]}
            max={max}
          />
        ),
    };
    return [
      { id: "market", header: "Market", width: mirrored ? "minmax(88px,1fr)" : "minmax(88px,max-content)", sortValue: (row) => marketText(row.coin), cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
      // Under the mirror the bars would draw the same two amounts a second time.
      ...(mirrored ? [] : [bar]),
      { id: "trades", header: "Trades", width: "auto", numeric: true, sortValue: (row) => row.trades, cell: (row) => formatCount(row.trades) },
      { id: "traded", header: "Traded", width: "auto", numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "buys", header: "Taker buys", absent: "Taker side not known for these trades", width: "auto", numeric: true, sortValue: (row) => row.takerBuyUsd, cell: (row) => formatUsdFigure(row.takerBuyUsd) },
      { id: "sells", header: "Taker sells", absent: "Taker side not known for these trades", width: "auto", numeric: true, sortValue: (row) => row.takerSellUsd, cell: (row) => formatUsdFigure(row.takerSellUsd) },
      { id: "share", header: "Share", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.share, cell: (row) => formatShare(row.share, 1, { decimals: 0 }) },
    ];
  }, [rows, mirrored]);
  const lead = rows[0];

  return (
    <Panel
      id="perps-of-large-markets"
      title="Large trades by market"
      suffix={`${floorLabel(floor)} and over`}
      emptyLabel={tooFew ? `Under ${MIN_TAKER_MARKETS} markets at ${floorLabel(floor)} and over` : "No large trade held"}
      control={
        chartsOnly && (
          <>
            <PanelSegment label="Size" options={FLOORS.map((option) => ({ value: String(option.value), label: option.label }))} value={String(floor)} onChange={(value) => { setPicked(true); onSelect({ floor: Number(value) as FillFloor }); }} />
            <PanelSegment label="Window" options={WINDOWS} value={selection.window} onChange={(window: OrderFlowWindow) => onSelect({ window })} />
          </>
        )
      }
      controlWraps={chartsOnly}
      capture={{ filename: "order-flow-large-trades-by-market", claim: lead && when ? `Of the trades of ${floorWords(floor)} or more held ${when.label}, ${marketText(lead.coin)} printed the most: ${formatCount(lead.trades)} trades, ${formatUsdFigure(lead.volumeUsd)}.` : undefined }}
      figures={
        entry && (
          <Figures>
            <Figure label="Markets listed" value={formatCount(rows.length)} sub="with the most dollars" />
            <Figure size="sm" label="Top market" value={lead ? marketText(lead.coin) : ""} sub={lead ? formatUsdFigure(lead.volumeUsd) : undefined} word />
            <Figure size="sm" label="Of the class" value={lead ? formatShare(lead.share, 1, { decimals: 0 }) : ""} sub="in the top market" />
          </Figures>
        )
      }
      legend={
        <>
          {drawn && view !== "tables" && (
            <span data-capture-hide={mirrored || undefined} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Legend items={[{ label: "Taker buys", tone: "up" }, { label: "Taker sells", tone: "down" }]} />
            </span>
          )}
          {!chartsOnly && !mirrored && <Legend items={[{ label: "Taker buy", tone: "native" }, { label: "Taker sell", tone: "muted" }]} />}
          <Legend items={[{ label: when ? `Of the trades held, ${when.label}` : "Of the trades held" }]} />
          <Legend items={[{ label: unmarked > 0 ? `Known liquidations are in neither side; ${formatCount(unmarked)} trades do not say if they are one` : "Liquidations are in neither side" }]} />
          {drawn && drawn.leftOut > 0 && view !== "tables" && <Legend items={[{ label: `${formatCount(drawn.leftOut)} with no known taker not drawn` }]} />}
        </>
      }
      skeletonSize={8}
      reserveHeight={chartsOnly ? 340 : 420}
      {...state}
      status={tooFew && state.status !== "loading" && state.status !== "error" ? "empty" : state.status}
    >
      {block && (
        <div className="flex min-w-0 flex-col gap-4">
          {drawn && (
            <ChartPart>
              {/* The image of All keeps the table: the two do not fit in one. */}
              <div data-capture-hide={mirrored || undefined}>
                <TakersMirror facts={drawn} />
              </div>
            </ChartPart>
          )}
          <TablePart>
            <DataTable phoneColumns={["market", "traded", "share"]} caption="Large trades by market" columns={columns} rows={rows} rowId={(row) => row.coin} rowHeight={32} defaultSort={{ column: "traded", direction: "desc" }} captureRows={8} emptyLabel="No market" />
          </TablePart>
        </div>
      )}
    </Panel>
  );
}
