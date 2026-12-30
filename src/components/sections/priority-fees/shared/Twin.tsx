"use client";

import type { ReactNode } from "react";
import { KeptMounted } from "@/components/socle/KeptMounted";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { FillHeight } from "../../spot/shared/FillHeight";

/*
 * For a panel that has a chart and a table of the SAME figures: both at once would say one thing twice, so the panel
 * draws one of them, whatever the view. The kit's `ChartPart` and `TablePart` show both in All. To move into the kit.
 */

export type TwinPart = "chart" | "table";

/** The chart in Charts and in All, the table in Tables. */
export function useTwinPart(): TwinPart {
  return usePanelView() === "tables" ? "table" : "chart";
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

/**
 * The box of a chart that shares its row: it ends level with its neighbour in All too, where `ChartFill` keeps the
 * chart's own height and leaves an empty band in the panel with the shorter legend.
 */
export function EvenFill({ height, children }: { height: number; children: (height: number) => ReactNode }) {
  return usePanelView() === "both" ? <FillHeight min={height} image={height}>{children}</FillHeight> : <ChartFill height={height}>{children}</ChartFill>;
}
