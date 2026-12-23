"use client";

import { HISTORY_RANGES, type Deviation, type DeviationWindow, type HistoryRange } from "@/services/stable";
import { Val } from "./bits";
import type { FoldColumn } from "./FoldTable";
import { countText, dayYearText, gapText, plural, RANGE_WORDS, usdText } from "./format";

/** The five windows of the closes, for the Reports. */
export interface DeviationRow {
  id: string;
  name: string;
  range: HistoryRange;
  figures: DeviationWindow;
}
export const deviationRows = (deviation: Deviation, withName: boolean): DeviationRow[] =>
  HISTORY_RANGES.flatMap((range) => {
    const figures = deviation.windows[range];
    return figures ? [{ id: `${deviation.symbol}-${range}`, name: `${withName ? `${deviation.symbol}, ` : ""}${range === "all" ? "every day" : RANGE_WORDS[range]}`, range, figures }] : [];
  });
export const DEVIATION_COLUMNS: readonly FoldColumn<DeviationRow>[] = [
  { id: "name", header: "Window", width: "minmax(0,1fr)", cell: (row) => row.name },
  { id: "largest", header: "Largest counted", width: "auto", numeric: true, phone: true, cell: (row) => <Val text={gapText(row.figures.largestCounted?.gapBp)} reason="No close counts in this window" /> },
  { id: "day", header: "On", width: "auto", numeric: true, cell: (row) => <Val text={row.figures.largestCounted ? dayYearText(row.figures.largestCounted.at) : ""} reason="No close counts in this window" /> },
  { id: "behind", header: "Behind it", width: "auto", numeric: true, cell: (row) => <Val text={row.figures.largestCounted ? `${usdText(row.figures.largestCounted.usd)}, ${plural(row.figures.largestCounted.trades, "trade")}` : ""} reason="No close counts in this window" /> },
  { id: "beyond", header: "Beyond 0.2%", width: "auto", numeric: true, cell: (row) => countText(row.figures.beyond20bp) },
  { id: "counted", header: "Closes counted", width: "auto", numeric: true, cell: (row) => `${countText(row.figures.counted)} of ${countText(row.figures.slots)}` },
];
