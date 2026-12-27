"use client";

import { memo, useEffect, useMemo, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatDuration } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block, SpotFlowErroredOrder, SpotFlowOrders, SpotOrderFlow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressLink } from "../../shared/cells";
import { sizeText } from "../../shared/figures";
import { pairText, volumeText } from "../../shared/labels";
import { ListFoot } from "../../shared/ListFoot";
import { ListInstead } from "../../shared/ListInstead";
import { blockNote } from "../../shared/reasons";
import { sortBy } from "../../shared/sort";
import { AmountBar, OrderSide, PairCell, priceReasonText } from "../cells";
import { holdClock } from "../clock";
import { ERRORED_SORTS, filterOrders, minuteStamp, NO_ORDER_FILTERS, ofVolumeText, RUNNING_SORTS, secondStamp, SIDE_WORDS, windowWords, type LiveOrder, type OrderView } from "../model";
import { useLiveOrders, type SpotFlowRead } from "../read";
import type { OrderList } from "../useOrderList";
import { OrderTools } from "./OrderTools";

const pick = (answer: SpotOrderFlow): Block<unknown> => answer.orders;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
/** Rows added at a time: on a desktop, on a phone. */
const PAGE = 15;
const PHONE_PAGE = 10;

const NO_ERRORED: SpotFlowErroredOrder[] = [];

const orderedCell = (row: { orderedUsd: number | null }) => (row.orderedUsd === null ? <NoData reason="The pair has no price in dollars" /> : volumeText(row.orderedUsd));
const sizeCell = (row: { sz: number; pair: { base: { name: string } } }) => `${sizeText(row.sz)} ${row.pair.base.name}`;
const walletCell = (row: { wallet: string }) => <AddressLink address={row.wallet} />;

/** The columns of the running orders; the widest give way first. A Capture image is too narrow for the wallet. */
export function runningColumns(max: number): FitColumn<LiveOrder>[] {
  return [
    { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "side", header: "Side", width: track(36), need: 36, fold: 0, cell: (row) => <OrderSide side={row.side} /> },
    { id: "left", header: "Left, est.", width: "minmax(128px,1.6fr)", need: 128, fold: 0, numeric: true, cell: (row) => (row.leftUsd === null ? <NoData reason={priceReasonText(row.priceReason)} /> : <AmountBar value={row.leftUsd} max={max} side={row.side} />) },
    { id: "size", header: "Size", width: track(104), need: 104, fold: 3, numeric: true, cell: sizeCell },
    { id: "ordered", header: "Ordered", width: track(68), need: 68, fold: 1, numeric: true, cell: orderedCell },
    { id: "started", header: "Started, UTC", width: track(112), need: 112, fold: 4, numeric: true, cell: (row) => secondStamp(row.startedAt) },
    { id: "ends", header: "Ends, UTC", width: track(88), need: 88, fold: 2, numeric: true, cell: (row) => minuteStamp(row.endsAt) },
    { id: "wallet", header: "Wallet", width: track(96), need: 96, fold: 5, captureHide: true, cell: walletCell },
  ];
}

/** The columns of the orders that ended in error. */
export function erroredColumns(): FitColumn<SpotFlowErroredOrder>[] {
  return [
    { id: "pair", header: "Pair", width: track(88, true), need: 88, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "side", header: "Side", width: track(36), need: 36, fold: 0, cell: (row) => <OrderSide side={row.side} /> },
    { id: "reason", header: "Reason, from the source", width: "minmax(176px,1.6fr)", need: 176, fold: 0, cell: (row) => (row.reason === null ? <NoData reason="The source gives no reason" /> : <span className="truncate" title={row.reason}>{row.reason}</span>) },
    { id: "executed", header: "Executed", width: track(68), need: 68, fold: 0, numeric: true, cell: (row) => (row.executedUsd === null ? <NoData reason="The quote token has no price in dollars" /> : row.executedUsd === 0 ? <span className="text-text-secondary">none</span> : volumeText(row.executedUsd)) },
    { id: "size", header: "Size", width: track(104), need: 104, fold: 3, numeric: true, cell: sizeCell },
    { id: "ordered", header: "Ordered", width: track(68), need: 68, fold: 2, numeric: true, cell: orderedCell },
    { id: "started", header: "Started, UTC", width: track(112), need: 112, fold: 1, numeric: true, cell: (row) => secondStamp(row.startedAt) },
    { id: "wallet", header: "Wallet", width: track(96), need: 96, fold: 4, captureHide: true, cell: walletCell },
  ];
}

const orderTip = (row: LiveOrder) => (
  <>
    <TipTitle>
      {pairText(row.pair)}, {SIDE_WORDS[row.side].toLowerCase()}
    </TipTitle>
    <TipLine>
      <TipFigure label="Size" value={sizeCell(row)} />
      <TipFigure label="Left, est." value={`${sizeText(row.leftSz)} ${row.pair.base.name}`} />
    </TipLine>
    <TipLine>
      <TipFigure label="Started" value={`${secondStamp(row.startedAt)} UTC`} />
      <TipFigure label="Ends" value={`${minuteStamp(row.endsAt)} UTC`} />
    </TipLine>
    <TipLine>
      <TipFigure label="Of 24h volume" value={row.ofVolume === null ? "not known" : ofVolumeText(row.ofVolume)} />
      <TipFigure label="Length" value={formatDuration(row.minutes * 60)} />
    </TipLine>
    <TipLine>
      <span className="mono">{row.wallet}</span>
    </TipLine>
  </>
);

