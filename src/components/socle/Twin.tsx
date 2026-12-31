"use client";

import type { ReactNode } from "react";
import { KeptMounted } from "./KeptMounted";
import { usePanelView } from "./PanelView";

export type TwinPart = "chart" | "table";

/**
 * Which half of a panel is on screen when it has a chart and a table of the SAME figures: the chart in Charts, the table in
 * Tables, and in All only one of the two, `inBoth`, or the page would say everything twice. A panel whose chart and table
 * tell different things shows both in All: `ChartPart` and `TablePart`.
 */
export function useTwinPart(inBoth: TwinPart = "chart"): TwinPart {
  const view = usePanelView();
  return view === "both" ? inBoth : view === "charts" ? "chart" : "table";
}

/** The two drawings of one panel, one on screen. The one put away keeps its sort and its page (see `KeptMounted`). */
export function Twin({ part, chart, table }: { part: TwinPart; chart: ReactNode; table: ReactNode }) {
  return (
    <>
      <KeptMounted shown={part === "chart"}>{chart}</KeptMounted>
      <KeptMounted shown={part === "table"}>{table}</KeptMounted>
    </>
  );
}
