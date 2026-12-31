"use client";

import type { ReactNode } from "react";
import { ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { cn } from "@/lib/utils";

/** How a wide screen splits the two halves in All: the table takes what its columns need. */
const BESIDE = {
  narrowTable: "min-[1181px]:grid-cols-[minmax(0,1fr)_440px]",
  wideTable: "min-[1181px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]",
} as const;

/**
 * The body of a `mixed` panel: its chart, its table. In All they stand side by side on a wide screen when `beside` says
 * so, so the page does not grow by the chart; Charts and Tables keep one of the two, over the whole width.
 */
export function MixedBody({ chart, table, beside }: { chart: ReactNode; table: ReactNode; beside?: keyof typeof BESIDE }) {
  const both = usePanelView() === "both";
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col gap-5", both && beside && ["min-[1181px]:grid min-[1181px]:items-start min-[1181px]:gap-x-8", BESIDE[beside]])}>
      <ChartPart>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{chart}</div>
      </ChartPart>
      <TablePart>
        <div className="min-w-0">{table}</div>
      </TablePart>
    </div>
  );
}
