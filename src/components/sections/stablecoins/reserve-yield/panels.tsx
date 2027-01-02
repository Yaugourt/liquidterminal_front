"use client";

import { useState } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { Bars } from "@/components/socle/charts/Bars";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, ChartPart, TablePart, usePanelShows, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { InterestLedger, OtherInterestAccounts, Payment, Reserve, ReserveDays, YieldFigures } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Address, Fig, Figs, PartsStrip, ReadNotes, Remark, SUPPLY_DOOR, Tile, Tiles, Val } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { clockText, countText, DAY_MS, dayMs, dayText, dayYearText, eventDayText, exactText, exactUsdText, plural, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { paymentColumns } from "../shared/report-tables";
import { AccountsTable } from "../shared/reserve-table";
import { SeriesChart } from "../shared/SeriesChart";
import { INFERRED_TEXT, nextStateText } from "../shared/yield-bits";
import { Calendar, calendarHeight } from "./Calendar";
import { largeRows, ledgerColumns, ledgerRowId, rateColumns } from "./columns";

const REVENUE_DOOR = { label: "HYPE revenue", href: "/hype/financials" };

/** Where the running interval stands at the reading. */
function progressOf(d: YieldFigures, now: number): { value: string; note: string } {
  const { interval } = d.next;
  const dates = Math.round((dayMs(interval.to) - dayMs(interval.from)) / DAY_MS) + 1;
  const day = Math.floor((now - dayMs(interval.from)) / DAY_MS) + 1;
  const span = `${dayText(dayMs(interval.from))} to ${dayYearText(dayMs(interval.to))}`;
  if (day > dates) return { value: "Over", note: `${span}: its payment is awaited` };
  return { value: `Day ${Math.max(1, day)} of ${dates}`, note: span };
}

export function YieldGlancePanel({ block, state }: PanelOf<YieldFigures>) {
  const d = block?.data ?? null;
  const last = d?.payments.at(-1) ?? null;
  const now = block?.readTo ?? 0;
  const usdc = d?.balances?.find((row) => row.token === "USDC") ?? null;
  const others = d?.balances?.filter((row) => row.token !== "USDC") ?? [];
  const progress = d ? progressOf(d, now) : null;
  return (
    <Panel
      id="yield-glance"
      title="Reserve yield at a glance"
      suffix="USDC"
      {...state}
      flush
      skeleton="kpis"
      skeletonSize={4}
      reserveHeight={130}
      legend={
        d && (
          <>
            <Key>{INFERRED_TEXT(d.next)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && progress && (
        <Tiles columns={4}>
          <Tile label="Last payment" value={<Val text={usdText(last?.usd)} reason="No payment seen" />} note={last ? `${dayYearText(last.paidAt)} ${clockText(last.paidAt)} UTC` : undefined} />
          <Tile label="Next payment, expected" value={dayYearText(dayMs(d.next.expectedDay))} note={nextStateText(d.next, now)} />
          <Tile label="Interval in progress" value={progress.value} note={progress.note} />
          <Tile label="Left in the account" value={<Val text={usdc ? `${exactText(usdc.amount)} USDC` : ""} reason="The balance of the interest account is not read" />} note={others.length > 0 ? `Also ${others.map((row) => `${countText(row.amount)} ${row.token}`).join(", ")}` : "After the transfers to the Assistance Fund"} />
        </Tiles>
      )}
    </Panel>
  );
}

/** The most payments drawn: the newest ones. */
const DRAWN = 12;
/** Under this many, the legend says that no trend can be read. */
const TREND_FROM = 6;
const intervalWords = (row: Payment) => (row.interval ? `For ${dayText(dayMs(row.interval.from))} to ${dayYearText(dayMs(row.interval.to))}` : "No interval of the inferred rule fits it");

/** One bar a payment, from zero: what it brought. No line is drawn through them. */
function PaymentColumns({ payments, height }: { payments: readonly Payment[]; height: number }) {
  return (
    <Bars
      bars={payments.map((row) => ({ key: String(row.paidAt), value: row.usd }))}
      label="The payments of the reserve yield, one bar each, under it the day it was paid"
      axisText={formatUsdAxis}
      slotText={(index) => dayText(payments[index].paidAt)}
      tip={(index) => {
        const row = payments[index];
        return (
          <>
            <TipTitle>{`Paid ${dayYearText(row.paidAt)} ${clockText(row.paidAt)} UTC`}</TipTitle>
            <TipLine>
              <TipFigure label="Received" value={exactUsdText(row.usd)} />
            </TipLine>
            <TipLine>{intervalWords(row)}</TipLine>
          </>
        );
      }}
      valueText={usdText}
      from="end"
      height={height}
    />
  );
}

export function PaymentsPanel({ block, state }: PanelOf<YieldFigures>) {
  const view = usePanelView();
  const drawn = usePanelShows("chart");
  const pageSize = useViewRows(12, 25);
  const d = block?.data ?? null;
  const kept = d ? d.payments.reduce((sum, row) => sum + (row.keptUsd ?? 0), 0) : 0;
  return (
    <Panel
      id="yield-payments"
      title={view === "charts" ? "What each payment brought" : "Payments"}
      suffix="to the interest account of USDC"
      {...state}
      status={d && d.payments.length === 0 ? "empty" : state.status}
      emptyLabel="No payment seen"
      bell={<AlertBell preset={{ type: "reserve_yield", label: "Alert on each USDC reserve yield payment" }} />}
      skeletonSize={4}
      figures={
        d &&
        d.payments.length > 0 && (
          <Figs>
            <Fig lead label="Paid in all" value={exactUsdText(d.paidInAllUsd)} sub={`${plural(d.payments.length, "payment")} since ${eventDayText(d.payments[0].paidAt, block?.readAt ?? null)}`} />
            <Fig label="Sent to the Assistance Fund" value={exactUsdText(d.sentToFundUsd)} sub={`${countText(d.sentNextDay.count)} of ${countText(d.sentNextDay.of)} on the next day`} />
            <Fig label="Received less sent" value={exactUsdText(kept)} sub="measured, no cause known" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            {drawn && d.payments.length > 0 && <Key ink="blue">One payment, under it the day it was paid</Key>}
            {drawn && d.payments.length > 0 && d.payments.length < TREND_FROM && <Key>{`${plural(d.payments.length, "payment")} so far: too few to read a trend`}</Key>}
            <Key>
              <span className="inline-flex flex-wrap items-center gap-x-1.5">Interest account <Address address={d.interestAccount} /></span>
            </Key>
            <Key>
              <span className="inline-flex flex-wrap items-center gap-x-1.5">Assistance Fund <Address address={d.assistanceFund} /></span>
            </Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={REVENUE_DOOR}
    >
      {d && d.payments.length > 0 && (
        // In All the bars stand beside the table, so the page does not grow by their height.
        <div className={view === "both" ? "grid grid-cols-[minmax(0,1fr)_minmax(0,3fr)] items-center gap-x-8 gap-y-4 max-[1200px]:grid-cols-1" : "flex min-h-0 flex-1 flex-col"}>
          <div className={view === "charts" ? "flex min-h-0 flex-1 flex-col" : "min-w-0"}>
            <ChartPart>
              <ChartFill height={view === "both" ? 170 : 200}>{(tall) => <PaymentColumns payments={d.payments.slice(-DRAWN)} height={tall} />}</ChartFill>
            </ChartPart>
          </div>
          <div className="min-w-0">
            <TablePart>
              <FoldTable caption="The payments of the reserve yield" columns={paymentColumns(false)} rows={[...d.payments].reverse()} rowId={(row) => String(row.paidAt)} rowHeight={38} pageSize={pageSize} />
            </TablePart>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** Until a day is recorded the rate is one line; then the days and, once an interval has enough of them, its implied rate. */
export function RatePanel({ block, state }: PanelOf<ReserveDays>) {
  const view = usePanelView();
  const drawn = usePanelShows("chart");
  const tabled = usePanelShows("table");
  const pageSize = useViewRows(6, 25);
  const d = block?.data ?? null;
  if (d && d.days.length === 0) {
    return (
      <StatusLine title="Implied rate: not shown yet">
        {`It needs the reserve of ${plural(d.intervals[0]?.daysNeeded ?? 28, "day")} of an interval. The public node keeps no past balance, so the reserve is recorded once a day from now on; no day is recorded yet.`}
      </StatusLine>
    );
  }
  const first = d?.firstDay ? dayMs(d.firstDay) : null;
  const byDay = new Map(d?.days.map((row) => [row.day, row.reserveUsd]));
  const last = d?.days.at(-1);
  const values = d && first !== null && last ? Array.from({ length: Math.round((dayMs(last.day) - first) / DAY_MS) + 1 }, (_, i) => byDay.get(new Date(first + i * DAY_MS).toISOString().slice(0, 10)) ?? null) : [];
  return (
    <Panel
      id="yield-rate"
      title={view === "charts" ? "Reserve, day by day" : "Implied rate"}
      suffix={view === "charts" ? "as recorded" : "an estimate"}
      {...state}
      status={d && state.status === "partial" ? "ready" : state.status}
      reserveHeight={280}
      legend={
        d && (
          <>
            {drawn && values.length > 1 && <Key ink="blue">Reserve at 00:00 UTC</Key>}
            {tabled && <Key>Payment over the average of the whole reserve, brought to 365 days, not compounded</Key>}
            {d.firstDay && <Key>{`Recorded since ${dayYearText(dayMs(d.firstDay))}`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && first !== null && (
        <div className="flex min-h-0 flex-1 flex-col">
          <TablePart>
            <div className={view === "both" ? "mb-5" : undefined}>
              <FoldTable caption="The implied rate of each paid interval" columns={rateColumns} rows={[...d.intervals].reverse()} rowId={(row) => String(row.index)} pageSize={pageSize} />
            </div>
          </TablePart>
          {values.length > 1 && (
            <ChartPart>
              <ChartFill height={180}>
                {(tall) => (
                  <SeriesChart
                    from={first}
                    step={DAY_MS}
                    values={values}
                    kind="bars"
                    ink="blue"
                    height={tall}
                    label="The USDC reserve, one reading a UTC day"
                    tip={(index) => (
                      <>
                        <TipTitle>{dayYearText(first + index * DAY_MS)}</TipTitle>
                        <TipLine>{values[index] === null ? "No reading that day" : <TipFigure label="Reserve" value={usdText(values[index])} />}</TipLine>
                      </>
                    )}
                  />
                )}
              </ChartFill>
            </ChartPart>
          )}
        </div>
      )}
    </Panel>
  );
}

export function YieldReservePanel({ block, state }: PanelOf<Reserve>) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="yield-reserve"
      title="Reserve"
      {...state}
      skeletonSize={4}
      figures={
        d && (
          <Figs>
            <Fig lead label="Reserve" value={usdText(d.usd)} sub="USDC on HyperEVM" />
            {d.ratio !== null && <Fig label="Treasury to linked contract" value={`${d.ratio.toFixed(1)} to 1`} sub="the documentation sets 9 to 1" />}
          </Figs>
        )
      }
      legend={d && <ReadNotes block={block} />}
      door={SUPPLY_DOOR}
    >
      {d && (
        <>
          <div className="mb-3">
            <PartsStrip tall parts={[{ value: d.treasury.usd, ink: "blue" }, { value: d.linkedContract.usd, ink: "amber" }]} />
          </div>
          <AccountsTable reserve={d} narrow />
          <Remark>{`The yield is earned on it. Another ${usdText(d.erc20.outsideReserveUsd)} of USDC on HyperEVM is outside the reserve.`}</Remark>
        </>
      )}
    </Panel>
  );
}

const joined = (parts: readonly string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? ""));
export function CalendarPanel({ block, state }: PanelOf<YieldFigures>) {
  const d = block?.data ?? null;
  const now = block?.readTo ?? 0;
  const hours = d ? d.payments.slice(-3).map((row) => clockText(row.paidAt)) : [];
  return (
    <Panel
      id="yield-calendar"
      title="Calendar"
      suffix={d ? `${d.next.rule.intervalDates} dates, paid ${d.next.rule.payoutLagDays} days after` : undefined}
      {...state}
      reserveHeight={220}
      figures={
        d &&
        d.payments.length > 0 && (
          <Figs>
            <Fig label="Paid on the expected day" value={`${countText(d.next.paymentsOnExpectedDay)} of ${countText(d.next.paymentsSeen)}`} sub="payments, to the UTC day" />
            {d.daysBetweenPayments.length > 0 && <Fig label="Between two payments" value={`${joined(d.daysBetweenPayments.slice(-3).map(countText))} days`} sub="from one UTC day to the next" />}
            <Fig label={hours.length < d.payments.length ? `Hour of the last ${hours.length}` : "Hour of each"} value={hours.join(", ")} sub="UTC: the hour is not regular" />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key ink="blue">Interval</Key>
            <Key>Filled dot: paid. Ring: expected. Dashed line: the reading</Key>
            <Key>{`The start on ${dayYearText(dayMs(d.next.rule.firstDate))} is inferred from the payments, not published`}</Key>
          </>
        )
      }
    >
      {d && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ChartFill height={calendarHeight(d)}>{(tall) => <Calendar figures={d} now={now} height={tall} />}</ChartFill>
        </div>
      )}
    </Panel>
  );
}

export function LedgerPanel({ block, state, assistanceFund, others }: PanelOf<InterestLedger> & { assistanceFund: string | null; others: OtherInterestAccounts | null }) {
  const [all, setAll] = useState<"large" | "all">("large");
  const pageSize = useViewRows(12, 25);
  const d = block?.data ?? null;
  const rows = d ? (all === "all" ? d.rows : largeRows(d)) : [];
  const quiet = others?.rows.filter((row) => row.transfers === 0).map((row) => row.symbol) ?? [];
  const active = others?.rows.filter((row) => row.transfers > 0) ?? [];
  return (
    <Panel
      id="yield-ledger"
      title="Interest account ledger"
      suffix="USDC"
      {...state}
      status={d && d.total === 0 ? "empty" : state.status}
      emptyLabel="No transfer seen"
      control={
        d && d.from1000 < d.total ? (
          <PanelSegment
            label="Size"
            options={[
              { value: "large" as const, label: `$1,000+ ${countText(d.from1000)}` },
              { value: "all" as const, label: `All ${countText(d.total)}` },
            ]}
            value={all}
            onChange={setAll}
          />
        ) : undefined
      }
      skeletonSize={6}
      legend={
        d && (
          <>
            <Key>The payer has no label: the documentation names no role for it</Key>
            <Key>No hash: a transfer the system makes</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && d.total > 0 && (
        <>
          <FoldTable key={all} caption="The transfers of the interest account of USDC" columns={ledgerColumns(assistanceFund)} rows={rows} rowId={ledgerRowId} pageSize={pageSize} />
          {d.otherTokens.map((row) => (
            <Remark key={ledgerRowId(row)}>
              <span className="inline-flex flex-wrap items-center gap-x-1.5">
                {`Another token: ${countText(row.amount)} ${row.token} ${row.direction === "in" ? "received" : "sent"} on ${dayYearText(row.at)}, ${row.direction === "in" ? "from" : "to"}`}
                <Address address={row.counterparty} />
              </span>
            </Remark>
          ))}
          {quiet.length > 0 && <Remark>{`The interest accounts of ${joined(quiet)} hold no transfer: only USDC is seen paying a reserve yield.`}</Remark>}
          {active.map((row) => (
            <Remark key={row.symbol}>{`The interest account of ${row.symbol} has ${plural(row.transfers, "transfer")}, ${plural(row.payments, "payment")} among them.`}</Remark>
          ))}
          {others === null && <Remark>{`The interest accounts of the other stablecoins: ${reasonText("STABLE_LEDGER_NO_DATA", "not read").toLowerCase()}.`}</Remark>}
        </>
      )}
    </Panel>
  );
}
