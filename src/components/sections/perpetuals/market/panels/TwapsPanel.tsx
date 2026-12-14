"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatDuration, formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketTwapsData, PerpsMarket } from "@/services/perps";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { CardValue, PhoneCard, PhoneCards } from "../../shared/checkup/PhoneCards";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { settleBlock } from "../../shared/useBlocksPanel";
import { useMinWidth } from "../../shared/useMinWidth";
import { Wallet } from "../../shared/Wallet";
import { ExecutedTag, SideCell } from "../../order-flow/cells";
import { EXECUTED_WORDS, SIDE_WORDS, timeCell, type RunningRow } from "../../order-flow/model";
import { doorToTab, marketText } from "../../shared/labels";
import { twapFacts, twapRows } from "../model";

/** The rows are cut at 50 and the live feed may be off: the legend and the column headers say so, so neither makes the panel partial. */
const ROUTINE: ReadonlySet<string> = new Set(["TWAP_ROWS_TRUNCATED", "ORDER_FLOW_TWAP_LIVE_OFF"]);
const pick = (answer: PerpsMarket) => settleBlock(answer.twaps, ROUTINE);
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: MarketTwapsData) => data.started === 0 && data.running === 0 && data.orders.length === 0;

/** The wallet column is shown from this width. */
const WALLET_FROM = 1280;

/**
 * The TWAP orders of this market: how many started in the last 24 hours and how many run now, what is left to
 * execute and on which side, what the finished ones bought and sold, then the running orders (50 at most). While the
 * back does not count an order from its live book, its executed and left amounts are estimates: the column header says
 * so once, and a row tags itself only when it differs from the others.
 */
