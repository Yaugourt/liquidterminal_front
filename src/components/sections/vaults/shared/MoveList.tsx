"use client";

import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { MoveRow } from "@/services/vaults";
import { LeaderText, Return, RowBar, VaultName } from "./bits";
import type { InkId } from "./ink";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { returnText, signedUsdText } from "./format";
import { ZeroBars } from "./SideBars";

/** The least width of a list that has room for a bar, px: under it the names and the figures take the whole row. */
const BAR_ROOM = 460;
/** The columns of figures there, px: a long name is cut (whole in its title), a figure never folds away. */
const USD_NARROW = 66;
const RETURN_NARROW = 58;
const GAP = 12;
/** From this width the two lists stand side by side, px: a panel alone in its row has no blank half. */
const SIDE_FROM = 800;
const SIDE_GAP = 32;

/** The columns of a ranked list of vaults by dollars: `withReturn` adds the return of the same window. */
export function moveColumns({ head, max, ink, withReturn, bars, nameMax }: { head: string; max: number; ink: InkId; withReturn: boolean; bars: boolean; nameMax?: number }): FoldColumn<MoveRow>[] {
  return [
    { id: "vault", header: head, width: "minmax(0,2fr)", cell: (row) => (nameMax ? <span style={{ maxWidth: nameMax }} className="flex min-w-0"><VaultName address={row.address} name={row.name} /></span> : <VaultName address={row.address} name={row.name} />) },
    ...(bars ? [{ id: "bar", header: "", width: "minmax(40px,1fr)", desktopOnly: true, captureHide: true, cell: (row: MoveRow) => <RowBar value={row.usd} max={max} ink={ink} /> }] : []),
    { id: "usd", header: "Amount", width: nameMax ? `${USD_NARROW}px` : "minmax(76px,auto)", numeric: true, phone: true, cell: (row) => signedUsdText(row.usd) },
    ...(withReturn ? [{ id: "return", header: "Return", width: nameMax ? `${RETURN_NARROW}px` : "minmax(64px,auto)", numeric: true, phone: true, cell: (row: MoveRow) => <Return compact value={row.return ?? null} reason={row.returnReason ?? null} /> }] : []),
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

/** Two ranked lists on one bar scale, so a bar of the second compares with a bar of the first: one above the other, or side by side in a panel that has the whole row. */
export function MoveLists({ first, second, withReturn = false }: { first: { head: string; rows: readonly MoveRow[] }; second: { head: string; rows: readonly MoveRow[] }; withReturn?: boolean }) {
  const [ref, room] = useMeasuredWidth<HTMLDivElement>();
  const phone = useIsPhone();
  const beside = room >= SIDE_FROM && first.rows.length > 0 && second.rows.length > 0;
  const width = beside ? (room - SIDE_GAP) / 2 : room;
  const bars = width === 0 || width >= BAR_ROOM;
  const nameMax = bars || phone ? undefined : Math.floor(width) - USD_NARROW - GAP - (withReturn ? RETURN_NARROW + GAP : 0);
  const max = Math.max(0, ...[...first.rows, ...second.rows].map((row) => Math.abs(row.usd)));
  const lists = [
    { ...first, ink: "blue" as const },
    { ...second, ink: "indigo" as const },
  ];
  return (
    <div ref={ref} className={beside ? "grid min-w-0 grid-cols-2 items-start gap-x-8" : "flex min-w-0 flex-col gap-5"}>
      {/* Keyed by layout: the table remembers the width its first columns needed, and would keep Return folded under the narrow ones. */}
      {lists.map((list) => list.rows.length > 0 && <FoldTable key={`${list.head}:${nameMax ? "cut" : "whole"}${beside ? "-beside" : ""}`} caption={list.head} columns={moveColumns({ head: list.head, max, ink: list.ink, withReturn, bars, nameMax })} rows={list.rows} rowId={(row) => row.address} />)}
    </div>
  );
}
