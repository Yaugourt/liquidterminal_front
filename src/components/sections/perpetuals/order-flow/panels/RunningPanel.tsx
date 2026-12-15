"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatDuration, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsOrderFlow, RunningBlockData } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { Wallet } from "../../shared/Wallet";
import { ExecutedTag, SideCell } from "../cells";
import { EXECUTED_TAG, EXECUTED_WORDS, runningFigures, runningRows, SIDE_WORDS, timeCell, type RunningRow } from "../model";
import { useOrderFlowPanel, type OrderFlowRead } from "../useOrderFlowPanel";

const pick = (answer: PerpsOrderFlow) => answer.running;
const isEmpty = (data: RunningBlockData) => data.perp.orders === 0 && data.orders.length === 0;

type SideFilter = "all" | "B" | "A";
const SIDES = [
  { value: "all", label: "All" },
  { value: "B", label: "Buys" },
  { value: "A", label: "Sells" },
] as const;

/** Rows shown before "Show all": the back lists 50 at most. */
const PAGE = 20;

/**
 * The running TWAP orders with the most left to execute (50 at most): what was ordered, what is executed and what is
 * left, how long the order lasts and when it ends, and the wallet. Until the back counts an order from its live book,
 * the executed and left amounts are estimates (the size at the market's mid, times the share of the time elapsed):
 * the row says so with a tag, and a figure that is counted says nothing. A spot order has no mid, so no dollar figure.
 */
