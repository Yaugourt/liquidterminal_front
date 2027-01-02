"use client";

import type { OutsideSpot, Reserve } from "@/services/stable";
import { Address, RowBar, Tag, Val } from "./bits";
import { FoldTable, RowName, type FoldColumn } from "./FoldTable";
import { shareText, usdText } from "./format";
import type { InkId } from "./ink";

interface AccountRow {
  name: string;
  address: string;
  usd: number;
  share: number | null;
  ink: InkId;
}
export const accountRows = (reserve: Reserve): AccountRow[] => [
  { name: "Treasury", address: reserve.treasury.address, usd: reserve.treasury.usd, share: reserve.treasury.shareOfReserve, ink: "blue" },
  { name: "Linked contract", address: reserve.linkedContract.address, usd: reserve.linkedContract.usd, share: reserve.linkedContract.shareOfReserve, ink: "amber" },
];

/** The two accounts that hold the reserve. `narrow`: the address goes under the name (a side panel). */
export function AccountsTable({ reserve, narrow = false, bar = true }: { reserve: Reserve; narrow?: boolean; bar?: boolean }) {
  const columns: FoldColumn<AccountRow>[] = [
    { id: "name", header: "Held at", width: narrow ? "minmax(0,1fr)" : "auto", cell: (row) => <RowName sub={<Address address={row.address} />}>{row.name}</RowName> },
    ...(bar && !narrow ? [{ id: "bar", header: "", width: "minmax(80px,1fr)", desktopOnly: true, cell: (row: AccountRow) => <RowBar value={row.usd} max={reserve.usd} ink={row.ink} /> }] : []),
    { id: "usd", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
    { id: "share", header: "Of the reserve", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.share)} reason="The reserve is zero" /> },
  ];
  return <FoldTable caption="The accounts that hold the USDC reserve" columns={columns} rows={accountRows(reserve)} rowId={(row) => row.address} rowHeight={38} />;
}

interface PlaceRow {
  id: string;
  name: string;
  usd: number;
  inferred: boolean;
}
/** Where the reserve sat when both readings were taken: what is outside spot is a subtraction, so it has no share. */
export function PlacesTable({ outside }: { outside: OutsideSpot }) {
  const rows: PlaceRow[] = [
    { id: "spot", name: "In spot balances", usd: outside.spotUsd, inferred: false },
    { id: "outside", name: "Outside spot", usd: outside.usd, inferred: true },
  ];
  const columns: FoldColumn<PlaceRow>[] = [
    {
      id: "name",
      header: "Of the same moment",
      width: "minmax(0,1fr)",
      cell: (row) => (
        <span className="flex items-center gap-2">
          {row.name}
          {row.inferred && <Tag>inferred</Tag>}
        </span>
      ),
    },
    { id: "usd", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  ];
  return <FoldTable caption="The reserve, in spot balances and outside them" columns={columns} rows={rows} rowId={(row) => row.id} />;
}