const erroredTip = (row: SpotFlowErroredOrder) => (
  <>
    <TipTitle>
      {pairText(row.pair)}, {SIDE_WORDS[row.side].toLowerCase()}
    </TipTitle>
    <TipLine>
      <TipFigure label="Size" value={sizeCell(row)} />
      <TipFigure label="Started" value={`${secondStamp(row.startedAt)} UTC`} />
    </TipLine>
    <TipLine>{row.reason ?? "The source gives no reason"}</TipLine>
    <TipLine>
      <span className="mono">{row.wallet}</span>
    </TipLine>
  </>
);

/**
 * The list is held still while the pointer is over it or the keyboard is in it: no order leaves and no figure runs down
 * under them.
 */
function Steady({ children, at }: { children: ReactNode; at: number | null }) {
  useEffect(() => () => holdClock(false), []);
  const enter = (event: PointerEvent) => event.pointerType === "mouse" && holdClock(true);
  const leave = () => holdClock(false);
  const blur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) holdClock(false);
  };
  return (
    <div data-estimate-at={at ?? undefined} onPointerEnter={enter} onPointerLeave={leave} onFocus={() => holdClock(true)} onBlur={blur} className="min-w-0">
      {children}
    </div>
  );
}

/** The orders that lead the figures of the running list: the largest, the longest and the last to end. */
function leaders(rows: readonly LiveOrder[]) {
  const top = (value: (row: LiveOrder) => number) => rows.reduce<LiveOrder | null>((best, row) => (best === null || value(row) > value(best) ? row : best), null);
  return { largest: top((row) => row.orderedUsd ?? -1), longest: top((row) => row.minutes), last: top((row) => row.endsAt) };
}

/**
 * Every running spot TWAP order, searched, filtered, sorted and shown a few rows more at a time, all from the one answer,
 * with what is left of each run down by the page; and the orders of the window that ended in error.
 */
