"use client";

import type { ReactNode } from "react";
import { ChartFill, GrowingChart, usePanelView } from "./PanelView";
import { useIsPhone } from "./PhoneFold";

/**
 * `ChartFill` for a chart that shares its row: in All too it grows until its panel ends level with a taller neighbour.
 * How many lines a legend takes changes with the width, so no fixed height leaves two panels level at every width. On a
 * phone, one panel a row, it is `ChartFill`. Same condition: every box between the `Panel` and this one is a growing column.
 */
export function EvenFill({ height, children }: { height: number; children: (height: number) => ReactNode }) {
  const view = usePanelView();
  const phone = useIsPhone();
  if (view !== "both" || phone) return <ChartFill height={height}>{children}</ChartFill>;
  return <GrowingChart own={height} least={height}>{children}</GrowingChart>;
}
