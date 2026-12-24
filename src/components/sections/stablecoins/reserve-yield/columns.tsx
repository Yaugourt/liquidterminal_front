"use client";

import type { InterestLedger, LedgerRow, RateInterval } from "@/services/stable";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { Address, Tag, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { clockText, countText, dayMs, dayText, dayYearText, exactText, usdText } from "../shared/format";
import { reasonText } from "../shared/labels";

/** An implied rate: two decimals of a percent, over a year, not compounded. */
export const rateText = (rate: number | null) => (rate === null ? "" : `${(rate * 100).toFixed(2)}%`);

export const rateColumns: readonly FoldColumn<RateInterval>[] = [
  { id: "interval", header: "Interval", width: "minmax(0,1fr)", cell: (row) => `${dayText(dayMs(row.from))} to ${dayText(dayMs(row.to))}` },
  { id: "paid", header: "Paid", width: "auto", numeric: true, cell: (row) => usdText(row.paidUsd) },
  { id: "days", header: "Days recorded", width: "auto", numeric: true, cell: (row) => `${countText(row.daysRecorded)}, ${countText(row.daysNeeded)} needed` },
  { id: "average", header: "Average reserve", width: "auto", numeric: true, cell: (row) => <Val text={usdText(row.averageReserveUsd)} reason={reasonText(row.rateReason)} /> },
  { id: "rate", header: "Implied, a year", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={rateText(row.impliedYearlyRate)} reason={reasonText(row.rateReason)} /> },
];

/** The ledger. The one counterparty with a name is the Assistance Fund; the payer stays an address. */
export const ledgerColumns = (assistanceFund: string | null): readonly FoldColumn<LedgerRow>[] => [
  { id: "at", header: "Time, UTC", width: "auto", cell: (row) => <span>{`${dayYearText(row.at)} `}<span className="text-text-secondary">{clockText(row.at)}</span></span> },
  { id: "direction", header: "Way", width: "auto", phone: true, cell: (row) => (row.direction === "in" ? "In" : "Out") },
  { id: "amount", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => exactText(row.amount) },
  {
    id: "counterparty",
    header: "Other side",
    width: "minmax(0,1fr)",
    cell: (row) => (
      <span className="inline-flex flex-wrap items-center justify-end gap-x-2">
        <Address address={row.counterparty} />
        {row.counterparty === assistanceFund && <Tag>Assistance Fund</Tag>}
      </span>
    ),
  },
  { id: "hash", header: "Transaction", width: "auto", cell: (row) => (row.hash ? <span className="mono text-[12px]" title={row.hash}>{truncateAddress(row.hash)}</span> : <span className="text-text-secondary">No hash</span>) },
];

export const ledgerRowId = (row: LedgerRow) => `${row.at}-${row.direction}-${row.amount}`;
export const largeRows = (ledger: InterestLedger) => ledger.rows.filter((row) => row.amount >= 1000);
