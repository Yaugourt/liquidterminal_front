"use client";

import { VAULT_WINDOWS, type LedgerWindow, type LedgerWindows } from "@/services/vaults";
import type { FoldColumn } from "./FoldTable";
import { countText, signedUsdText, usdText, WINDOW_WORDS } from "./format";

export interface LedgerRow {
  label: string;
  now: LedgerWindow;
}
/** One row per window the ledger covers. */
export const ledgerRows = (windows: LedgerWindows): LedgerRow[] =>
  VAULT_WINDOWS.flatMap((window) => {
    const now = windows[window];
    return now ? [{ label: WINDOW_WORDS[window], now }] : [];
  });

export const LEDGER_COLUMNS: readonly FoldColumn<LedgerRow>[] = [
  { id: "window", header: "Window", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "in", header: "Deposited", width: "auto", numeric: true, cell: (row) => usdText(row.now.depositedUsd) },
  { id: "out", header: "Withdrawn", width: "auto", numeric: true, cell: (row) => usdText(row.now.withdrawnUsd) },
  { id: "net", header: "Net flow", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.now.netUsd) },
  { id: "events", header: "Events", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.now.deposits + row.now.withdrawals) },
];
