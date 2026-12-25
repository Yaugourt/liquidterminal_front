import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The colours of the section's drawings, by the token they come from. */
export type InkId = "blue" | "indigo" | "violet" | "amber" | "white" | "grey" | "dim" | "gain" | "loss";
export const INK: Record<InkId, { fill: string; stroke: string; bg: string; text: string }> = {
  blue: { fill: "fill-series-1", stroke: "stroke-series-1", bg: "bg-series-1", text: "text-series-1" },
  indigo: { fill: "fill-series-2", stroke: "stroke-series-2", bg: "bg-series-2", text: "text-series-2" },
  violet: { fill: "fill-series-3", stroke: "stroke-series-3", bg: "bg-series-3", text: "text-series-3" },
  amber: { fill: "fill-series-4", stroke: "stroke-series-4", bg: "bg-series-4", text: "text-series-4" },
  white: { fill: "fill-text-primary", stroke: "stroke-text-primary", bg: "bg-text-primary", text: "text-text-primary" },
  grey: { fill: "fill-series-5", stroke: "stroke-series-5", bg: "bg-series-5", text: "text-series-5" },
  gain: { fill: "fill-up", stroke: "stroke-up", bg: "bg-up", text: "text-up" },
  loss: { fill: "fill-down", stroke: "stroke-down", bg: "bg-down", text: "text-down" },
  dim: { fill: "fill-border-strong", stroke: "stroke-border-strong", bg: "bg-border-strong", text: "text-border-strong" },
};

export const HATCH = "repeating-linear-gradient(45deg, currentColor 0 2px, transparent 2px 4px)";
const GAP_HATCH = "repeating-linear-gradient(-45deg, currentColor 0 1px, transparent 1px 4px)";

/** How a mark is filled: plain, `estimated` (hatched), `running` (lighter: a day in progress), `gap` (a day not read). */
export type InkFill = "plain" | "estimated" | "running" | "gap";

export function Swatch({ ink, fill = "plain" }: { ink: InkId; fill?: InkFill }) {
  const c = INK[ink];
  const drawn = fill === "estimated" || fill === "gap";
  return (
    <i
      aria-hidden
      style={drawn ? { backgroundImage: fill === "gap" ? GAP_HATCH : HATCH } : undefined}
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]", drawn ? c.text : c.bg, fill === "running" && "opacity-45", fill === "gap" && "ring-1 ring-inset ring-border-strong")}
    />
  );
}

/** One entry of a legend. Unlike the kit's, its text wraps: a sentence never pushes a phone sideways. */
export function Key({ ink, fill, children }: { ink?: InkId; fill?: InkFill; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {ink && <Swatch ink={ink} fill={fill} />}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
