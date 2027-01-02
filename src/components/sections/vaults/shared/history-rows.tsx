"use client";

import type { HistoryWindow, ValueHistory, WindowFigures } from "@/services/vaults";
import { Return, Signed } from "./bits";
import type { FoldColumn } from "./FoldTable";
import { signedUsdText, usdText } from "./format";
import { reasonText } from "./labels";

export interface WindowRow {
  window: HistoryWindow;
  label: string;
  figures: WindowFigures;
}
const LABEL: Record<HistoryWindow, string> = { day: "24 hours", week: "7 days", month: "30 days", allTime: "Since creation" };

/** One row per window that has points. */
export const historyRows = (history: ValueHistory): WindowRow[] =>
  (["day", "week", "month", "allTime"] as const).flatMap((window) => {
    const figures = history.windows[window];
    return figures ? [{ window, label: LABEL[window], figures }] : [];
  });

/** Change of value, net flow, gain and return of a vault by window, four columns that never stand for each other. */
export const WINDOW_COLUMNS: readonly FoldColumn<WindowRow>[] = [
  { id: "window", header: "Window", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "start", header: "Start", width: "auto", numeric: true, cell: (row) => usdText(row.figures.startUsd) },
  { id: "change", header: "Value change", width: "auto", numeric: true, cell: (row) => signedUsdText(row.figures.changeUsd) },
  { id: "flow", header: "Net flow", width: "auto", numeric: true, cell: (row) => <Signed value={row.figures.netFlowUsd} reason={reasonText(row.figures.netFlowReason)} /> },
  { id: "gain", header: "Gain", width: "auto", numeric: true, phone: true, cell: (row) => signedUsdText(row.figures.gainUsd) },
  { id: "return", header: "Return", width: "auto", numeric: true, phone: true, cell: (row) => <Return value={row.figures.return} reason={row.figures.returnReason} /> },
];
