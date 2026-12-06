import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The type of a word inside a drawing: the same five voices as the rest of the site. */
type Tone = "plain" | "ink" | "figure" | "label" | "name";

const TONE: Record<Tone, string> = {
  plain: "fill-text-secondary text-[13px]",
  ink: "fill-text-primary text-[13px]",
  figure: "fill-text-primary font-mono text-[13px] font-medium",
  label: "fill-text-tertiary text-[12px] font-medium",
  name: "fill-text-primary text-[13px] font-medium",
};

interface TxtProps {
  x: number;
  y: number;
  tone?: Tone;
  anchor?: "start" | "middle" | "end";
  className?: string;
  children: ReactNode;
}

/** A word of a drawing. Never under 12 px. */
export function Txt({ x, y, tone = "plain", anchor, className, children }: TxtProps) {
  return (
    <text x={x} y={y} textAnchor={anchor} className={cn(TONE[tone], className)}>
      {children}
    </text>
  );
}

interface StrokeProps {
  d: string;
  /** The ink of the stroke, a token class: `stroke-text-primary`. */
  ink: string;
  width?: number;
  dash?: string;
}

/** An open path with a rounded join: a price line, an arrow, a link. */
export function Stroke({ d, ink, width = 2, dash }: StrokeProps) {
  return <path d={d} fill="none" className={ink} strokeWidth={width} strokeDasharray={dash} />;
}

/** A price line that wanders: the same wave for every drawing that needs one. */
export function wavePath(y: number, x0: number, x1: number): string {
  let d = `M${x0} ${y}`;
  for (let x = x0; x <= x1; x += 6) d += ` L${x} ${(y + Math.sin(x / 23) * 7 + Math.sin(x / 9) * 3).toFixed(1)}`;
  return d;
}
