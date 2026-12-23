"use client";

import { AlertBell } from "@/components/socle/AlertBell";
import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, ReserveYield } from "@/services/hype";
import { Fig, Figs, hypeDoor, PartsStrip, ReadNotes, Val } from "../../shared/bits";
import { FoldTable, type FoldColumn } from "../../shared/FoldTable";
import { dayYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { nextPayment } from "../../shared/reserve";

type Payment = ReserveYield["payments"][number];

export function ReservePanel({ block, state }: { block: HypeBlock<ReserveYield> | null; state: HypePanelProps }) {
  const data = block?.data;
  const next = data ? nextPayment(data, block.readTo) : null;
  const top = Math.max(1, ...(data?.payments.map((payment) => payment.usd) ?? []));
  const bar = (row: Payment) => (
    <span className="block w-full"><PartsStrip parts={[{ value: row.usd, ink: "white" }]} /></span>
  );
  const columns: readonly FoldColumn<Payment>[] = [
    { id: "day", header: "Paid on", width: "96px", cell: (row) => dayYearText(row.day) },
    { id: "bar", header: "", headerHidden: true, desktopOnly: true, width: "minmax(0,1fr)", cell: (row) => <span className="block w-full"><span className="block" style={{ width: `${(row.usd / top) * 100}%` }}>{bar(row)}</span></span> },
    { id: "usd", header: "Amount", width: "max-content", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  ];
  return (
    <Panel
      id="hype-reserve"
      title="Reserve yield"
      suffix="on USDC"
      {...state}
      bell={<AlertBell preset={{ type: "reserve_yield", label: "Alert when the reserve yield is paid" }} />}
      capture={{ filename: "hype-reserve-yield" }}
      figures={
        data && next ? (
          <Figs>
            <Fig lead label="Since the last payment" value={<Val text={data.daysSinceLast === null ? "" : plural(data.daysSinceLast, "day")} reason="No payment yet" />} sub="at the time of the reading" />
            <Fig label="Next, expected" value={next.date} sub={next.note} />
            <Fig label="Paid in all" value={usdText(data.paidInAllUsd)} sub={plural(data.payments.length, "payment")} />
          </Figs>
        ) : null
      }
      legend={
        <>
          <Key>Expected date inferred from past payments, not published</Key>
          {data && <Key>{`Sent to the Assistance Fund the next day: ${data.sentNextDay.count} of ${data.sentNextDay.of}`}</Key>}
          <ReadNotes block={block} />
        </>
      }
      door={hypeDoor("Revenue")}
      skeletonSize={3}
      reserveHeight={130}
    >
      {data && <FoldTable caption="Payments of the reserve yield" columns={columns} rows={data.payments} rowId={(row) => String(row.paidAt)} />}
    </Panel>
  );
}
