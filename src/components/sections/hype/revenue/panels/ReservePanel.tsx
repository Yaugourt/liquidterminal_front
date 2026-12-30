"use client";

import { AlertBell } from "@/components/socle/AlertBell";
import { Panel } from "@/components/socle/Panel";
import { ChartPart, TablePart } from "@/components/socle/PanelView";
import type { HypeBlock, ReserveYield } from "@/services/hype";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { DAY_MS, dayKey, dayMs, dayText, dayYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { nextPayment } from "../../shared/reserve";
import { useTwinPart } from "../../shared/Twin";
import { PAYMENT_COLUMNS, paymentRows } from "../columns";
import { RESERVE_TITLE } from "../model";

/** The intervals end to end, each payment at its day, and the expected one as a ring. The current interval fills up to the day of the read. */
function Schedule({ data, readAt }: { data: ReserveYield; readAt: number }) {
  const intervals = [...data.payments.flatMap((payment) => (payment.interval ? [payment.interval] : [])), data.next.interval];
  const start = dayMs(intervals[0].from);
  const readDay = dayMs(dayKey(readAt));
  const end = Math.max(dayMs(data.next.expectedDay), readDay) + 4 * DAY_MS;
  const at = (ms: number) => `${((ms - start) / (end - start)) * 100}%`;
  const wide = (from: number, to: number) => `${((to - from) / (end - start)) * 100}%`;
  return (
    <div role="img" aria-label="Intervals of the reserve yield and their payments" className="relative mx-5 h-[92px] text-[12px] leading-4 max-[760px]:mx-3">
      {intervals.map((interval) => {
        const from = dayMs(interval.from);
        const to = dayMs(interval.to) + DAY_MS;
        const done = Math.min(to, Math.max(from, readDay));
        return (
          <span key={interval.index}>
            <i style={{ left: at(from), width: `calc(${wide(from, to)} - 2px)` }} className="absolute top-9 block h-6 rounded-[2px] bg-surface-3" />
            {done > from && <i style={{ left: at(from), width: `calc(${wide(from, done)} - 2px)` }} className="absolute top-9 block h-6 rounded-[2px] bg-border-strong" />}
            <span style={{ left: at(from) }} className="absolute top-10 pl-2 text-text-primary">{interval.index}</span>
            <span style={{ left: at(from) }} className="absolute top-[68px] whitespace-nowrap text-text-secondary">{dayText(interval.from)}</span>
          </span>
        );
      })}
      {data.payments.map((payment) => (
        <span key={payment.paidAt} style={{ left: at(dayMs(payment.day)) }} className="absolute top-0 flex -translate-x-1/2 flex-col items-center">
          <b className="mono font-medium text-text-primary">{usdText(payment.usd)}</b>
          <i className="mt-1 block h-2.5 w-2.5 rounded-full bg-text-primary" />
          <i className="block h-[34px] w-px bg-text-primary" />
        </span>
      ))}
      <span style={{ left: at(dayMs(data.next.expectedDay)) }} className="absolute top-0 flex -translate-x-1/2 flex-col items-center">
        <span className="text-text-secondary">Expected</span>
        <i className="mt-1 block h-2.5 w-2.5 rounded-full border-2 border-text-primary" />
        <i className="block h-[34px] w-0 border-l border-dashed border-text-secondary" />
      </span>
    </div>
  );
}

export function ReservePanel({ block, state }: { block: HypeBlock<ReserveYield> | null; state: HypePanelProps }) {
  const d = block?.data;
  const readAt = block?.readTo ?? null;
  const next = d ? nextPayment(d, readAt) : null;
  const last = d?.payments.at(-1);
  const part = useTwinPart("chart");
  return (
    <Panel
      id="revenue-reserve"
      title={RESERVE_TITLE[part]}
      suffix="on USDC"
      {...state}
      bell={<AlertBell preset={{ type: "reserve_yield", label: "Alert when the reserve yield is paid" }} />}
      capture={{ filename: "hype-reserve-yield-schedule" }}
      figures={
        d && next ? (
          <Figs>
            <Fig lead label="Paid in all" value={usdText(d.paidInAllUsd)} sub={plural(d.payments.length, "payment")} />
            <Fig label="Since the last payment" value={<Val text={d.daysSinceLast === null ? "" : plural(d.daysSinceLast, "day")} reason="No payment yet" />} sub={last && `paid ${dayYearText(last.day)}`} />
            <Fig label="Next, expected" value={next.date} sub={next.note} />
            <Fig label="Sent to the Assistance Fund" value={`${d.sentNextDay.count} of ${d.sentNextDay.of}`} sub="the next day" />
          </Figs>
        ) : null
      }
      legend={d && <><Key ink="dim">Interval, filled to the day of the reading</Key><Key>{`Inferred rule, not published: ${d.next.rule.intervalDates} dates from ${dayYearText(d.next.rule.firstDate)}, paid ${d.next.rule.payoutLagDays} days after. Matches ${d.next.paymentsMatchingRule} of ${plural(d.next.paymentsSeen, "payment")}`}</Key><ReadNotes block={block} /></>}
      skeletonSize={5}
      reserveHeight={280}
    >
      {d && next && readAt !== null && (
        <div className="space-y-5">
          <ChartPart><Schedule data={d} readAt={readAt} /></ChartPart>
          <TablePart><FoldTable caption="Payments of the reserve yield" columns={PAYMENT_COLUMNS} rows={paymentRows(d, next.late)} rowId={(row) => row.id} /></TablePart>
        </div>
      )}
    </Panel>
  );
}
