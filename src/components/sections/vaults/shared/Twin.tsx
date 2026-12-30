"use client";

import type { ReactNode } from "react";
import { KeptMounted } from "@/components/socle/KeptMounted";
import { usePanelView } from "@/components/socle/PanelView";

export type TwinPart = "chart" | "table";

/** What a panel that has a chart and a table of the SAME figures draws: the chart in Charts, the table in Tables, and one of them only in Both. */
export function useTwinPart(inBoth: TwinPart): TwinPart {
  const view = usePanelView();
  return view === "both" ? inBoth : view === "charts" ? "chart" : "table";
}

/** The two drawings of one panel, one on screen. The other keeps its state (see `KeptMounted`). */
export function Twin({ part, chart, table }: { part: TwinPart; chart: ReactNode; table: ReactNode }) {
  return (
    <>
      <KeptMounted shown={part === "chart"}>{chart}</KeptMounted>
      <KeptMounted shown={part === "table"}>{table}</KeptMounted>
    </>
  );
}
