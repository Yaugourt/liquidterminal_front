"use client";

import type { TopHolders } from "@/services/stable";
import { Address, RowBar, Val } from "./bits";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { shareText, unitsText } from "./format";

type HolderRow = TopHolders["rows"][number] & { rank: number };

/** The first rows of a list of holders. The share is of the rows SHOWN, and its heading says so. */
export function TopHoldersTable({ list, limit }: { list: TopHolders; limit?: number }) {
  const rows: HolderRow[] = list.rows.slice(0, limit).map((row, i) => ({ ...row, rank: i + 1 }));
  const columns: FoldColumn<HolderRow>[] = [
    {
      id: "address",
      header: "Address",
      width: "minmax(0,1fr)",
      cell: (row) => (
        <span className="flex items-center gap-2">
          <span className="mono w-5 text-[12px] text-text-secondary">{row.rank}</span>
          <Address address={row.address} />
        </span>
      ),
    },
    { id: "units", header: list.symbol, width: "auto", numeric: true, phone: true, cell: (row) => unitsText(row.units) },
    { id: "share", header: `Of these ${list.rows.length}`, width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.shareOfRowsShown)} reason="The rows shown hold nothing" /> },
  ];
  return <FoldTable caption={`The first ${rows.length} rows of the holders of ${list.symbol}`} columns={columns} rows={rows} rowId={(row) => row.address} under={(row) => <RowBar value={row.units} max={rows[0]?.units ?? 0} />} />;
}
export const setAsideText = (list: TopHolders) => `${list.setAside.length === 1 ? "The system address is" : "The system address and a genesis holder are"} set aside`;
