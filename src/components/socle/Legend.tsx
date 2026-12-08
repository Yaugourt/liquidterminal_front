import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BAR_TONE_CLASS, type BarTone } from "./tones";

export interface LegendItem {
  /** What the mark means, 12 px: "Native", "Longs liquidated", "$1M+ volume". */
  label: string;
  /** A colour swatch before the label. Omit for a plain note (unit, floor, window). */
  tone?: BarTone;
  /** Left out of a Capture image: a note about a column or a mark the image does not show. */
  captureHide?: boolean;
}

/**
 * The legend of a panel: colours, unit, floor. Items sit on one line and wrap;
 * the panel puts its door at the right of the same row.
 */
export function Legend({ items, children, className }: { items?: readonly LegendItem[]; children?: ReactNode; className?: string }) {
  return (
    <>
      {items?.map((item) => (
        <span key={item.label} data-capture-hide={item.captureHide ? "" : undefined} className={cn("flex items-center gap-1.5 whitespace-nowrap", className)}>
          {item.tone && <i aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]", BAR_TONE_CLASS[item.tone])} />}
          {item.label}
        </span>
      ))}
      {children}
    </>
  );
}