export function RunningPanel({ read }: { read: OrderFlowRead }) {
  const state = useOrderFlowPanel(read, pick, { isEmpty });
  const block = read.data?.running.data ?? null;
  const nowMs = read.data?.updatedAt ?? 0;
  const [side, setSide] = useState<SideFilter>("all");
  const [query, setQuery] = useState("");
  const facts = useMemo(() => (block ? runningFigures(block) : null), [block]);
  // A perpetuals list: the spot orders are counted apart in the legend, never listed among the markets.
  const all = useMemo(() => (block ? runningRows(block, nowMs).filter((row) => row.isPerp) : []), [block, nowMs]);
  // When every row's amounts are of one kind (all estimates, say), the headings say it once instead of every cell;
  // otherwise one tag per row, after Left, speaks for both amounts of the row (they are known the same way).
  const sharedKind = all.length > 0 && all.every((row) => row.kind === all[0].kind) ? all[0].kind : null;
  const headTag = sharedKind !== null && EXECUTED_TAG[sharedKind] !== null ? `, ${EXECUTED_TAG[sharedKind]}` : "";
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return all.filter((row) => (side === "all" || row.side === side) && (needle === "" || marketText(row.market).toLowerCase().includes(needle)));
  }, [all, side, query]);
  const columns = useMemo<DataTableColumn<RunningRow>[]>(() => {
    const max = Math.max(1, ...all.map((row) => row.orderedUsd ?? 0));
    return [
      {
        id: "market",
        header: "Market",
        width: "minmax(88px,max-content)",
        sortValue: (row) => marketText(row.market),
        cell: (row) => <MarketName id={row.market} href={marketHref(row.market)} />,
      },
      { id: "side", header: "Side", width: "auto", sortValue: (row) => row.side, cell: (row) => <SideCell side={row.side} /> },
      { id: "ordered", header: "Ordered", width: "auto", numeric: true, sortValue: (row) => row.orderedUsd, cell: (row) => formatUsdFigure(row.orderedUsd) },
      {
        id: "bar",
        header: "",
        width: "minmax(32px,1fr)",
        captureHide: true,
        cell: (row) =>
          row.orderedUsd === null ? null : (
            <BarCell
              segments={[
                { value: row.executedUsd ?? 0, tone: "native" },
                { value: row.leftUsd ?? 0, tone: "muted" },
              ]}
              max={max}
            />
          ),
      },
      {
        id: "executed",
        header: `Executed${headTag}`,
        width: "auto",
        numeric: true,
        sortValue: (row) => row.executedUsd,
        cell: (row) => formatUsdFigure(row.executedUsd),
      },
      {
        id: "left",
        header: `Left${headTag}`,
        width: "auto",
        numeric: true,
        sortValue: (row) => row.leftUsd,
        cell: (row) =>
          row.leftUsd === null ? null : (
            <>
              {formatUsdFigure(row.leftUsd)}
              {sharedKind === null && <ExecutedTag kind={row.kind} />}
            </>
          ),
      },
      { id: "length", header: "Length", width: "auto", numeric: true, sortValue: (row) => row.lengthMs, cell: (row) => formatDuration(row.lengthMs / 1000) },
      { id: "ends", header: "Ends in", width: "auto", numeric: true, sortValue: (row) => row.endsInMs, firstDirection: "asc", cell: (row) => formatDuration(row.endsInMs / 1000) },
      { id: "wallet", header: "Wallet", width: "max-content", captureHide: true, cell: (row) => <Wallet address={row.user} /> },
    ];
  }, [all, headTag, sharedKind]);
  const lead = all.find((row) => row.leftUsd !== null);

  return (
    <Panel
      id="perps-of-running"
      title="Running TWAPs"
      suffix="perpetuals"
      emptyLabel="No TWAP order is running"
      control={
        <span className="inline-flex flex-wrap items-center gap-2">
          <PanelSearch value={query} onChange={setQuery} placeholder="Search market" />
          <PanelSegment label="Side" options={SIDES} value={side} onChange={setSide} />
        </span>
      }
      controlWraps
      capture={{
        filename: "order-flow-running",
        claim: facts ? `${formatCount(facts.orders)} perpetual TWAP orders are running with ${formatUsdFigure(facts.leftUsd)} left to execute${facts.estimated ? " (an estimate)" : ""}${lead ? `; the largest is ${formatUsdFigure(lead.leftUsd)} on ${marketText(lead.market)}` : ""}.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Orders" value={formatCount(facts.orders)} sub={`${formatCount(facts.buys)} buys, ${formatCount(facts.sells)} sells`} />
            <Figure size="sm" label={facts.estimated ? "Left to execute, est." : "Left to execute"} value={formatUsdFigure(facts.leftUsd)} sub="at the mid prices" />
            <Figure size="sm" label="To buy" value={formatUsdFigure(facts.buyLeftUsd)} sub={`${formatCount(facts.buys)} orders`} />
            <Figure size="sm" label="To sell" value={formatUsdFigure(facts.sellLeftUsd)} sub={`${formatCount(facts.sells)} orders`} />
            <Figure size="sm" label="Net to buy" value={formatUsdFigure(facts.netLeftUsd, { signed: true })} sub="to buy minus to sell" />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Executed", tone: "native" }, { label: "Left", tone: "muted" }]} />
            <Legend items={[{ label: `Largest ${formatCount(all.length)} perpetual orders by what is left` }]} />
            {facts.estimated && <Legend items={[{ label: "est.: size at the mid times the share of the time elapsed" }]} />}
            {facts.spotOrders > 0 && <Legend items={[{ label: `${formatCount(facts.spotOrders)} spot orders not counted, no mid price` }]} />}
            {!facts.complete && <Legend items={[{ label: "Older orders not read" }]} />}
          </>
        )
      }
      skeletonSize={10}
      reserveHeight={620}
      {...state}
    >
      {block && (
        <DataTable phoneColumns={["market", "left", "ends"]}
          caption="The running TWAP orders with the most left to execute"
          columns={columns}
          rows={rows}
          rowId={(row) => String(row.id)}
          rowHeight={32}
          defaultSort={{ column: "left", direction: "desc" }}
          pageSize={PAGE}
          captureRows={8}
          emptyLabel="No order"
          rowTip={(row) => (
            <>
              <TipTitle>
                {marketText(row.market)}, {SIDE_WORDS[row.side].toLowerCase()}
              </TipTitle>
              <TipLine>
                <TipFigure label="Order" value={String(row.id)} />
                <TipFigure label="Done" value={formatPct(row.pctDone, { decimals: 0 })} />
                <TipFigure label="Size" value={formatMarketPrice(row.sz)} />
                {row.midPx !== null && <TipFigure label="Mid" value={formatMarketPrice(row.midPx)} />}
              </TipLine>
              <TipLine>
                <TipFigure label="Started" value={`${timeCell(row.startedMs)} UTC`} />
                <TipFigure label="Ends" value={`${formatUtcDay(row.endsMs)} ${formatUtcClock(row.endsMs)} UTC`} />
              </TipLine>
              <span className="block text-text-secondary">{EXECUTED_WORDS[row.kind]}</span>
            </>
          )}
        />
      )}
    </Panel>
  );
}
