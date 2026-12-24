"use client";

import type { DailyHistory, HistoryWindowId, Payment, Reserve } from "@/services/stable";
import { Address, Val } from "./bits";
import type { FoldColumn } from "./FoldTable";
import { changeText, clockText, countText, dayMs, dayText, dayYearText, exactText, shareText, usdText, WINDOW_LABEL } from "./format";
import { accountRows } from "./reserve-table";

/** The windows of a daily series, one row each: the tables of the Reports. */
export interface WindowRow {
  id: string;
  name: string;
  history: DailyHistory;
  window: HistoryWindowId;
}
export const windowRows = (name: string, history: DailyHistory | null | undefined, windows: readonly HistoryWindowId[] = ["d30", "d90", "y1", "all"]): WindowRow[] => (history ? windows.filter((window) => history.windows[window]).map((window) => ({ id: `${name}-${window}`, name, history, window })) : []);
export const windowColumns = (unit: "usd" | "count"): readonly FoldColumn<WindowRow>[] => {
  const text = unit === "usd" ? usdText : countText;
  return [
    { id: "name", header: "Window", width: "minmax(0,1fr)", cell: (row) => `${row.name}, ${WINDOW_LABEL[row.window]}` },
    { id: "from", header: "First day", width: "auto", numeric: true, cell: (row) => text(row.history.windows[row.window]?.from.value) },
    { id: "change", header: "Change", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={changeText(row.history.windows[row.window]?.changeShare)} reason="The first reading was zero" /> },
    { id: "peak", header: "Peak day", width: "auto", numeric: true, cell: (row) => text(row.history.windows[row.window]?.peak.value) },
    { id: "peakDay", header: "Its date", width: "auto", numeric: true, cell: (row) => dayYearText(dayMs(row.history.windows[row.window]?.peak.day ?? "")) },
    { id: "gaps", header: "Days not read", width: "auto", numeric: true, cell: (row) => countText(row.history.windows[row.window]?.daysWithoutReading) },
  ];
};

export interface AmountRow {
  id: string;
  label: string;
  address?: string;
  usd: number;
  share: string;
}
export const AMOUNT_COLUMNS: readonly FoldColumn<AmountRow>[] = [
  { id: "label", header: "USDC", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "address", header: "Address", width: "auto", cell: (row) => (row.address ? <Address address={row.address} /> : null) },
  { id: "usd", header: "Amount", width: "auto", numeric: true, phone: true, cell: (row) => usdText(row.usd) },
  { id: "share", header: "Share of what", width: "auto", numeric: true, cell: (row) => row.share },
];
export const reserveRows = (reserve: Reserve): AmountRow[] => [
  ...accountRows(reserve).map((row) => ({ id: row.name, label: row.name, address: row.address, usd: row.usd, share: `${shareText(row.share)} of the reserve` })),
  { id: "outside", label: "Outside the reserve", usd: reserve.erc20.outsideReserveUsd, share: `${shareText(reserve.erc20.outsideReserveShareOfErc20)} of the ERC-20 supply` },
  { id: "erc20", label: "ERC-20 total supply", address: reserve.erc20.contract, usd: reserve.erc20.supplyUsd, share: "the whole" },
];

const intervalText = (row: Payment) => (row.interval ? `${dayText(dayMs(row.interval.from))} to ${dayText(dayMs(row.interval.to))}` : "");
/** The payments, to the cent. Screen and Reports. */
export const paymentColumns = (report: boolean): readonly FoldColumn<Payment>[] => [
  { id: "paid", header: "Paid, UTC", width: "minmax(0,1fr)", cell: (row) => <span>{`${dayYearText(row.paidAt)} `}<span className="text-text-secondary">{clockText(row.paidAt)}</span></span> },
  { id: "interval", header: "For the dates", width: "auto", cell: (row) => <Val text={intervalText(row)} reason="No interval of the inferred rule fits this payment" /> },
  { id: "usd", header: report ? "USDC" : "Received, USDC", width: "auto", numeric: true, phone: true, cell: (row) => exactText(row.usd) },
  { id: "sent", header: "Sent to the Assistance Fund", width: "auto", numeric: true, cell: (row) => <Val text={exactText(row.sentToFund?.usd)} reason="No transfer to the Assistance Fund seen after it" /> },
  { id: "sentAt", header: "Sent on, UTC", width: "auto", cell: (row) => <Val text={row.sentToFund ? `${dayText(row.sentToFund.at)} ${clockText(row.sentToFund.at)}` : ""} reason="No transfer to the Assistance Fund seen after it" /> },
  { id: "kept", header: "Received less sent", width: "auto", numeric: true, cell: (row) => <Val text={exactText(row.keptUsd)} reason="No transfer to the Assistance Fund seen after it" /> },
];
