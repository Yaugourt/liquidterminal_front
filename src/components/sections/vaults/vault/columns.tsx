"use client";

import type { LedgerEvent, OtherVault } from "@/services/vaults";
import { Address, VaultName } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { ageText, clockText, eventDayText, signedUsdText, usdText } from "../shared/format";
import { WINDOW_COLUMNS } from "../shared/history-rows";

/** The windows of one vault beside the chart that shows the change of value: without its column. */
export const MOVED_COLUMNS = WINDOW_COLUMNS.filter((column) => column.id !== "change");

const KIND: Record<LedgerEvent["kind"], string> = { deposit: "Deposit", withdrawal: "Withdrawal", creation: "Creation, first deposit", distribution: "Leader payout" };
const isIn = (event: LedgerEvent) => event.kind === "deposit" || event.kind === "creation";

export type LedgerLine = LedgerEvent & { id: string };
export const ledgerLines = (events: readonly LedgerEvent[]): LedgerLine[] => events.map((event, index) => ({ ...event, id: `${event.at}-${index}` }));

export function ledgerColumns(readAt: number): FoldColumn<LedgerLine>[] {
  return [
    { id: "time", header: "Time, UTC", width: "minmax(0,1fr)", cell: (row) => <span className="mono">
          <span className="whitespace-nowrap">{eventDayText(row.at, readAt)}</span> <span className="whitespace-nowrap">{clockText(row.at)}</span>
        </span> },
    { id: "kind", header: "Entry", width: "minmax(0,1fr)", phone: true, cell: (row) => KIND[row.kind] },
    // The entry gives the direction, the sign repeats it: an amount is never negative in the source.
    { id: "usd", header: "Amount", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(isIn(row) ? Math.abs(row.usd) : -Math.abs(row.usd)) },
    { id: "address", header: "Address", width: "minmax(180px,0.8fr)", cell: (row) => (row.address ? <Address address={row.address} /> : <span className="text-[12px] text-text-secondary">address not shown</span>) },
  ];
}

export function otherVaultColumns(readAt: number, closed: boolean): FoldColumn<OtherVault>[] {
  return [
    { id: "vault", header: "Vault", width: "minmax(0,1fr)", cell: (row) => <VaultName address={row.address} name={row.name} tag={closed ? "closed" : null} /> },
    { id: "value", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.valueUsd) },
    { id: "age", header: "Age", width: "auto", numeric: true, phone: true, cell: (row) => ageText(row.createdAt, readAt) },
  ];
}
