import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ArrowIcon } from "./panel-icons";
import { SplitBar, type SplitPart } from "./SplitBar";

/**
 * The strip of the 4 to 6 sizes of a section, edge to edge in a `flush` panel.
 * Cells sit side by side separated by a hairline; under 1001 px they take 3
 * to a row and on a phone 2 (an odd last cell spans both).
 */
export function Ribbon({ children, count }: { children: ReactNode; count: number }) {
  return (
    <div
      data-ribbon
      data-cells={count}
      style={{ "--cells": count } as CSSProperties}
      className={cn(
        "mt-1 grid grid-cols-[repeat(var(--cells),minmax(0,1fr))]",
        "[&>*+*]:border-l [&>*+*]:border-border-subtle",
        "min-[761px]:max-[1000px]:grid-cols-3 min-[761px]:max-[1000px]:[&>:nth-child(4)]:border-l-0 min-[761px]:max-[1000px]:[&>:nth-child(n+4)]:border-t",
        "max-[760px]:grid-cols-2 max-[760px]:[&>:nth-child(odd)]:border-l-0 max-[760px]:[&>:nth-child(n+3)]:border-t max-[760px]:[&>:last-child:nth-child(odd)]:col-span-2"
      )}
    >
      {children}
    </div>
  );
}

/** One of the two small lines under a cell's bar: a part, its value and its share. */
export interface RibbonLine {
  label: string;
  value: ReactNode;
  share?: ReactNode;
}

interface RibbonCellProps {
  /** What the cell measures, 12 px: "Volume". */
  label: string;
  /** With `href` the label is the door to the detail tab (an arrow shows on hover and focus). */
  href?: string;
  /** The head figure, 28 px mono (24 px under 1181 px, 22 px on a phone). */
  value: ReactNode;
  /** The parts of the whole, drawn on the split bar. Omit for a cell that is not a split. */
  split?: readonly SplitPart[];
  /** The legend lines under the bar (usually two). */
  lines?: readonly RibbonLine[];
}

/** A cell of the ribbon: label (the door), head figure, split bar, and the lines of its parts. */
export function RibbonCell({ label, href, value, split, lines }: RibbonCellProps) {
  // A label that is too long for its cell (a window written on it) goes onto a second line, never past the cell.
  const labelClass = "inline-flex max-w-full items-center gap-1 text-[12px] leading-4 text-text-secondary [text-wrap:balance]";
  return (
    <div className="min-w-0 px-[var(--pin)] pb-5 pt-3 max-[1180px]:px-4">
      {href ? (
        <Link href={href} className={cn(labelClass, "focus-ring group rounded-[2px] hover:text-text-primary")}>
          {label}
          <span data-capture-hide className="inline-flex opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 group-focus-visible:opacity-100">
            <ArrowIcon />
          </span>
        </Link>
      ) : (
        <span className={labelClass}>{label}</span>
      )}
      <b className="mono mb-3 mt-2 block w-max whitespace-nowrap rounded-[2px] text-[28px] font-medium leading-9 tracking-[-0.02em] -ml-px max-[1180px]:text-[24px] max-[1180px]:leading-8 max-[760px]:mb-2 max-[760px]:mt-1 max-[760px]:text-[22px] max-[760px]:leading-7">
        {value}
      </b>
      {split ? <SplitBar parts={split} /> : <span aria-hidden className="block h-1.5" />}
      {lines && lines.length > 0 && (
        <div className="mt-3 grid grid-cols-[minmax(0,max-content)_max-content_max-content] gap-x-3 text-[12px] leading-5 text-text-secondary">
          {lines.map((line) => (
            <LineRow key={line.label} line={line} />
          ))}
        </div>
      )}
    </div>
  );
}

function LineRow({ line }: { line: RibbonLine }) {
  return (
    <>
      {/* The label is the one part that may wrap, so a narrow cell never pushes a figure past its edge. */}
      <span className="min-w-0">{line.label}</span>
      <i className="mono justify-self-end whitespace-nowrap rounded-[2px] not-italic text-text-primary">{line.value}</i>
      <em className="mono justify-self-end whitespace-nowrap not-italic">{line.share}</em>
    </>
  );
}
