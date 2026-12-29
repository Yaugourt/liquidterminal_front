"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatFundingYear } from "@/lib/formatters/numberFormatting";
import type { ExposureFunding, TradersExposure } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText } from "../../shared/labels";
import { fundingLines, hourText, NATIVE_NOTE, type FundingLine } from "../model";
import type { ExposureRead } from "../read";

const pick = (answer: TradersExposure) => answer.funding;
const EXPECTED = ["hypedexer", "hyperliquid"] as const;
const isEmpty = (data: ExposureFunding) => data.rows.length === 0;

/** Paid at the left of the line, received at its right, on the scale of the whole table. The figures are in the row, so the drawing is silent. */
function TwoWay({ line, low, high }: { line: FundingLine; low: number; high: number }) {
  const span = high - low || 1;
  const zero = (-low / span) * 100;
  const bar = (value: number, tone: string) => {
    const size = (Math.abs(value) / span) * 100;
    // A bar under half a percent of the scale is written and not drawn.
    return size < 0.5 ? null : <i style={{ left: `${(value < 0 ? zero - size : zero).toFixed(2)}%`, width: `${size.toFixed(2)}%` }} className={`absolute inset-y-0 rounded-[1px] ${tone}`} />;
  };
  return (
    <span aria-hidden data-chart="traders-funding" className="relative block h-full w-full">
      <span className="absolute inset-x-0 top-1/2 block h-2.5 -translate-y-1/2">
        {bar(line.paid, "bg-series-4")}
        {bar(line.received, "bg-series-1")}
      </span>
      <i style={{ left: `${zero.toFixed(2)}%` }} className="absolute inset-y-0 w-px bg-border-strong" />
    </span>
  );
}

/** The markets where most dollars move, then the others as one line. Screen and Report. */
export function FundingTable({ data }: { data: ExposureFunding }) {
  const phone = useIsPhone();
  // On a phone the table shows ten rows at once: nine markets and the line of the others.
  const lines = fundingLines(data, phone ? 9 : undefined);
  const low = Math.min(0, ...lines.map((line) => line.paid));
  const high = Math.max(0, ...lines.map((line) => line.received));
  const columns: DataTableColumn<FundingLine>[] = [
    { id: "coin", header: "Market", width: phone ? "72px" : "112px", cell: (line) => <span className={line.markets === 1 ? "mono" : undefined}>{line.markets === 1 ? line.label : phone ? `${countText(line.markets)} more` : line.label}</span> },
    { id: "bar", header: "Paid and received, drawn", headerHidden: true, width: "minmax(80px,1fr)", cell: (line) => <TwoWay line={line} low={low} high={high} /> },
    ...(phone
      ? []
      : [
          { id: "paid", header: "Paid", width: "72px", numeric: true, cell: (line: FundingLine) => hourText(line.paid) },
          { id: "received", header: "Received", width: "72px", numeric: true, cell: (line: FundingLine) => hourText(line.received) },
        ]),
    { id: "net", header: phone ? "Net" : "Net an hour", width: phone ? "64px" : "88px", numeric: true, cell: (line) => hourText(line.net, true) },
    { id: "rate", header: "Rate a year", width: "80px", numeric: true, cell: (line) => (line.rate === null ? <NoData reason="Each of these markets has its own rate" /> : formatFundingYear(line.rate)) },
  ];
  return <DataTable caption="Funding the read positions pay and receive in an hour at the current rate, by market" columns={columns} rows={lines} rowId={(line) => line.label} rowHeight={32} />;
}

export function FundingKeys({ data }: { data: ExposureFunding }) {
  const swatch = (tone: string, label: string) => (
    <span className="flex max-w-full items-center gap-1.5">
      <i aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${tone}`} />
      {label}
    </span>
  );
  return (
    <Legend items={[{ label: "Current rate, not funding paid: it changes every hour" }, { label: NATIVE_NOTE }, { label: "Rate above 0: longs pay shorts" }, ...(data.noRate > 0 ? [{ label: `${countText(data.noRate)} positions without a rate, not counted` }] : [])]}>
      {swatch("bg-series-4", "Paid")}
      {swatch("bg-series-1", "Received")}
    </Legend>
  );
}

/**
 * Are the top traders paid or paying to hold: the value of each open position times the hourly funding rate of its market
 * now, summed by market. From the positions the page already reads and the rates of the market snapshot. The rate of this
 * hour says nothing of what was paid before, and the panel says so.
 */
export function FundingPanel({ read }: { read: ExposureRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.funding.data ?? null;
  if (!data) return null;
  return (
    <Panel
      id="traders-funding"
      title="Paid or paying to hold"
      suffix="top traders, at the current funding rate"
      capture={{ filename: "traders-funding-paid-or-paying" }}
      figures={
        <Figures>
          <Figure label="Net, an hour" value={hourText(data.net, true)} sub={data.net >= 0 ? "received by the group" : "paid by the group"} />
          <Figure label="Received" size="sm" value={hourText(data.received)} sub="an hour" />
          <Figure label="Paid" size="sm" value={hourText(-data.paid)} sub="an hour" />
          <Figure label="Wallets that receive" size="sm" value={countText(data.walletsReceiving)} sub={`${countText(data.walletsPaying)} pay`} />
        </Figures>
      }
      legend={<FundingKeys data={data} />}
      emptyLabel="No position is open"
      reserveHeight={380}
      {...state}
    >
      <FundingTable data={data} />
    </Panel>
  );
}
