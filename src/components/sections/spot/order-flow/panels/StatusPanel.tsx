"use client";

import { memo, useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatDuration } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Block, SpotFlowErrorReason, SpotFlowPairStatuses, SpotFlowStatusRow, SpotFlowStatuses, SpotOrderFlow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { sizeText } from "../../shared/figures";
import { FILL_ROWS } from "../../shared/fill-rows";
import { pairText, volumeText } from "../../shared/labels";
import { ListFoot } from "../../shared/ListFoot";
import { blockNote } from "../../shared/reasons";
import { PairCell } from "../cells";
import { STATUS_ORDER, STATUS_WORDS, windowWords } from "../model";
import type { SpotFlowRead } from "../read";

const pick = (answer: SpotOrderFlow): Block<unknown> => answer.statuses;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

/** A status row, with its sizes when it is one pair's. */
type StatusLineRow = SpotFlowStatusRow & { sz?: number; executedSz?: number };

const byStatus = (rows: readonly StatusLineRow[]): StatusLineRow[] => [...rows].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));

/** What the orders of one status had executed: the source reports none for one that runs or waits. */
export function executedCell(row: SpotFlowStatusRow) {
  if (row.status === "running" || row.status === "waiting") return <span className="text-text-secondary">not reported</span>;
  if (row.executedUsd === null) return <NoData reason="The quote token has no price in dollars" />;
  return row.executedUsd === 0 ? <span className="text-text-secondary">none executed</span> : volumeText(row.executedUsd);
}

export function statusColumns(token: string | null): FitColumn<StatusLineRow>[] {
  const list: Array<FitColumn<StatusLineRow> | false> = [
    { id: "status", header: "Status", width: track(108, true), need: 108, fold: 0, cell: (row) => STATUS_WORDS[row.status] },
    { id: "orders", header: "Orders", width: track(52), need: 52, fold: 0, numeric: true, cell: (row) => formatCount(row.orders) },
    { id: "executed", header: "Executed", width: track(100), need: 100, fold: 0, numeric: true, cell: executedCell },
    token !== null && { id: "size", header: "Size, token", width: track(80), need: 80, fold: 3, numeric: true, cell: (row) => (row.sz === undefined ? null : sizeText(row.sz)) },
    token !== null && { id: "done", header: "Executed, token", width: track(104), need: 104, fold: 4, numeric: true, cell: (row) => (row.status === "running" || row.status === "waiting" ? <span className="text-text-secondary">not reported</span> : sizeText(row.executedSz ?? 0)) },
    { id: "length", header: "Avg length", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => formatDuration(row.avgMinutes * 60) },
    { id: "wallets", header: "Wallets", width: track(56), need: 56, fold: 1, numeric: true, cell: (row) => formatCount(row.wallets) },
  ];
  return list.filter((column): column is FitColumn<StatusLineRow> => column !== false);
}

const countOf = (pair: SpotFlowPairStatuses, status: StatusLineRow["status"]) => pair.rows.find((row) => row.status === status)?.orders ?? 0;

export function byPairColumns(): FitColumn<SpotFlowPairStatuses>[] {
  const count = (id: StatusLineRow["status"], header: string, need: number, fold: number): FitColumn<SpotFlowPairStatuses> => ({ id, header, width: track(need), need, fold, numeric: true, cell: (row) => formatCount(countOf(row, id)) });
  return [
    { id: "pair", header: "Pair", width: track(80, true), need: 80, fold: 0, cell: (row) => <PairCell pair={row.pair} /> },
    { id: "started", header: "Started", width: track(56), need: 56, fold: 0, numeric: true, cell: (row) => formatCount(row.orders) },
    count("running", "Running", 56, 4),
    count("finished", "Finished", 56, 2),
    count("stopped", "Stopped", 56, 3),
    count("error", "In error", 56, 5),
    { id: "executed", header: "Executed", width: track(72), need: 72, fold: 1, numeric: true, cell: (row) => (row.executedUsd === null ? <NoData reason="The quote token has no price in dollars" /> : volumeText(row.executedUsd)) },
  ];
}

