"use client";

import type { CreditRow, FlowHour } from "@/services/stable";
import { Address, RowBar, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import { runningNet, type ReceiverRow } from "./charts-model";
import type { FlowDay } from "./history-model";
import { clockText, countText, dayMs, dayText, exactText, shareText, signedUsdText, usdText } from "../shared/format";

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

/** The hour the net was the furthest above zero and the one it was the furthest under it, and how many hours were under it. */
export function netHours(rows: readonly FlowHour[]): { mostIn: FlowHour | null; mostOut: FlowHour | null; out: number } {
  const byNet = [...rows].sort((a, b) => a.netUsd - b.netUsd);
  const [low, high] = [byNet[0], byNet[byNet.length - 1]];
  return { mostIn: high && high.netUsd > 0 ? high : null, mostOut: low && low.netUsd < 0 ? low : null, out: rows.filter((row) => row.netUsd < 0).length };
}

export const HOUR_COLUMNS: readonly FoldColumn<FlowHour>[] = [
  { id: "at", header: "Hour, UTC", width: "minmax(0,1fr)", cell: (row) => `${dayText(row.at)} ${clockText(row.at)}` },
  { id: "in", header: "In", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "out", header: "Out", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.outUsd) },
  { id: "net", header: "Net", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.netUsd) },
];

/** The days of our own record. */
export const FLOW_DAY_COLUMNS: readonly FoldColumn<FlowDay>[] = [
  { id: "day", header: "Day, UTC", width: "minmax(0,1fr)", cell: (row) => dayText(dayMs(row.day)) },
  { id: "hours", header: "Hours kept", width: "auto", numeric: true, cell: (row) => `${row.hours} of 24` },
  { id: "in", header: "In", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.inUsd) },
  { id: "linked", header: "To the linked contract", width: "auto", numeric: true, cell: (row) => usdText(row.linkedUsd) },
  { id: "out", header: "Out", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.outUsd) },
  { id: "net", header: "Net", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.netUsd) },
  { id: "credits", header: "Credits", width: "auto", numeric: true, cell: (row) => countText(row.credits) },
  { id: "sends", header: "Sends", width: "auto", numeric: true, cell: (row) => countText(row.sends) },
];

export const RECEIVER_COLUMNS: readonly FoldColumn<ReceiverRow>[] = [
  { id: "label", header: "Credited to", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "usd", header: "USDC", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "share", header: "Of the window", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={shareText(row.share)} reason="Nothing credited" /> },
  { id: "accounts", header: "Accounts", width: "auto", numeric: true, cell: (row) => countText(row.accounts) },
  { id: "credits", header: "Credits", width: "auto", numeric: true, cell: (row) => countText(row.credits) },
  { id: "average", header: "Average credit", width: "auto", numeric: true, cell: (row) => <Val text={usdText(row.averageUsd)} reason="No credit" /> },
  { id: "large", header: "Large credits", width: "auto", numeric: true, cell: (row) => <Val text={countText(row.large?.credits)} reason="The answer does not list every large credit" /> },
  { id: "largeUsd", header: "Their USDC", width: "auto", numeric: true, cell: (row) => <Val text={usdText(row.large?.usd)} reason="The answer does not list every large credit" /> },
];

export interface HourRow extends FlowHour {
  /** Credited less sent out, from the start of the window to the end of this hour. */
  runningUsd: number;
}
/** The hours of the window on screen, the latest first. */
export const hourRows = (rows: readonly FlowHour[]): HourRow[] => {
  const net = runningNet(rows);
  return rows.map((row, i) => ({ ...row, runningUsd: net[i].netUsd })).reverse();
};
export const HOUR_SCREEN_COLUMNS: readonly FoldColumn<HourRow>[] = [
  { id: "at", header: "Hour, UTC", width: "minmax(0,1fr)", cell: (row) => `${dayText(row.at)} ${clockText(row.at)}` },
  { id: "in", header: "In", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "credits", header: "Credits", width: "auto", numeric: true, cell: (row) => countText(row.credits) },
  { id: "linked", header: "Of it, to the linked contract", width: "auto", numeric: true, cell: (row) => usdText(row.linkedUsd) },
  { id: "out", header: "Out", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.outUsd) },
  { id: "sends", header: "Sends", width: "auto", numeric: true, cell: (row) => countText(row.sends) },
  { id: "net", header: "Net", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.netUsd) },
  { id: "running", header: "Net since the start", width: "auto", numeric: true, cell: (row) => signedUsdText(row.runningUsd) },
];
