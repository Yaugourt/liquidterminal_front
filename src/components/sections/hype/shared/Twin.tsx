"use client";

import type { ReactNode } from "react";
import { KeptMounted } from "@/components/socle/KeptMounted";
import { usePanelView } from "@/components/socle/PanelView";
import { cn } from "@/lib/utils";

export type TwinPart = "chart" | "table";

/** Which half of a panel that is a chart and a table of the same figures is on screen: in Both only one of the two, the one the page chose. */
export function useTwinPart(inBoth: TwinPart): TwinPart {
  const view = usePanelView();
  return view === "both" ? inBoth : view === "charts" ? "chart" : "table";
}

/** A panel that draws a table of the page as a chart: the chart in Charts, the table in Tables, never the two side by side. */
export function Twin({ part, chart, table }: { part: TwinPart; chart: ReactNode; table: ReactNode }) {
  return (
    <>
      <KeptMounted shown={part === "chart"}>{chart}</KeptMounted>
      <KeptMounted shown={part === "table"}>{table}</KeptMounted>
    </>
  );
}

/** A panel that, in Tables, keeps its own height beside a taller neighbour instead of being stretched to it. The other views are unchanged. */
export function OwnHeight({ children }: { children: ReactNode }) {
  const tables = usePanelView() === "tables";
  return <div className={cn("grid min-w-0 grid-cols-1", tables && "self-start")}>{children}</div>;
}
