"use client";

import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { MoveRow } from "@/services/vaults";
import { LeaderText, Return, RowBar, VaultName } from "./bits";
import type { InkId } from "./ink";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { returnText, signedUsdText } from "./format";
import { ZeroBars } from "./SideBars";

/** The least width of a list that has room for a bar, px: under it the names and the figures take the whole row. */
const BAR_ROOM = 460;

/** The columns of a ranked list of vaults by dollars: `withReturn` adds the return of the same window. */
export function moveColumns({ head, max, ink, withReturn, bars }: { head: string; max: number; ink: InkId; withReturn: boolean; bars: boolean }): FoldColumn<MoveRow>[] {
  return [
    { id: "vault", header: head, width: "minmax(0,2fr)", cell: (row) => <VaultName address={row.address} name={row.name} /> },
    ...(bars ? [{ id: "bar", header: "", width: "minmax(40px,1fr)", desktopOnly: true, captureHide: true, cell: (row: MoveRow) => <RowBar value={row.usd} max={max} ink={ink} /> }] : []),
    { id: "usd", header: "Amount", width: "minmax(76px,auto)", numeric: true, phone: true, cell: (row) => signedUsdText(row.usd) },
    ...(withReturn ? [{ id: "return", header: "Return", width: "minmax(64px,auto)", numeric: true, phone: true, cell: (row: MoveRow) => <Return compact value={row.return ?? null} reason={row.returnReason ?? null} /> }] : []),
  ];
}

/** The rows of the two lists on one zero: the largest first on the right, the largest last on the left. The same figures as the lists. */
export function MoveBars({ up, down, height, caption, inks, withReturn = false }: { up: readonly MoveRow[]; down: readonly MoveRow[]; height: number; caption: string; inks: { up: InkId; down: InkId }; withReturn?: boolean }) {
  const rows = [...up, ...[...down].reverse()];
  const byId = new Map(rows.map((row) => [row.address, row]));
  return (
    <ZeroBars
      rows={rows.map((row) => ({ id: row.address, name: <VaultName address={row.address} name={row.name} />, value: row.usd, text: signedUsdText(row.usd), ink: row.usd < 0 ? inks.down : inks.up }))}
      height={height}
      caption={caption}
      head={{ name: "Vault", value: "Amount" }}
      tip={({ id }) => {
        const row = byId.get(id);
        if (!row) return null;
        const part = withReturn ? returnText(row.return) : "";
        return (
          <>
            <TipTitle>
              <LeaderText>{row.name}</LeaderText>
            </TipTitle>
            <TipLine>
              <TipFigure label="Amount" value={signedUsdText(row.usd)} />
              {part !== "" && <TipFigure label="Return" value={part} />}
            </TipLine>
          </>
        );
      }}
    />
  );
}

/** Two ranked lists one above the other, on one bar scale: a bar of the second compares with a bar of the first. */
export function MoveLists({ first, second, withReturn = false }: { first: { head: string; rows: readonly MoveRow[] }; second: { head: string; rows: readonly MoveRow[] }; withReturn?: boolean }) {
  const [ref, width] = useMeasuredWidth<HTMLDivElement>();
  const bars = width === 0 || width >= BAR_ROOM;
  const max = Math.max(0, ...[...first.rows, ...second.rows].map((row) => Math.abs(row.usd)));
  const lists = [
    { ...first, ink: "blue" as const },
    { ...second, ink: "indigo" as const },
  ];
  return (
    <div ref={ref} className="flex min-w-0 flex-col gap-5">
      {lists.map((list) => list.rows.length > 0 && <FoldTable key={list.head} caption={list.head} columns={moveColumns({ head: list.head, max, ink: list.ink, withReturn, bars })} rows={list.rows} rowId={(row) => row.address} />)}
    </div>
  );
}
