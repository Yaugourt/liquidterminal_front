"use client";

import type { LargestVault, VaultResult, VaultSizes } from "@/services/vaults";
import { Address, Return, RowBar, Signed, Val, VaultName } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { ageText, countText, returnText, shareText, signedUsdText, usdText } from "../shared/format";
import { SIZE_LABEL } from "./labels";

type SizeRow = VaultSizes["classes"][number];
export function sizeColumns({ max, report }: { max: number; report: boolean }): FoldColumn<SizeRow>[] {
  return [
    { id: "class", header: "Value of a vault", width: "minmax(0,1.4fr)", cell: (row) => SIZE_LABEL[row.key] },
    ...(report ? [] : [{ id: "bar", header: "", width: "minmax(32px,1fr)", desktopOnly: true, captureHide: true, cell: (row: SizeRow) => <RowBar value={row.usd} max={max} /> }]),
    { id: "usd", header: "Total value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
    ...(report ? [{ id: "share", header: "Share", width: "auto", numeric: true, cell: (row: SizeRow) => <Val text={shareText(row.share)} reason="No value to compare with" /> }] : []),
    { id: "vaults", header: "Vaults", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.vaults) },
  ];
}

/** The 30 days of each vault read, one a row: the table of the drawing of the risk. */
export const resultColumns: readonly FoldColumn<VaultResult>[] = [
  { id: "vault", header: "Vault", width: "minmax(180px,1.5fr)", cell: (row) => <VaultName address={row.address} name={row.name} /> },
  { id: "value", header: "Value", width: "auto", numeric: true, cell: (row) => usdText(row.valueUsd) },
  { id: "return", header: "Return, 30d", width: "auto", numeric: true, phone: true, cell: (row) => <Return compact value={row.return} reason={row.returnReason} /> },
  { id: "fall", header: "Deepest fall", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={returnText(row.deepestFall, true)} reason="Its fall is not read yet" /> },
  { id: "gain", header: "Gain, 30d", width: "auto", numeric: true, cell: (row) => signedUsdText(row.gainUsd) },
  { id: "flow", header: "Net flow, 30d", width: "auto", numeric: true, cell: (row) => signedUsdText(row.netFlowUsd) },
];

const NOT_READ = "This vault is not read one by one";
export function largestColumns(readAt: number): FoldColumn<LargestVault>[] {
  return [
    { id: "vault", header: "Vault", width: "minmax(180px,1.5fr)", cell: (row) => <VaultName address={row.address} name={row.name} tag={row.depositsOpen === false ? "deposits off" : null} /> },
    { id: "value", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.valueUsd) },
    { id: "return", header: "Return, 30d", width: "auto", numeric: true, phone: true, cell: (row) => <Return compact value={row.return30d} reason={row.returnReason} /> },
    { id: "gain", header: "Gain, 30d", width: "auto", numeric: true, cell: (row) => signedUsdText(row.gain30dUsd) },
    { id: "flow", header: "Net flow, 30d", width: "auto", numeric: true, cell: (row) => <Signed value={row.netFlow30dUsd} reason={NOT_READ} /> },
    { id: "age", header: "Age", width: "auto", numeric: true, cell: (row) => ageText(row.createdAt, readAt) },
    { id: "leaderShare", header: "Leader share", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.leaderShare)} reason={NOT_READ} /> },
    { id: "leader", header: "Leader", width: "minmax(140px,auto)", cell: (row) => <Address address={row.leader} /> },
  ];
}
