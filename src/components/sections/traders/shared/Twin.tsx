"use client";

import type { ReactNode } from "react";
import { KeptMounted } from "@/components/socle/KeptMounted";
import { usePanelView } from "@/components/socle/PanelView";

/** Which of its two forms a panel shows: the chart in Charts, the table in Tables, and in Both the one the panel is best read as. */
export function useTwin(both: "chart" | "table"): "chart" | "table" {
  const view = usePanelView();
  return view === "charts" ? "chart" : view === "tables" ? "table" : both;
}

/**
 * One panel, two forms of the same figures: never both at once, or a page in Both would say everything twice. The form
 * put away keeps its sort and its page (see `KeptMounted`).
 */
export function Twin({ form, chart, table }: { form: "chart" | "table"; chart: ReactNode; table: ReactNode }) {
  return (
    <>
      <KeptMounted shown={form === "chart"}>{chart}</KeptMounted>
      <KeptMounted shown={form === "table"}>{table}</KeptMounted>
    </>
  );
}