export const OrdersPanel = memo(function OrdersPanel({ read, list }: { read: SpotFlowRead; list: OrderList }) {
  const phone = useIsPhone();
  const page = phone ? PHONE_PAGE : PAGE;
  const { view, filters, pages } = list;
  const block = read.data?.orders ?? null;
  const data: SpotFlowOrders | null = block?.data ?? null;
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const { at, rows } = useLiveOrders(read);
  const running = useMemo(() => rows ?? [], [rows]);
  const errored = data?.errored ?? null;
  const erroredRows = errored?.rows ?? NO_ERRORED;

  const listedRunning = useMemo(() => sortBy(filterOrders(running, filters), RUNNING_SORTS[list.running.by].value, list.running.dir), [running, filters, list.running]);
  const listedErrored = useMemo(() => sortBy(filterOrders(erroredRows, filters), ERRORED_SORTS[list.errored.by].value, list.errored.dir), [erroredRows, filters, list.errored]);
  const listed = view === "running" ? listedRunning.length : listedErrored.length;
  const all = view === "running" ? running.length : erroredRows.length;
  const shownRunning = listedRunning.slice(0, pages * page);
  const shownErrored = listedErrored.slice(0, pages * page);
  const shown = view === "running" ? shownRunning.length : shownErrored.length;

  // One scale for every bar of the list, whatever is filtered or shown.
  const max = useMemo(() => Math.max(0, ...running.map((row) => row.leftUsd ?? 0)), [running]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const runningTable = useMemo(() => fitColumns(runningColumns(max), boxWidth), [max, boxWidth]);
  const erroredTable = useMemo(() => fitColumns(erroredColumns(), boxWidth), [boxWidth]);
  const note = block ? blockNote(block) : null;
  const facts = leaders(running);
  // The orders in error are those of the window of the statuses: said wherever they are counted, or not at all when it is not read.
  const statuses = read.data?.statuses.data ?? null;
  const started = statuses ? ` started in the last ${windowWords(statuses.window)}` : "";

  const options: Array<{ value: OrderView; label: string }> = [
    { value: "running", label: data ? `Running ${formatCount(running.length)}` : "Running" },
    { value: "errored", label: errored ? `In error ${formatCount(errored.total)}` : "In error" },
  ];
  const claim =
    view === "running"
      ? facts.largest && facts.largest.orderedUsd !== null
        ? `The largest running spot TWAP order was ${volumeText(facts.largest.orderedUsd)} on ${pairText(facts.largest.pair)}.`
        : undefined
      : errored
        ? `${formatCount(errored.total)} spot TWAP ${errored.total === 1 ? "order" : "orders"}${started} ended in error.`
        : undefined;
  const clear = { label: "Clear the search and filters", onClick: () => list.setFilters(NO_ORDER_FILTERS) };
  const rowKey = (row: { twapId: number }) => String(row.twapId);

  return (
    <Panel
      id="spot-flow-orders"
      title={view === "running" ? "Running TWAP orders" : "TWAP orders in error"}
      suffix={view === "errored" && !phone && started !== "" ? started.trim() : undefined}
      control={<PanelSegment<OrderView> label="List" options={options} value={view} onChange={list.setView} />}
      controlWraps
      capture={shown > 0 ? { filename: view === "running" ? "spot-twap-running" : "spot-twap-errors", claim } : false}
      figures={
        view === "running" &&
        facts.largest &&
        facts.longest &&
        facts.last && (
          <Figures>
            <Figure label="Largest order" value={facts.largest.orderedUsd === null ? <NoData reason="No order is priced" /> : volumeText(facts.largest.orderedUsd)} sub={pairText(facts.largest.pair)} />
            <Figure label="Longest order" size="sm" value={formatDuration(facts.longest.minutes * 60)} sub={pairText(facts.longest.pair)} />
            <Figure label="Latest end" size="sm" value={minuteStamp(facts.last.endsAt)} sub="UTC" />
          </Figures>
        )
      }
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              ...(view === "running"
                ? [{ label: "Left is estimated from the time elapsed: a running order reports no executed amount" }, ...(data.complete ? [] : [{ label: "The source cut its list: older orders are missing" }])]
                : errored
                  ? [
                      ...(phone && started !== "" ? [{ label: `Orders${started}` }] : []),
                      { label: "Executed: what the order had executed when it ended" },
                      ...(erroredRows.length < errored.total ? [{ label: `The newest ${formatCount(errored.perPair)} of each pair are listed` }] : []),
                    ]
                  : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeletonSize={10}
      reserveHeight={620}
      {...state}
    >
      {data &&
        (view === "errored" && errored === null ? (
          <p className="py-6 text-center text-[13px] leading-5 text-text-secondary">The orders in error are not read yet</p>
        ) : (
          <>
            {all > 0 && <OrderTools rows={view === "running" ? running : erroredRows} list={list} phone={phone} />}
            {all === 0 ? (
              <p className="py-6 text-center text-[13px] leading-5 text-text-secondary">{view === "running" ? "No spot TWAP order is running" : `No spot TWAP order${started} ended in error`}</p>
            ) : listed === 0 ? (
              <ListInstead text="No order matches." action={clear} />
            ) : (
              <Steady at={at}>
                {phone ? (
                  <ul data-order-cards className="-mx-4">
                    {view === "running"
                      ? shownRunning.map((row) => (
                          <PhoneCard
                            key={row.twapId}
                            head={
                              <>
                                <PairCell pair={row.pair} />
                                <OrderSide side={row.side} />
                                <span className="ml-auto text-[12px]">{walletCell(row)}</span>
                              </>
                            }
                            values={[
                              <CardValue key="l" label="Left, est." value={row.leftUsd === null ? <NoData reason={priceReasonText(row.priceReason)} /> : volumeText(row.leftUsd)} />,
                              <CardValue key="o" label="Ordered" value={orderedCell(row)} />,
                              <CardValue key="e" label="Ends, UTC" value={minuteStamp(row.endsAt)} words />,
                            ]}
                          />
                        ))
                      : shownErrored.map((row) => (
                          <PhoneCard
                            key={row.twapId}
                            head={
                              <span className="flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                <PairCell pair={row.pair} />
                                <OrderSide side={row.side} />
                                <span className="ml-auto text-[12px]">{walletCell(row)}</span>
                                <span className="basis-full text-[12px] leading-4 text-text-secondary">{row.reason ?? "The source gives no reason"}</span>
                              </span>
                            }
                            values={[
                              <CardValue key="x" label="Executed" value={row.executedUsd === null ? <NoData reason="The quote token has no price in dollars" /> : volumeText(row.executedUsd)} />,
                              <CardValue key="o" label="Ordered" value={orderedCell(row)} />,
                              <CardValue key="s" label="Started, UTC" value={secondStamp(row.startedAt)} words />,
                            ]}
                          />
                        ))}
                  </ul>
                ) : view === "running" ? (
                  <div ref={boxRef} className="min-w-0">
                    <DataTable caption="The running spot TWAP orders, what is left of each estimated" columns={runningTable} rows={shownRunning} rowId={rowKey} rowHeight={32} rowTip={orderTip} captureRows={10} emptyLabel="No order matches" />
                  </div>
                ) : (
                  <div ref={boxRef} className="min-w-0">
                    <DataTable caption={`The spot TWAP orders${started} that ended in error`} columns={erroredTable} rows={shownErrored} rowId={rowKey} rowHeight={32} rowTip={erroredTip} captureRows={10} emptyLabel="No order matches" />
                  </div>
                )}
              </Steady>
            )}
            {all > 0 && <ListFoot shown={shown} total={listed} noun={["order", "orders"]} more={Math.min(page, listed - shown)} onMore={list.showMore} onAll={phone ? undefined : list.showAll} />}
          </>
        ))}
    </Panel>
  );
});
