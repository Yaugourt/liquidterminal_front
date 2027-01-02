import type { ReactNode } from "react";
import { INK, type InkId } from "@/components/socle/charts/ink";
import { cn } from "@/lib/utils";

export { INK, type InkId };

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
