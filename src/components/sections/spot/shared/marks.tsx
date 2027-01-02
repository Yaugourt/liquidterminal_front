import type { ReactNode } from "react";

/** Small marks of the drawings of the section. */

/** A colour and what it stands for, in the legend of a chart. */
export function Swatch({ className, label }: { className: string; label: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <i aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${className}`} />
      {label}
    </span>
  );
}

/** A part of a whole on the split bar of a ribbon cell, against the rest. */
export const splitOf = (part: number, whole: number) => [{ value: part, tone: "hip3" as const }, { value: Math.max(0, whole - part), tone: "muted" as const }];