export function TwapsPanel({ read, market }: { read: ReadState<PerpsMarket>; market: string }) {
  const phone = useIsPhone();
  const showWallet = useMinWidth(WALLET_FROM);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.twaps.data ?? null;
  const nowMs = read.data?.updatedAt ?? 0;
  const facts = useMemo(() => (data ? twapFacts(data) : null), [data]);
  const rows = useMemo(() => (data ? twapRows(data.orders, nowMs) : []), [data, nowMs]);
  // Every row an estimate: the header says "est." once and the rows carry no tag.
  const allEstimates = rows.length > 0 && rows.every((row) => row.kind === "estimate");
  const columns = useMemo<DataTableColumn<RunningRow>[]>(() => {
    const amount = (value: number | null, row: RunningRow) => (value === null ? null : <>{formatUsdFigure(value)}{allEstimates ? null : <ExecutedTag kind={row.kind} />}</>);
    const all: Array<DataTableColumn<RunningRow> | null> = [
      { id: "side", header: "Side", width: "auto", sortValue: (row) => row.side, cell: (row) => <SideCell side={row.side} /> },
      { id: "ordered", header: "Ordered", width: "auto", numeric: true, sortValue: (row) => row.orderedUsd, cell: (row) => formatUsdFigure(row.orderedUsd) },
      { id: "executed", header: allEstimates ? "Executed, est." : "Executed", width: "auto", numeric: true, sortValue: (row) => row.executedUsd, cell: (row) => amount(row.executedUsd, row) },
      { id: "left", header: allEstimates ? "Left, est." : "Left", width: "auto", numeric: true, sortValue: (row) => row.leftUsd, cell: (row) => amount(row.leftUsd, row) },
      { id: "done", header: "Done", width: "auto", numeric: true, sortValue: (row) => row.pctDone, cell: (row) => formatPct(row.pctDone, { decimals: 0 }) },
      { id: "length", header: "Length", width: "auto", numeric: true, sortValue: (row) => row.lengthMs, cell: (row) => formatDuration(row.lengthMs / 1000) },
      { id: "ends", header: "Ends in", width: "auto", numeric: true, sortValue: (row) => row.endsInMs, firstDirection: "asc", cell: (row) => formatDuration(row.endsInMs / 1000) },
      showWallet ? { id: "wallet", header: "Wallet", width: "max-content", captureHide: true, cell: (row) => <Wallet address={row.user} /> } : null,
    ];
    return all.filter((column): column is DataTableColumn<RunningRow> => column !== null);
  }, [allEstimates, showWallet]);
  const claim = facts ? `${formatCount(facts.running)} TWAP orders run on ${marketText(market)} with ${formatUsdFigure(facts.leftUsd)} left to execute${facts.estimated ? " (an estimate)" : ""}; ${formatCount(facts.started)} started in the last 24 hours.` : undefined;

  if (data && isEmpty(data)) return <StatusLine title="No TWAP order">{`No TWAP order on ${marketText(market)} started in the last 24 hours, and none is running.`}</StatusLine>;

  return (
    <Panel
      id="perps-mkt-twaps"
      door={doorToTab("Order flow")}
      title="TWAPs"
      suffix="24 hours"
      capture={{ filename: "market-twaps", claim }}
      figures={
        facts && (
          <Figures>
            <Figure label="Running now" value={formatCount(facts.running)} sub={`${formatCount(facts.started)} started in 24 hours`} />
            <Figure size="sm" label={facts.estimated ? "Left to execute, est." : "Left to execute"} value={formatUsdFigure(facts.leftUsd)} sub="at the mid price" />
            <Figure size="sm" label="To buy" value={formatUsdFigure(facts.buyLeftUsd)} />
            <Figure size="sm" label="To sell" value={formatUsdFigure(facts.sellLeftUsd)} />
            <Figure size="sm" label="Finished bought" value={formatUsdFigure(facts.flow.boughtUsd)} sub={`${formatCount(facts.flow.orders)} orders, ${formatCount(facts.flow.users)} wallets`} />
            <Figure size="sm" label="Finished sold" value={formatUsdFigure(facts.flow.soldUsd)} sub={`net ${formatUsdFigure(facts.flow.netUsd, { signed: true })}`} />
          </Figures>
        )
      }
      legend={
        facts && (
          <>
            <Legend items={[{ label: "Executed", tone: "native" }, { label: "Left", tone: "muted" }]} />
            {facts.cut && <Legend items={[{ label: `Orders of the last ${formatDuration(facts.hours * 3600)} only: the source holds no more` }]} />}
            {!facts.complete && <Legend items={[{ label: `Largest ${formatCount(rows.length)} running orders listed` }]} />}
          </>
        )
      }
      skeletonSize={4}
      reserveHeight={phone ? 240 : 300}
      {...state}
    >
      {rows.length > 0 &&
        (phone ? (
          <PhoneCards
            rows={rows}
            rowId={(row) => String(row.id)}
            title="Running TWAPs"
            description={`The running TWAP orders of ${marketText(market)}, the largest by what is left first.`}
            card={(row) => (
              <PhoneCard
                head={
                  <>
                    <SideCell side={row.side} />
                    <span className="mono text-text-secondary">{formatPct(row.pctDone, { decimals: 0 })} done</span>
                  </>
                }
                values={[
                  <CardValue key="o" label="Ordered" value={formatUsdFigure(row.orderedUsd)} />,
                  <CardValue key="l" label={row.kind === "estimate" ? "Left, est." : "Left"} value={formatUsdFigure(row.leftUsd)} />,
                  <CardValue key="e" label="Ends in" value={formatDuration(row.endsInMs / 1000)} />,
                ]}
              />
            )}
          />
        ) : (
          <DataTable
            caption={`The running TWAP orders of ${marketText(market)}`}
            columns={columns}
            rows={rows}
            rowId={(row) => String(row.id)}
            rowHeight={32}
            defaultSort={{ column: "left", direction: "desc" }}
            pageSize={10}
            captureRows={8}
            emptyLabel="No order"
            rowTip={(row) => (
              <>
                <TipTitle>
                  {marketText(row.market)}, {SIDE_WORDS[row.side].toLowerCase()}
                </TipTitle>
                <TipLine>
                  <TipFigure label="Order" value={String(row.id)} />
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
        ))}
    </Panel>
  );
}
