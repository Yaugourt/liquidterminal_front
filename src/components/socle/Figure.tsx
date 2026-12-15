"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FIGURE_TONE_CLASS, type FigureTone } from "./tones";

/**
 * The row of key figures of a panel: one column per `Figure`, each made of a
 * label, a value and a sub-line, aligned on their baselines. Under 761 px, and
 * in any box too narrow to hold them on one line (five figures in half a row),
 * the figures wrap instead of running past the panel.
 */
export function Figures({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [wrap, setWrap] = useState(false);
  // The width the figures need on one line, kept once they wrap so they come back when the box is wide again.
  const needed = useRef(0);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const check = () => {
      if (!wrap && box.scrollWidth > box.clientWidth + 1) {
        needed.current = box.scrollWidth;
        setWrap(true);
      } else if (wrap && box.clientWidth >= needed.current) setWrap(false);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(box);
    return () => observer.disconnect();
  }, [wrap]);
  return (
    <div
      ref={ref}
      data-wrap={wrap || undefined}
      className={cn(
        "group/figures",
        wrap
          ? "flex flex-wrap items-end gap-x-6 gap-y-3"
          : "grid auto-cols-max grid-flow-col grid-rows-[auto_auto_auto] justify-start gap-x-8 [align-items:last_baseline] max-[760px]:flex max-[760px]:flex-wrap max-[760px]:items-end max-[760px]:gap-x-6 max-[760px]:gap-y-3",
        className
      )}
    >
      {children}
    </div>
  );
}

interface FigureProps {
  /** What the figure is, 12 px: "Volume". */
  label: string;
  /** The figure. Mono, 22 px (the head figure) or 16 px (`size="sm"`, the ones that split or complete it). */
  value: ReactNode;
  /** One line under it, 12 px: "volume weighted", "69 markets". */
  sub?: ReactNode;
  size?: "lg" | "sm";
  /** Direction colour of the value (a price move, a net flow). */
  tone?: FigureTone;
  /** The value is a word (a market, a category): set in the UI face, not in mono. */
  word?: boolean;
}

/** One key figure of a panel. Always renders its three lines, so the figures of a row stay aligned. */
export function Figure({ label, value, sub, size = "lg", tone = "neutral", word = false }: FigureProps) {
  return (
    <div className="contents max-[760px]:flex max-[760px]:flex-col group-data-[wrap]/figures:flex group-data-[wrap]/figures:flex-col">
      <span className="whitespace-nowrap text-[12px] leading-4 text-text-secondary">{label}</span>
      <b
        className={cn(
          "-ml-px whitespace-nowrap font-medium",
          size === "lg" ? "mb-0.5 mt-1 text-[22px] leading-7" : "text-[16px] leading-6",
          word ? "font-sans font-semibold tracking-normal" : "mono tracking-[-0.02em]",
          FIGURE_TONE_CLASS[tone]
        )}
      >
        {value}
      </b>
      <small className="whitespace-nowrap text-[12px] leading-4 text-text-secondary">{sub}</small>
    </div>
  );
}
