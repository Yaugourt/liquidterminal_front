"use client";

import type { MoveRow } from "@/services/vaults";
import { Return, RowBar, VaultName } from "./bits";
import type { InkId } from "./ink";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { signedUsdText } from "./format";

/** The columns of a ranked list of vaults by dollars: `withReturn` adds the return of the same window. */
export function moveColumns({ head, max, ink, withReturn, bars }: { head: string; max: number; ink: InkId; withReturn: boolean; bars: boolean }): FoldColumn<MoveRow>[] {
  return [
    { id: "vault", header: head, width: "minmax(0,2fr)", cell: (row) => <VaultName address={row.address} name={row.name} /> },
    ...(bars ? [{ id: "bar", header: "", width: "minmax(40px,1fr)", desktopOnly: true, captureHide: true, cell: (row: MoveRow) => <RowBar value={row.usd} max={max} ink={ink} /> }] : []),
    { id: "usd", header: "Amount", width: "minmax(76px,auto)", numeric: true, phone: true, cell: (row) => signedUsdText(row.usd) },
    ...(withReturn ? [{ id: "return", header: "Return", width: "minmax(64px,auto)", numeric: true, phone: true, cell: (row: MoveRow) => <Return compact value={row.return ?? null} reason={row.returnReason ?? null} /> }] : []),
  ];
}

/** Two ranked lists one above the other, on one bar scale: a bar of the second compares with a bar of the first. */
export function MoveLists({ first, second, withReturn = false }: { first: { head: string; rows: readonly MoveRow[] }; second: { head: string; rows: readonly MoveRow[] }; withReturn?: boolean }) {
  const max = Math.max(0, ...[...first.rows, ...second.rows].map((row) => Math.abs(row.usd)));
  const lists = [
    { ...first, ink: "blue" as const },
    { ...second, ink: "indigo" as const },
  ];
  return (
    <div className="flex flex-col gap-5">
      {lists.map((list) => list.rows.length > 0 && <FoldTable key={list.head} caption={list.head} columns={moveColumns({ head: list.head, max, ink: list.ink, withReturn, bars: true })} rows={list.rows} rowId={(row) => row.address} />)}
    </div>
  );
}