/** The reasons of the orders in error, in the source's own words. */
export function errorText(reasons: readonly SpotFlowErrorReason[]): string | null {
  if (reasons.length === 0) return null;
  const orders = reasons.reduce((sum, entry) => sum + entry.orders, 0);
  const said = (entry: SpotFlowErrorReason) => (entry.reason === null ? "no reason given by the source" : `“${entry.reason}”`);
  if (reasons.length === 1) return `In error: ${formatCount(orders)} ${orders === 1 ? "order" : "orders"}, ${said(reasons[0])}`;
  return `In error: ${reasons.map((entry) => `${said(entry)} ${formatCount(entry.orders)}`).join(", ")}`;
}

/** The orders that ended in the window: finished, stopped or in error (those that report what they executed). */
const endedOrders = (rows: readonly SpotFlowStatusRow[]) => rows.filter((row) => row.status !== "running" && row.status !== "waiting").reduce((sum, row) => sum + row.orders, 0);

export function statusesClaim(data: SpotFlowStatuses, pair: SpotFlowPairStatuses | null = null): string {
  const orders = pair ? pair.orders : data.total.orders;
  const executed = pair ? pair.executedUsd : data.total.executedUsd;
  const started = `${formatCount(orders)} spot TWAP ${orders === 1 ? "order was" : "orders were"} started${pair ? ` on ${pairText(pair.pair)}` : ""} in ${windowWords(data.window)}`;
  return executed === null ? `${started}.` : `${started}; those that ended executed ${volumeText(executed)}.`;
}

/**
 * What became of the TWAP orders STARTED in the window (not the orders running now, which may be older): by status, all
 * pairs or one, then pair by pair. `rows`: how many pairs the list shows before it is asked for all, so the panel keeps
 * the height of its neighbour.
 */
