"use client";

import type { CreditHour, CreditRow, FlowsGlance } from "@/services/stable";
import { Address, RowBar, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { clockText, countText, dayText, exactText, shareText, usdText } from "../shared/format";

export const creditColumns: readonly FoldColumn<CreditRow>[] = [
  { id: "at", header: "Time, UTC", width: "auto", cell: (row) => `${dayText(row.at)} ${clockText(row.at)}` },
  {
    id: "to",
    header: "Credited to",
    width: "minmax(0,1fr)",
    cell: (row) => (
      <span className="inline-flex flex-wrap items-center justify-end gap-x-2">
        {row.linkedContract && <span>Linked contract</span>}
        <Address address={row.address} />
      </span>
    ),
  },
  { id: "usd", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => exactText(row.usd) },
  { id: "share", header: "Of the window", width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.shareOfWindow)} reason="Nothing credited" /> },
];

/** The same columns with a bar of the amount, for the full width of the Screen. */
export const creditBarColumns = (max: number): FoldColumn<CreditRow>[] => {
  const [at, to, ...figures] = creditColumns;
  return [at, { ...to, width: "auto" }, { id: "bar", header: "", width: "minmax(0,1fr)", desktopOnly: true, cell: (row) => <RowBar value={row.usd} max={max} className="min-w-[80px]" /> }, ...figures];
};

export const hourColumns = (total: number): readonly FoldColumn<CreditHour>[] => [
  { id: "at", header: "Hour, UTC", width: "minmax(0,1fr)", cell: (row) => `${dayText(row.at)} ${clockText(row.at)}` },
  { id: "usd", header: "Credited", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "credits", header: "Credits", width: "auto", numeric: true, phone: true, cell: (row) => countText(row.credits) },
  { id: "share", header: "Of the window", width: "auto", numeric: true, cell: (row) => <Val text={total > 0 ? shareText(row.usd / total) : ""} reason="Nothing credited" /> },
];

export interface ReceiverRow {
  id: string;
  label: string;
  usd: number;
  credits: number;
  share: number | null;
}
/** The linked contract against every other account. */
export function receiverRows(d: FlowsGlance): ReceiverRow[] {
  const { toLinkedContract: linked } = d;
  const rest = d.usd - linked.usd;
  return [
    { id: "linked", label: "Linked contract", usd: linked.usd, credits: linked.credits, share: linked.shareOfWindow },
    { id: "rest", label: `${countText(d.receivingAccounts - (linked.credits > 0 ? 1 : 0))} other accounts`, usd: rest, credits: d.credits - linked.credits, share: d.usd > 0 ? rest / d.usd : null },
  ];
}
export const RECEIVER_COLUMNS: readonly FoldColumn<ReceiverRow>[] = [
  { id: "label", header: "Credited to", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "usd", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "credits", header: "Credits", width: "auto", numeric: true, cell: (row) => countText(row.credits) },
  { id: "share", header: "Of the window", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.share)} reason="Nothing credited" /> },
];
