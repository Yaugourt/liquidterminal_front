"use client";

import type { ComponentProps } from "react";
import { DotChart as KitDotChart } from "@/components/socle/charts/DotChart";

// Moved into the kit: this address goes away once every page imports it from there.
export * from "@/components/socle/charts/DotChart";
export type { MeasuredAxis as DotAxis } from "@/components/socle/charts/measured-axis";

/** The kit's chart in a box marked as a chart: a Capture narrows only those, and the kit's own has no mark, so a full-width one was cut at the right of the image. */
export function DotChart(props: ComponentProps<typeof KitDotChart>) {
  return (
    <div data-chart="hype-dots" className="w-full min-w-0">
      <KitDotChart {...props} />
    </div>
  );
}