export const StatusPanel = memo(function StatusPanel({ read, rows: shownPairs }: { read: SpotFlowRead; rows: number }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.statuses ?? null;
  const data = block?.data ?? null;
  const [coin, setCoin] = useState("");
  const [all, setAll] = useState(false);
  // A pair the answer no longer has shows every pair again.
  const chosen = data?.pairs.find((entry) => entry.pair.coin === coin) ?? null;
  const shownRows = useMemo(() => byStatus(chosen ? chosen.rows : (data?.total.rows ?? [])), [chosen, data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const token = chosen ? chosen.pair.base.name : null;
  const columns = useMemo(() => fitColumns(statusColumns(token), boxWidth), [token, boxWidth]);
  const pairColumns = useMemo(() => fitColumns(byPairColumns(), boxWidth), [boxWidth]);
  const pairs = data?.pairs ?? [];
  const listed = all ? pairs : pairs.slice(0, shownPairs);
  const note = block ? blockNote(block) : null;
  const span = data ? windowWords(data.window) : null;
  const orders = chosen ? chosen.orders : (data?.total.orders ?? 0);
  const wallets = chosen ? chosen.wallets : (data?.total.wallets ?? 0);
  const executed = chosen ? chosen.executedUsd : (data?.total.executedUsd ?? null);
  const ended = endedOrders(chosen ? chosen.rows : (data?.total.rows ?? []));
  const reasons = errorText(chosen ? chosen.errorReasons : (data?.total.errorReasons ?? []));
  const options = useMemo(() => [{ value: "", label: "All pairs" }, ...(data?.pairs.map((entry) => ({ value: entry.pair.coin, label: pairText(entry.pair) })) ?? [])], [data]);

  return (
    <Panel
      id="spot-flow-statuses"
      title="TWAP orders by status"
      suffix={phone ? undefined : `orders started in the last ${span ?? "24 h"}`}
      // In the narrowest half row the Capture button takes a second line, so the window is never cut.
      controlWraps
      capture={{ filename: "spot-order-flow-statuses", claim: data ? statusesClaim(data, chosen) : undefined }}
      figures={
        data &&
        data.total.orders > 0 && (
          // The pair is chosen beside its figures: in the head it pushes the window of the orders out of one line.
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <Figures>
              <Figure label={phone ? `Started in the last ${span ?? "24 h"}` : "Started"} value={formatCount(orders)} sub={`by ${formatCount(wallets)} ${wallets === 1 ? "wallet" : "wallets"}`} />
              <Figure
                label="Executed"
                size="sm"
                value={executed === null ? <NoData reason="The quote token has no price in dollars" /> : volumeText(executed)}
                sub={`by the ${formatCount(ended)} that ended`}
              />
            </Figures>
            {data.pairs.length > 1 && (
              <div data-capture-hide>
                <PanelSelect label="Pair" options={options} value={chosen ? coin : ""} onChange={setCoin} />
              </div>
            )}
          </div>
        )
      }
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Executed: as the source reports it for orders that ended" },
              ...(data.window.complete ? [] : [{ label: `The source cut its list: ${span} are covered, not 24 h` }]),
              ...(data.total.unpricedPairs > 0 && !chosen ? [{ label: `Executed leaves out ${formatCount(data.total.unpricedPairs)} pairs with no price` }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeletonSize={10}
      reserveHeight={420}
      {...state}
    >
      {data && data.total.orders === 0 ? (
        <p className="text-[13px] leading-5 text-text-secondary">{`No spot TWAP order was started in the last ${span}`}</p>
      ) : (
        data && (
          <div ref={boxRef} className="flex min-w-0 flex-1 flex-col gap-3">
            {phone ? (
              <ul className="-mx-4">
                {shownRows.map((row) => (
                  <PhoneCard
                    key={row.status}
                    head={<b className="font-semibold">{STATUS_WORDS[row.status]}</b>}
                    values={[
                      <CardValue key="o" label="Orders" value={formatCount(row.orders)} />,
                      <CardValue key="e" label="Executed" value={executedCell(row)} words />,
                      <CardValue key="l" label="Avg length" value={formatDuration(row.avgMinutes * 60)} />,
                    ]}
                  />
                ))}
              </ul>
            ) : (
              <DataTable caption={`The TWAP orders started in the last ${span} by status${chosen ? `, ${pairText(chosen.pair)}` : ""}`} columns={columns} rows={shownRows} rowId={(row) => row.status} rowHeight={30} captureRows={6} />
            )}
            {reasons && <p className="text-[12px] leading-4 text-text-secondary">{reasons}</p>}
            {pairs.length > 1 && (
              // Two tables do not fit a Capture image whole: the image is of the statuses.
              <div data-capture-hide className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
                <h3 className="mt-1 text-[13px] font-semibold leading-5">By pair</h3>
                {phone ? (
                  <PhoneCards
                    rows={pairs}
                    rowId={(row) => row.pair.coin}
                    title="TWAP orders started, by pair"
                    description={`Orders started in the last ${span}, by pair.`}
                    card={(row) => (
                      <PhoneCard
                        head={<PairCell pair={row.pair} />}
                        values={[
                          <CardValue key="s" label="Started" value={formatCount(row.orders)} />,
                          <CardValue key="r" label="Running" value={formatCount(countOf(row, "running"))} />,
                          <CardValue key="e" label="Executed" value={row.executedUsd === null ? <NoData reason="The quote token has no price in dollars" /> : volumeText(row.executedUsd)} />,
                        ]}
                      />
                    )}
                  />
                ) : (
                  <>
                    <div className={FILL_ROWS}>
                      <DataTable caption={`The TWAP orders started in the last ${span} by pair`} columns={pairColumns} rows={listed} rowId={(row) => row.pair.coin} rowHeight={30} />
                    </div>
                    {pairs.length > shownPairs && (
                      <ListFoot shown={listed.length} total={pairs.length} noun={["pair", "pairs"]} more={all ? 0 : pairs.length - listed.length} onMore={() => setAll(true)} />
                    )}
                    {all && pairs.length > shownPairs && (
                      <button type="button" data-capture-hide className="focus-ring self-start text-[12px] text-text-secondary underline underline-offset-2 hover:text-text-primary" onClick={() => setAll(false)}>
                        Show fewer
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )
      )}
    </Panel>
  );
});
