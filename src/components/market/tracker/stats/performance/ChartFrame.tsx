import { compactUsd } from "@/lib/formatters/numberFormatting";
import type { ReactNode } from "react";

interface ChartFrameProps {
  /** The card's tabs, drawn on the row of the controls while both fit. */
  tabs: ReactNode;
  controls?: ReactNode;
  children: ReactNode;
}

/** Head and plot of the wallet chart card: the controls wrap under the tabs instead of covering them. */
export function ChartFrame({ tabs, controls, children }: ChartFrameProps) {
  return (
    <>
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-3">
        {tabs}
        {controls && <div className="flex flex-wrap items-center gap-2">{controls}</div>}
      </div>
      <div className="relative z-10 min-h-[200px] flex-1">
        <div className="absolute inset-0 px-4 pb-4 pt-3">{children}</div>
      </div>
    </>
  );
}

/**
 * Dollar labels with as many decimals as the scale needs: over a quiet day,
 * a large account read "$18.7M" on two gridlines in a row.
 */
export function usdScale(values: readonly number[]): (value: number) => string {
  const max = Math.max(...values.map(Math.abs));
  const unit = max >= 1e9 ? 1e9 : max >= 1e6 ? 1e6 : max >= 1e3 ? 1e3 : 1;
  const step = (Math.max(...values) - Math.min(...values)) / 5 / unit;
  const decimals = step > 0 ? Math.min(4, Math.max(1, Math.ceil(-Math.log10(step)))) : 2;
  return (value) => compactUsd(value, { decimals });
}
