"use client";

import type { ReactNode } from "react";
import { useMeasuredHeight } from "@/components/socle/charts/useMeasuredHeight";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";

interface RowFillProps {
  /** The least height of the chart, px, and the one it has in a Capture image. */
  height: number;
  children: (height: number) => ReactNode;
}

/**
 * The kit's `ChartFill`, with one more case: in All too the chart grows until its panel ends level with a taller neighbour.
 * How many lines a legend takes changes with the width, so no fixed height leaves two panels level at every width.
 * Same condition as `ChartFill`: every box between the `Panel` and this one is a growing flex column.
 */
export function RowFill({ height, children }: RowFillProps) {
  const view = usePanelView();
  const phone = useIsPhone();
  if (view !== "both" || phone) return <ChartFill height={height}>{children}</ChartFill>;
  return <Grown height={height}>{children}</Grown>;
}

function Grown({ height, children }: RowFillProps) {
  const [box, measured] = useMeasuredHeight<HTMLDivElement>();
  return (
    <div ref={box} data-capture-height={height} className="relative min-w-0 flex-1" style={{ minHeight: height }}>
      <div className="absolute inset-x-0 top-0">{children(measured || height)}</div>
    </div>
  );
}
